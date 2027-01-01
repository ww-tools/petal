#!/usr/bin/env node
// Finds what a product keeps of its own instead of using Petal. Run from the product root:
//   petal-drift [--json] [folder or file ...]   (without any: the whole product)
// DESIGN.md, "Left behind", says what is looked for and how to put each right. Only Node, no packages.
// A finding is dropped only when its line has a comment "petal: <reason>".
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { css, lineOf, readRules, script, split, tags, uncomment } from "./check.mjs";
import kit from "./kit.mjs";
import { blockPrints, codePrints, fileHash, printsAlike, textPrint } from "./prints.mjs";

// Names and fingerprints come from the Petal this file is part of, wherever it lies.
const PETAL = realpathSync(join(fileURLToPath(import.meta.url), "../.."));

const SKIPPED =
  /^(vendor|worktrees|node_modules|dist|\.git|test-results|playwright-report|coverage|target|__pycache__|\.venv)$/;
const CODE = /\.(tsx?|jsx?|mjs|cjs|mts|cts|svelte|vue|astro)$/;
const TEST = /\.(test|spec)\.[^/]+$|(^|\/)(tests?|unit|e2e|__tests__|fixtures?|__fixtures__|__mocks__|mocks?)\//;
const NOTE = /\.(md|mdx|txt)$/;
const FONT_PACKAGE = /@fontsource(-variable)?\/(averia-sans-libre|averia-serif-libre|courier-prime)/;
const FONT_FAMILY = /["']?(Averia (Sans|Serif) Libre|Courier Prime|Even (Sans|Serif))["']?/i;

/** Every file of the product, as paths from its root. */
function walk(root, folder = "") {
  const found = [];
  for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      // In Petal's own repository, petal/ is the library itself.
      if (!SKIPPED.test(entry.name) && resolve(root, path) !== PETAL) found.push(...walk(root, path));
    } else if (entry.isFile() && !/\.min\.(js|css)$/.test(entry.name)) found.push(path);
  }
  return found;
}

/* ---------- what Petal has ---------- */

/** The values ui/index.ts hands out; types are not parts. */
function exportedNames() {
  const names = new Set();
  const read = (file) => {
    const text = uncomment(readFileSync(file, "utf8"), "js", new Set());
    for (const m of text.matchAll(/export\s*\{([^}]*)\}/g))
      for (const part of m[1].split(",")) {
        const name = /^\s*(?!type\s)(?:\w+\s+as\s+)?(\w+)\s*$/.exec(part)?.[1];
        if (name) names.add(name);
      }
    for (const m of text.matchAll(/export\s+\*\s+from\s+["']\.\/([\w-]+(?:\.js)?)["']/g))
      for (const ending of [".ts", ".tsx", ""]) {
        const next = join(dirname(file), m[1] + ending);
        if (existsSync(next)) read(next);
      }
    for (const m of text.matchAll(/export\s+(?:async\s+)?(?:function|const|class)\s+(\w+)/g)) names.add(m[1]);
  };
  // The installed package has compiled files only.
  read(["ui/index.ts", "ui/index.js"].map((path) => join(PETAL, path)).find(existsSync));
  return names;
}

/** Words so common that a definition counts only when it also does what Petal's helper does. */
const COMMON = {
  move: /\.animate\(/,
  morph: /startViewTransition/,
  still: /prefers-reduced-motion/,
  place: /getBoundingClientRect/,
  shine: /data-light|dataset\.light/,
  toast: /<\w|createElement|setTimeout|\.push\(/,
  moved: /\.(splice|toSpliced)\(/,
};

/** The fingerprints of the code of the Petal at `petal`, from its sources. The package carries them in parts.json. */
export function fingerprints(petal) {
  return walk(petal)
    .filter((from) => /^ui\/.*\.tsx?$/.test(from) && !from.endsWith(".d.ts") && from !== "ui/index.ts")
    .sort()
    .flatMap((from) => {
      const code = uncomment(readFileSync(join(petal, from), "utf8"), "js", new Set());
      return codePrints(code).map((unit) => ({ ...unit, from }));
    });
}

function library() {
  const files = walk(PETAL).map((path) => join(PETAL, path));
  const classes = new Set();
  const variables = new Set();
  const carried = join(PETAL, "design/parts.json");
  const prints = existsSync(carried) ? JSON.parse(readFileSync(carried, "utf8")) : fingerprints(PETAL);
  for (const file of files) {
    const from = relative(PETAL, file).replaceAll("\\", "/");
    if (from.endsWith(".css")) {
      const text = uncomment(readFileSync(file, "utf8"), "css", new Set());
      for (const block of blockPrints(text)) prints.push({ ...block, from });
      // A class is Petal's when it stands on its own somewhere; .main in .button.main does not.
      for (const { selector } of rulesOf(text))
        for (const one of split(selector, /,/))
          for (const compound of compounds(one.text)) {
            const own = classesIn(compound);
            if (own.length === 1) classes.add(own[0]);
          }
      if (from === "tokens.css" || from.startsWith("fonts/"))
        for (const m of text.matchAll(/(--[-\w]+)\s*:/g)) variables.add(m[1]);
    }
  }
  // A product with other fonts changes --figures with them (DESIGN.md).
  variables.delete("--figures");
  return { names: exportedNames(), classes, variables, prints, kit };
}

/* ---------- CSS ---------- */

/** Every style rule with its selector, its declarations and where it starts. At-rules are looked into. */
function rulesOf(text) {
  const found = [];
  const open = [];
  let from = 0;
  for (const m of text.matchAll(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|[{};]/g)) {
    if (m[0] === "{") {
      const head = text.slice(from, m.index);
      open.push({ selector: head.trim(), at: from + head.search(/\S|$/), body: m.index + 1, nested: false });
      if (open.length > 1) open[open.length - 2].nested = true;
    } else if (m[0] === "}") {
      const rule = open.pop();
      if (rule && !rule.selector.startsWith("@") && !/^(from|to|[\d.]+%)/.test(rule.selector))
        found.push({ selector: rule.selector, at: rule.at, declarations: text.slice(rule.body, m.index) });
    } else if (m[0] !== ";") continue;
    from = m.index + 1;
  }
  return found;
}

const compounds = (selector) =>
  selector
    .replace(/\[[^\]]*\]/g, "")
    .replace(/:[-\w]+\((?:[^()]|\([^()]*\))*\)/g, "")
    .split(/[\s>+~]+/)
    .filter(Boolean);
const classesIn = (compound) => [...compound.matchAll(/\.(-?[_a-zA-Z][-\w]*)/g)].map((m) => m[1]);

/** Petal's classes that only arrange, so that a product may arrange them anew inside something of its own. */
const ARRANGING = new Set(["page", "stack", "across", "head", "labeled", "nest", "ruled", "empty"]);
const PLACING =
  /^(margin|order|flex|grid-(area|column|row)|align-self|justify-self|place-self|position|top|left|right|bottom|inset|z-index|width|max-width|min-width)(-|$)/;
const ARRANGEMENT =
  /^(display|gap|row-gap|column-gap|padding|height|min-height|max-height|align|justify|place|grid|flex-direction|flex-wrap|overflow)(-|$)/;

/* ---------- reading one file ---------- */

/** The strings of server code, with where each begins. Comments are not strings. */
function strings(text, language) {
  const found = [];
  const patterns = {
    py: /#[^\n]*|[rbfRBF]{0,2}("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/g,
    rs: /\/\/[^\n]*|\/\*[\s\S]*?\*\/|b?r(#*)"[\s\S]*?"\1|b?'(?:\\.|[^'\\\n])'|b?"(?:\\.|[^"\\])*"/g,
    js: /"(?:\\.|[^"\\\n])*"|(?<!\w)'(?:\\.|[^'\\\n])*'|`(?:\\.|\$\{(?:[^{}`]|`(?:\\.|[^`\\])*`|\{[^{}]*\})*\}|[^`\\])*`/g,
  };
  for (const m of text.matchAll(patterns[language]))
    if (!/^(#|\/\/|\/\*)/.test(m[0])) found.push({ at: m.index, text: m[0] });
  return found;
}

// "petal:" and a space, so that the address of a host called petal excuses nothing. In Python it follows "#".
const excuseIn = (file, line) =>
  (file.endsWith(".py")
    ? /#\s*petal:(?=\s|$)[ \t]*(.*?)\s*$/
    : /(?:\/\*|\/\/|<!--|^\s*\*)\s*petal:(?=\s|$|\*)[ \t]*(.*?)\s*(?:\*\/\}?|-->|$)/
  ).exec(line)?.[1];

/** The comment that excuses a whole file, { at: its line, reason }: one with nothing beside it on the first line. */
function wholeExcuse(file, lines) {
  const at = lines[0]?.startsWith("#!") ? 2 : 1;
  const line = lines[at - 1] ?? "";
  const alone = file.endsWith(".py")
    ? /^\s*#\s*petal:/
    : /^\s*(\/\/\s*petal:|\/\*\s*petal:((?!\*\/).)*\*\/\s*$|<!--\s*petal:((?!-->).)*-->\s*$)/;
  const reason = alone.test(line) && excuseIn(file, line);
  return reason ? { at, reason } : null;
}

/* ---------- the rules ---------- */

/** A plain element, or a role, that Petal has a part for. */
const ROLES = {
  menu: "Menu",
  tablist: "Tabs",
  tab: "Tabs",
  tooltip: "Tooltip",
  dialog: "Dialog",
  alertdialog: "Dialog",
};

const SENDS = "Button with submit, or Form";
/** Attributes that send to another form, or in another way. */
const OWN_SENDING = /^form((a|A)ction|(m|M)ethod|(e|E)nc(t|T)ype|(t|T)arget|(n|N)o(v|V)alidate)?$/;

function plainElements(code, report) {
  const value = (tag, name) => tag.attributes[name]?.value.replace(/^\{?\s*["'`]?|["'`]?\s*\}?$/g, "");
  const has = (tag, pattern) => [...Object.keys(tag.attributes), ...tag.bare].some((name) => pattern.test(name));
  for (const tag of tags(code, "[a-z][a-z0-9]*")) {
    const name = /^<([a-z0-9]+)/.exec(code.slice(tag.at))?.[1];
    const role = value(tag, "role");
    const say = (what, part) => report(tag.at, what, part);
    // Names Field's prop for what the box has of its own, so that nobody keeps it for that.
    const field = (limits, ...first) => {
      const props = [
        ...first,
        limits && has(tag, /^max[Ll]ength$/) && "maxLength",
        has(tag, /^aria-label$/) && "labelUnseen",
      ].filter(Boolean);
      return props.length ? `Field with ${props.join(" and ")}` : "Field";
    };
    // What Petal's Button cannot do has no part: opening a popup, following the pointer. Of the keys it passes on
    // onKeyDown only.
    const beyondButton = () =>
      has(tag, /^(aria-haspopup|popovertarget|popoverTarget|draggable)$/) ||
      has(tag, /^on(Pointer|Mouse|Touch|Drag|pointer|mouse|touch|drag|[Kk]ey([Uu]p|[Pp]ress))/);
    // On an input or a button too, which the rules below would pass over. Switch gives no ref, as Check.
    if (role === "switch") {
      if (!has(tag, /^ref$/)) say("a switch made here", "Switch");
    } else if (role && ROLES[role]) say(`an element with role ${role}, made here`, ROLES[role]);
    else if (role) continue;
    else if (name === "button") {
      const type = value(tag, "type");
      if (type === "reset" || beyondButton()) continue;
      if (type !== "submit") say("a plain <button>", "Button (or Confirm, to delete for good)");
      // With a name or value, or a form of its own choosing, it sends what Button cannot.
      else if (!has(tag, /^(name|value)$/) && !has(tag, OWN_SENDING)) say("a plain submit <button>", SENDS);
    } else if (name === "select") {
      if (!has(tag, /^(multiple|ref)$/)) say("a plain <select>", "Select");
    } else if (name === "textarea") {
      if (!has(tag, /^(readonly|readOnly)$/)) say("a plain <textarea>", field(true, "long"));
    } else if (name === "input") {
      const type = tag.attributes.type ? value(tag, "type") : "text";
      if (has(tag, /^(readonly|readOnly|list|multiple)$/)) continue;
      // Check gives no ref; Field and Button do.
      if (type === "checkbox") {
        if (!has(tag, /^ref$/)) say("a plain tick box", "Check");
      } else if (type === "range") {
        // Slider gives none either.
        if (!has(tag, /^ref$/)) say("a plain range <input>", "Slider");
      } else if (/^(text|number|date|email|password|search)$/.test(type))
        say(`a plain ${type} <input>`, field(!/^(number|date)$/.test(type)));
      else if (type === "button") say("a plain <input> button", "Button");
      // Its value is only its words, unless a name sends it along.
      else if (type === "submit" && !beyondButton() && !has(tag, /^name$/) && !has(tag, OWN_SENDING))
        say("a plain submit <input>", SENDS);
    } else if (name === "dialog") say("a plain <dialog>", "Dialog");
  }
}

/* ---------- parts known by what they do, under any name ---------- */

/** Petal's classes for these parts. A rule that is only about them is rule 4's, not a second part. */
const PART_CLASSES = new Set(["top-bar", "top-under", "to-top", "columns", "column", "column-body"]);
/** A name that says it is the top of a page; not .card-header or .table-header. */
const TOP_BAR =
  /^((site|app|page|main|global|primary|mobile|sticky|fixed|top)[-_]?)?(top[-_]?bar|top[-_]?nav|nav[-_]?bar|app[-_]?bar|masthead)$|^(site|app|page|main|global|primary|mobile|sticky|fixed|top)[-_]?header$/i;
/** What has a top of its own, which is not the page's. */
const HOLDER = /dialog|modal|card|panel|drawer|popover|sheet|table|thead|menu|sidebar|column|lane/i;
/** What a page is made of, around its top bar. */
const PAGE_LEVEL = /^(html|body|main|:root|[#.](root|app|page|layout|shell|wrapper))$/i;
const BOARD_COLUMN = /^(((kanban|board)[-_])?(column|lane|swimlane)|(kanban|board)[-_]?col)$/i;
const COLUMN_INSIDE = /^(ul|ol|[.#](cards|tasks|items|list|body|content|scroll))$/i;
const COLUMN_PART = /(__|[-_])(body|cards|tasks|items|list|scroll|scroller|content)$|(Body|Cards|List|Scroll|Content)$/;
const BACK_CLASS = /^(back|scroll|go|return|jump)[-_]?(to[-_]?)?top([-_]?(button|btn|link|fab))?$/i;
const BACK_WORDS = /^(back|scroll|go|return|jump)( back| up)? to (the )?top( of (the )?page)?$/i;
const ONLY_SCROLLS_UP =
  /^[{"'\s]*(\(\s*\)\s*=>\s*\{?\s*)?((window|document\.(documentElement|body))\??\.)?scrollTo\(\s*(0\s*,\s*0|\{\s*top\s*:\s*0\s*(,\s*behavior\s*:\s*["']\w+["']\s*)?,?\s*\})\s*\)[;\s}"']*$/;

const namesIn = (compound) => [...compound.matchAll(/[.#](-?[_a-zA-Z][-\w]*)/g)].map((m) => m[1]);

/** Whether a selector, as compounds from the outside in, is about the top of the page. */
function namesTopBar(chain) {
  const subject = chain.at(-1);
  const around = chain.slice(0, -1);
  const element = /^[a-z]+/.exec(subject)?.[0];
  // .is-stuck and the like say how it is, not what it is.
  const names = namesIn(subject).filter((n) => !/^((is|has)-.*|sticky|fixed|scrolled|stuck)$/.test(n));
  if (names.some((n) => TOP_BAR.test(n.split("--")[0]))) return !around.some((c) => HOLDER.test(c));
  // header, nav and .header are every card's too, so they count only for the page itself.
  const plain = names.length ? names.every((n) => n === "header") : element === "header" || element === "nav";
  return plain && around.every((c) => PAGE_LEVEL.test(c));
}

/** Whether a selector is about one column of a board, or what is listed in it. */
function namesColumn(chain) {
  const column = (name) => BOARD_COLUMN.test(name.split("--")[0]);
  const names = namesIn(chain.at(-1));
  if (names.some((n) => column(n) || (COLUMN_PART.test(n) && column(n.replace(COLUMN_PART, ""))))) return true;
  return COLUMN_INSIDE.test(chain.at(-1)) && chain.slice(0, -1).some((c) => namesIn(c).some(column));
}

/** Rule 3 in style sheets: a top bar, a way back up or scrolling columns of the product's own. */
function ownStyledParts(code, report) {
  const open = [];
  for (const rule of rulesOf(code).sort((a, b) => a.at - b.at)) {
    // A nested rule is read with the selectors around it.
    while (open.length && rule.at >= open.at(-1).end) open.pop();
    const outer = open.at(-1)?.selectors;
    const selectors = split(rule.selector, /,/).flatMap(({ text }) =>
      outer ? outer.map((o) => (text.includes("&") ? text.replaceAll("&", o) : `${o} ${text}`)) : [text],
    );
    open.push({ selectors, end: code.indexOf(rule.declarations, rule.at) + rule.declarations.length });

    const own = rule.declarations.replace(/[^;{}]*\{[^{}]*\}/g, "").trim();
    const has = (pattern) => new RegExp(`(?:^|;)\\s*(?:${pattern})\\s*(!important\\s*)?(?=;|$)`).test(own);
    const sticks =
      has("position\\s*:\\s*(-webkit-)?(sticky|fixed)") &&
      has("(top|inset-block-start)\\s*:\\s*0(px|rem|em)?|inset\\s*:\\s*0(px)?(\\s+0(px)?)?\\s+auto(\\s+0(px)?)?") &&
      // Held at the bottom too, or as high as the window, it is a rail at the side.
      !has("bottom\\s*:\\s*0(px)?|height\\s*:\\s*100[sld]?(vh|%)");
    // In "overflow: a b", b is up and down.
    const scrolls = has("(overflow-y\\s*:|overflow\\s*:(\\s*[a-z]+(?=\\s+(auto|scroll)))?)\\s*(auto|scroll)");

    for (const selector of selectors) {
      if (selector.includes("::")) continue;
      const chain = compounds(selector).map((c) => c.replace(/(?!^):[-\w]+/g, ""));
      if (!chain.length) continue;
      const classes = classesIn(chain.at(-1));
      if (classes.length && classes.every((name) => PART_CLASSES.has(name))) continue;
      if (sticks && namesTopBar(chain)) report(rule.at, "its own bar that stays at the top", "TopBar");
      else if (classes.some((name) => BACK_CLASS.test(name)))
        report(rule.at, "its own way back to the top", "BackToTop");
      else if (scrolls && namesColumn(chain)) report(rule.at, "its own columns that each scroll", "ScrollColumns");
      else continue;
      break;
    }
  }
}

/** Rule 3 in markup: a control that only goes back to the top, or one classed as such. */
function ownWayUp(code, report) {
  const say = (at) => report(at, "its own way back to the top", "BackToTop");
  for (const tag of tags(code, "button|a|Button|Link")) {
    const text = tag.to < 0 ? "" : code.slice(tag.from, tag.to);
    const words = [text, ...["aria-label", "title", "label"].map((n) => tag.attributes[n]?.value ?? "")];
    const named = words.some((word) =>
      BACK_WORDS.test(
        word
          .replace(/<[^<>]*>|&\w+;|[{}"'`\u2190-\u21ff]/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .replace(/\.$/, ""),
      ),
    );
    const does = ["onClick", "onPress", "onclick"].some((n) => ONLY_SCROLLS_UP.test(tag.attributes[n]?.value ?? ""));
    if (named || does) say(tag.at);
  }
  for (const m of code.matchAll(/(?<![-\w])class(?:Name)?\s*=\s*(?:\{\s*)?["'`]([^"'`]*)/g))
    if (m[1].split(/\s+/).some((name) => BACK_CLASS.test(name))) say(m.index);
}

/** Definitions under a name Petal exports, also wrapped, or exported under one. */
function ownParts(code, names, report) {
  const fromPetal = new Set();
  for (const m of code.matchAll(/import\s+([^;"']*?)\s+from\s+["']([^"']+)["']/g))
    if (/petal/i.test(m[2])) for (const word of m[1].match(/[\w$]+/g) ?? []) fromPetal.add(word);

  const bodies = new Map();
  const declared =
    /^([ \t]*)(export\s+(?:default\s+)?)?(?:async\s+)?(function\*?|class|const|let|var)\s+([\w$]+)([^\n]*)/gm;
  for (const m of code.matchAll(declared)) {
    const [, indent, , kind, name, rest] = m;
    const next = new RegExp(`\\n${indent}(?=(export |async |function |class |const |let |var |\\}\\s*$))`, "gm");
    next.lastIndex = m.index + m[0].length;
    const end = next.exec(code)?.index ?? code.length;
    const body = code.slice(m.index, end + 200);
    const own = code.slice(m.index, Math.max(end, m.index + m[0].length));
    const value = /^(const|let|var)$/.test(kind) ? /=\s*([\s\S]*)$/.exec(rest)?.[1] : undefined;
    const wraps = value !== undefined && /^(React\.)?(memo|forwardRef|lazy|observer)\b|^styled\b/.test(value.trim());
    const callable =
      value === undefined
        ? /^(function\*?|class)$/.test(kind)
        : wraps ||
          /^(async\s*)?(\(|<|function\b|[\w$]+\s*=>)/.test(value.trim()) ||
          (value.trim() === "" && /=\s*$/.test(rest));
    bodies.set(name, { callable, wraps, own, at: m.index + indent.length, top: indent === "" });
    if (!names.has(name) || !callable || fromPetal.has(name)) continue;
    const component = /^[A-Z]/.test(name);
    if (component && !wraps && !/<[A-Za-z>]|createElement\(/.test(own)) continue;
    if (!component && indent !== "") continue;
    // A list helper is short: what follows it is not looked at, where a splice would be another's.
    if (COMMON[name] && !COMMON[name].test(name === "moved" ? own : body)) continue;
    report(m.index + indent.length, name, `its own ${name}`);
  }
  // Handed out under a Petal name: export { Mine as Button }, export const Button = Mine.
  for (const m of code.matchAll(/export\s*\{([^}]*)\}(?:\s*from\s*["']([^"']+)["'])?/g)) {
    if (m[2] && !m[2].startsWith(".")) continue;
    if (m[2] && /petal/i.test(m[2])) continue;
    for (const part of m[1].matchAll(/([\w$]+)\s+as\s+([\w$]+)/g)) {
      const [, inner, outer] = part;
      if (inner !== outer && names.has(outer) && !fromPetal.has(inner) && !COMMON[outer])
        report(m.index + m[0].indexOf(part[0]), outer, `${inner} handed out as ${outer}`);
    }
  }
  for (const m of code.matchAll(/export\s+const\s+([\w$]+)\s*=\s*([\w$]+)\s*;/g)) {
    const [, outer, inner] = m;
    if (names.has(outer) && !COMMON[outer] && bodies.get(inner)?.callable && !fromPetal.has(inner))
      report(m.index, outer, `${inner} handed out as ${outer}`);
  }
}

/** Code and style compared with Petal's and with the old kit's, after evening out names, spaces and comments. */
function copies(text, kind, petal, report) {
  const units = kind === "css" ? blockPrints(text) : codePrints(text);
  for (const unit of units) {
    const same = (other) => other.kind === unit.kind && printsAlike(unit, other);
    const now = petal.prints.find(same);
    if (now) {
      const part = now.from.startsWith("ui/") && now.kind === "code" ? now.name : null;
      report(
        unit.at,
        `a copy of Petal's ${now.name}${unit.name === now.name ? "" : ` (here ${unit.name})`}`,
        part && petal.names.has(part) ? part : `what ${now.from} has`,
      );
    } else {
      const old = petal.kit.units.find(same);
      if (old) report(unit.at, `left from the old design kit (${old.name} in ${old.from})`, `what Petal has`);
    }
  }
}

/* ---------- what nothing uses ---------- */

const IMPORTS =
  /\b(?:from|import)\s*\(?\s*["']([^"'\n]+)["']|@import\s+(?:url\()?\s*["']([^"']+)["']|url\(\s*["']?([^"')]+)|new URL\(\s*["']([^"']+)["']|<(?:script|link|img)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"']+)["']/g;

// Each takes its whole comment, so that backing up never reads what is commented out.
const COMMENTS = String.raw`\/\/[^\n]*(?![^\n])|\/\*(?:(?!\*\/)[\s\S])*\*\/`;
const QUOTED = String.raw`"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\x60(?:\\.|[^\x60\\])*\x60`;

/** The patterns of every import.meta.glob call, one or a list, also with a type between: glob<Page>(…). */
function globbed(text) {
  const found = [];
  for (const call of text.matchAll(/import\.meta\.glob(?!\w)/g)) {
    let at = call.index + call[0].length;
    const next = (pattern) => {
      const sticky = new RegExp(`(?:\\s|${COMMENTS})*(?:${pattern})`, "y");
      sticky.lastIndex = at;
      const m = sticky.exec(text);
      if (m) at = sticky.lastIndex;
      return m;
    };
    if (next("<")) {
      // The type ends at the ">" that closes the first "<"; the one in "=>" closes nothing.
      const marks = new RegExp(`${COMMENTS}|${QUOTED}|=>|[<>]`, "g");
      marks.lastIndex = at;
      for (let depth = 1, m = marks.exec(text); depth && m; m = marks.exec(text)) {
        if (m[0] === "<") depth++;
        else if (m[0] === ">") depth--;
        at = marks.lastIndex;
      }
    }
    if (!next("\\(")) continue;
    const list = next("\\[");
    do {
      const one = next(`(${QUOTED})`);
      if (!one) break;
      found.push(one[1].slice(1, -1));
    } while (list && next(","));
  }
  return found;
}

/** The files in src/ that no page reaches. Nothing is said when the way in cannot be told for sure. */
function unreached(files, read) {
  const all = new Set(files);
  const candidates = files.filter(
    (f) => f.startsWith("src/") && /\.(tsx?|jsx?|mjs|css|svg|png|jpe?g|webp|woff2?)$/.test(f),
  );
  const pages = files.filter((f) => f.endsWith(".html") && !TEST.test(f));
  const reached = new Set();
  const queue = [];
  const reach = (path) => {
    if (all.has(path) && !reached.has(path)) {
      reached.add(path);
      queue.push(path);
    }
  };
  const resolveFrom = (from, spec) => {
    const clean = spec.split(/[?#]/)[0];
    let base;
    if (clean.startsWith(".")) base = join(dirname(from), clean);
    else if (clean.startsWith("/")) base = clean.slice(1);
    else if (/^[@~]\//.test(clean)) base = join("src", clean.slice(2));
    else if (all.has(join(dirname(from), clean)) && /\.(html|css)$/.test(from)) base = join(dirname(from), clean);
    else base = join("src", clean);
    base = base.replaceAll("\\", "/");
    const bare = base.replace(/\.(js|jsx|mjs)$/, "");
    const endings = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".d.ts", "/index.ts", "/index.tsx", "/index.js"];
    const hit = [...endings.map((e) => base + e), ...endings.map((e) => bare + e)].find((p) => all.has(p));
    return hit ?? (/^(\.|\/|[@~]\/)/.test(clean) ? null : undefined);
  };
  let unsure = false;
  const follow = (path) => {
    const text = read(path);
    for (const m of text.matchAll(IMPORTS)) {
      const spec = m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5];
      const hit = resolveFrom(path, spec);
      if (hit) reach(hit);
      else if (hit === null && /^[@~]\//.test(spec)) unsure = true;
    }
    // Files named in a way that cannot be followed one by one: everything under that folder counts as used.
    const imported = [...text.matchAll(/import\(\s*`([^`]*)/g)].map((m) => m[1]);
    // A pattern that starts with "!" leaves files out.
    for (const spec of [...imported, ...globbed(text).filter((pattern) => !pattern.startsWith("!"))]) {
      const start = /^[^"'$*{]*/.exec(spec)[0];
      let folder;
      if (start.startsWith("/")) folder = start.slice(1);
      else if (/^[@~]\//.test(start)) folder = `src/${start.slice(2)}`;
      else folder = join(dirname(path), start).replaceAll("\\", "/");
      for (const file of candidates) if (file.startsWith(folder)) reach(file);
    }
  };
  for (const page of pages) follow(page);
  if (![...reached].some((f) => f.startsWith("src/"))) return [];
  // What the server, the settings and other code outside src/ name is in use too.
  for (const path of files) {
    if (path.startsWith("src/") || TEST.test(path) || !(CODE.test(path) || /(^|\/)[\w.-]*\.json$/.test(path))) continue;
    if (/package-lock\.json$/.test(path)) continue;
    follow(path);
    for (const m of read(path).matchAll(/src\/[\w./-]+/g)) reach(m[0]);
  }
  while (queue.length) {
    const path = queue.pop();
    if (CODE.test(path) || /\.(css|html)$/.test(path)) follow(path);
  }
  if (unsure) return [];
  return candidates.filter((f) => !reached.has(f) && !TEST.test(f) && !/\.d\.ts$/.test(f));
}

/** Whether a class is written anywhere, also put together from a beginning or an end, as `tag-${kind}`. */
function classUse(texts) {
  const all = texts.join("\n");
  const words = new Set(all.match(/-?[_a-zA-Z][-\w]*/g));
  const starts = [...all.matchAll(/([_a-zA-Z][-\w]*[-_])(?=\$\{|\{|["']\s*\+|%s)/g)].map((m) => m[1]);
  const ends = [...all.matchAll(/(?:\}|\+\s*["'])([-_][-\w]+)/g)].map((m) => m[1]);
  return (name) => words.has(name) || starts.some((s) => name.startsWith(s)) || ends.some((e) => name.endsWith(e));
}

/* ---------- notes that point at the old kit ---------- */

function oldPaths(kit) {
  const paths = new Set(kit.files.map((f) => f.from));
  const found = [...paths].flatMap((path) => [path, path.replace(/\.(tsx?|mjs)$/, "")]);
  const escaped = [...new Set([...found, "src/ui/", "src/fonts/"])]
    .sort((a, b) => b.length - a.length)
    .map((p) => p.replace(/[.\\]/g, "\\$&"));
  // Not inside a longer path: node_modules/petal/design/check.mjs is Petal's own.
  return new RegExp(`(?<![\\w/.-])((?:\\.\\.?/)*)(${escaped.join("|")})(?![\\w-]|\\.\\w)`, "g");
}

/* ---------- all of it ---------- */

/** Whether the product has Petal as a package, by its package.json. Its own name does not count. */
function dependsOnPetal(root) {
  try {
    const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    return ["dependencies", "devDependencies"].some((kind) => manifest[kind]?.petal);
  } catch {
    return false;
  }
}

/** Where a release of Petal on GitHub has its packed file: the tag and the file name one version. */
export const RELEASE =
  /^https:\/\/github\.com\/[\w-]+\/petal\/releases\/download\/v(\d+\.\d+\.\d+(?:-[\w.]+)?)\/petal-\1\.tgz$/;

/** The name package.json gives petal when it is neither a packed file in the product nor a release address, or null. */
function unpacked(root, text) {
  let manifest;
  try {
    manifest = JSON.parse(text);
  } catch {
    return null;
  }
  const named = (kinds) => kinds.map((kind) => manifest[kind]?.petal).filter((spec) => spec !== undefined);
  const own = named(["dependencies", "devDependencies", "optionalDependencies"]);
  // A peer that the product installs itself takes that one; alone, npm fetches it.
  const specs = own.length ? own : named(["peerDependencies"]);
  const packed = (spec) => {
    if (RELEASE.test(spec)) return true;
    const path = /^file:(?!\/)(.+\.tgz)$/.exec(spec)?.[1];
    if (!path) return false;
    const file = resolve(root, path);
    return !relative(root, file).startsWith("..") && (statSync(file, { throwIfNoEntry: false })?.isFile() ?? false);
  };
  return specs.find((spec) => !packed(spec)) ?? null;
}

/** What the product at `root` keeps of its own, within `folders`: { findings, exceptions }. */
export function drift(root = process.cwd(), folders = []) {
  root = realpathSync(root);
  const petal = library();
  const { tokens, lists } = readRules();
  const installed = dependsOnPetal(root);
  const lib = "petal";
  const files = walk(root).sort();
  const texts = new Map();
  const read = (path) => {
    if (!texts.has(path)) texts.set(path, readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n"));
    return texts.get(path);
  };
  // In Petal's own repository the tests are tests of petal/, and look like what they came from.
  const own = resolve(root, "petal") === PETAL;
  const wanted = folders.map((f) => relative(root, realpathSync(resolve(root, f))).replaceAll("\\", "/"));
  const within = (path) => !wanted.length || wanted.some((w) => !w || path === w || path.startsWith(`${w}/`));

  const findings = new Map();
  const exceptions = new Map();
  const lines = new Map();
  // What a file's own comment covers: { at, reason, keys of the findings }.
  const wholes = new Map();
  const add = (file, line, rule, what, use) => {
    if (!within(file)) return;
    if (!lines.has(file)) {
      lines.set(file, /\.(png|jpe?g|webp|woff2?)$/.test(file) ? [] : read(file).split("\n"));
      const whole = wholeExcuse(file, lines.get(file));
      if (whole) wholes.set(file, { ...whole, keys: new Set() });
    }
    const excuse = excuseIn(file, lines.get(file)[line - 1] ?? "");
    const whole = wholes.get(file);
    const key = `${file}:${line}:${rule}:${what}`;
    if (excuse && line !== whole?.at) exceptions.set(`${file}:${line}`, { file, line, reason: excuse });
    // A comment without a reason is put right, not covered.
    else if (whole && rule !== 0) whole.keys.add(key);
    else findings.set(key, { file, line, rule, what, use });
  };
  // The package hands out its parts by its own name; Petal itself from the folder ui.
  const parts = installed ? lib : `${lib}/ui`;
  const part = (name) => (name.startsWith("what ") ? name.replace("what ", `what ${lib}/`) : `${name} from ${parts}`);

  const manifest = files.includes("package.json") ? read("package.json") : "";
  const isKit = (path) => petal.kit.files.find((f) => f.hash === fileHash(join(root, path), path));

  for (const path of files) {
    const test = TEST.test(path);
    if (!within(path) || basename(path) === "package-lock.json" || (own && test)) continue;
    const skill = path.startsWith(".claude/") || basename(path) === "DESIGN.md";

    // 2: whole files of the old kit, fonts and notes included.
    const whole = isKit(path);
    if (whole) add(path, 1, 2, `left from the old design kit (${whole.from})`, `delete it and use ${lib}`);
    else if (skill && NOTE.test(path)) {
      const print = textPrint(read(path));
      const old = petal.kit.texts.find((t) => printsAlike(print, t));
      if (old) add(path, 1, 2, `left from the old design kit (${old.from})`, `delete it and use ${lib}`);
    }

    const kind = /\.css$/.test(path) ? "css" : CODE.test(path) ? "js" : /\.html?$/.test(path) ? "markup" : null;
    const language = /\.(rs|py)$/.exec(path)?.[1] ?? (kind === "js" ? "js" : null);
    if (!kind && !language) continue;
    const source = read(path);
    const code = kind ? uncomment(source, kind, new Set()) : source;
    const say = (rule, at, what, use) => add(path, lineOf(code, at), rule, what, use);

    // 1 and 2
    if (kind === "js") ownParts(code, petal.names, (at, name, what) => say(1, at, what, part(name)));
    if ((kind === "js" || kind === "css") && !whole)
      copies(code, kind, petal, (at, what, use) => {
        const line = lineOf(code, at);
        const named = `${path}:${line}:1:its own ${what.split(" ").pop()}`;
        if (!findings.has(named) && !wholes.get(path)?.keys.has(named))
          add(path, line, 2, what, use === "what Petal has" ? `what ${lib} has` : part(use));
      });

    // Exceptions without a reason.
    source.split("\n").forEach((line, i) => {
      if (excuseIn(path, line) === "") add(path, i + 1, 0, "an exception without a reason", "write petal: and why");
    });
    // A file that is the old kit's as a whole is deleted; its lines are not listed one by one.
    if (test || whole) continue;

    // 3
    if (/\.(tsx|jsx|js|svelte|vue|astro|html?)$/.test(path)) {
      // In a .js file, what is in a string is a page written by code: rule 5.
      let seen = code;
      if (/\.js$/.test(path))
        for (const s of strings(code, "js"))
          if (s.text.includes("<"))
            seen = seen.slice(0, s.at) + s.text.replace(/[^\n]/g, " ") + seen.slice(s.at + s.text.length);
      const report = (at, what, name) => say(3, at, what, part(name));
      plainElements(seen, report);
      ownWayUp(seen, report);
    }
    if (kind === "css") ownStyledParts(code, (at, what, name) => say(3, at, what, part(name)));

    // 4
    if (kind === "css") styleRules(code, petal, lib, parts, say);
    const colors = (rule, at, why) => {
      if (rule === "color" && /^(literal|named) color/.test(why))
        say(4, at, why.replace(/\s+/g, " "), `a color variable of ${lib}/tokens.css`);
    };
    const rules = { tokens, lists };
    if (kind === "css") css(code, 0, rules, colors);
    // Colors in a tool or a setting reach no page; in one that writes a page, rule 5 sees the page.
    else if (kind === "js" && /^(src|public)\/|\.[jt]sx$/.test(path)) script(code, rules, colors);
    // Petal is where those fonts come from: what makes its own files of them reads the packages.
    const maker = own && path.startsWith("tools/");
    for (const m of maker ? [] : code.matchAll(new RegExp(FONT_PACKAGE, "g")))
      say(4, m.index, `a font package Petal brings (${m[0]})`, `${lib}/base.css, and remove the package`);
    // 5
    if (language) {
      for (const s of strings(code, language)) {
        const before = code.slice(Math.max(0, s.at - 40), s.at);
        // A string that is only looked for, as in text.includes("<style>"), writes no page.
        if (/\.(includes|indexOf|replace|replaceAll|startsWith|split|match|find|contains)\(\s*$/.test(before)) continue;
        for (const m of s.text.matchAll(/<style[\s>]|<button[\s>/]|(?<![-\w])font-family\s*:(?!\s*inherit)/g))
          say(
            5,
            s.at + m.index,
            `a page written here with its own ${m[0]
              .replace(/[\s:/>]+$/, "")
              .replace("<style", "<style>")
              .replace("<button", "<button>")}`,
            `${lib}/base.css and its classes, or the parts of ${parts}`,
          );
      }
    }
    if (kind === "markup" || kind === "js") {
      for (const m of code.matchAll(/<style[\s>]/g)) {
        const quoted =
          language && strings(code, language).some((s) => m.index >= s.at && m.index < s.at + s.text.length);
        if (!quoted) say(5, m.index, "a page with its own <style>", `${lib}/base.css and its classes`);
      }
      if (kind === "markup") {
        for (const m of code.matchAll(/(?<![-\w])font-family\s*:(?!\s*inherit)/g))
          say(5, m.index, "a page with its own font-family", `the fonts of ${lib}/base.css`);
      }
    }
  }

  // 6: files, styles and packages nothing uses.
  for (const path of unreached(files, read)) add(path, 1, 6, "no page reaches this file", "delete it");
  const users = files.filter((f) => /\.(tsx?|jsx?|mjs|cjs|html?|svelte|vue|astro|rs|py|php|rb|go|svg|mdx)$/.test(f));
  const used = classUse(users.map(read));
  for (const path of files.filter((f) => f.endsWith(".css") && !TEST.test(f) && within(f))) {
    const code = uncomment(read(path), "css", new Set());
    for (const { selector, at } of rulesOf(code)) {
      if (selector.includes("&") || selector.includes(":global")) continue;
      const each = split(selector, /,/).map((one) => compounds(one.text).flatMap(classesIn));
      const dead = (names) => names.length && names.every((n) => !petal.classes.has(n) && !used(n));
      if (each.every(dead))
        add(path, lineOf(code, at), 6, `a style for .${each[0][0]}, which appears nowhere`, "delete it");
    }
  }
  if (manifest && !own) {
    const code = files.filter((f) => /\.(tsx?|jsx?|mjs|css|html)$/.test(f));
    manifest.split("\n").forEach((line, i) => {
      const name = FONT_PACKAGE.exec(line)?.[0];
      if (!name) return;
      const imported = code.some((f) => read(f).includes(name));
      add(
        "package.json",
        i + 1,
        imported ? 4 : 6,
        imported ? `a font package Petal brings (${name})` : `a package only the old kit needed (${name})`,
        `the fonts of ${lib}/base.css, and remove the package`,
      );
    });
  }

  // 7: notes, briefs and tests that send people to a file of the old kit.
  const pointer = oldPaths(petal.kit);
  const there = (path) =>
    ["", ".ts", ".tsx", ".mjs"].map((e) => path + e).find((p) => existsSync(join(root, p))) ?? null;
  for (const path of files.filter((f) => (NOTE.test(f) || (!own && TEST.test(f) && CODE.test(f))) && within(f))) {
    read(path)
      .split("\n")
      .forEach((line, i) => {
        for (const m of line.matchAll(pointer)) {
          const [, up, target] = m;
          const beside = up ? join(dirname(path), up, target).replaceAll("\\", "/") : null;
          const found = (beside && there(beside)) ?? there(target);
          let state = "which is gone";
          if (found) {
            if (statSync(join(root, found)).isDirectory() || !isKit(found)) continue;
            state = "which is a second copy of what Petal has";
          }
          add(path, i + 1, 7, `sends people to ${target}, ${state}`, `point to ${lib} instead`);
        }
      });
  }

  // 8: the library is there and nothing takes anything from it.
  if (installed) {
    const takes = files.some(
      (f) =>
        !TEST.test(f) &&
        /\.(tsx?|jsx?|mjs|cjs|css|html?|svelte|vue|astro|rs|py)$/.test(f) &&
        /(?:from|import|src=|href=)\s*\(?\s*["'][^"'\n]*petal(\/|["'])/i.test(
          uncomment(read(f), f.endsWith(".css") ? "css" : "js", new Set()),
        ),
    );
    const where = ["index.html", "package.json"].find((f) => files.includes(f)) ?? files[0];
    if (!takes && where)
      add(where, 1, 8, "the product has Petal and imports nothing from it", `${lib}/base.css and ${parts}`);
  }

  // 9: what npm would install, and what is left over.
  const line = manifest.split("\n").findIndex((l) => /"petal"\s*:/.test(l)) + 1;
  const spec = unpacked(root, manifest);
  if (spec !== null)
    add(
      "package.json",
      line || 1,
      9,
      /^https?:/.test(spec)
        ? `petal is named "${spec}", which is not the address of a release of Petal on GitHub`
        : `petal is named "${spec}", no packed file that is here and no release address: this installs another package from npm's registry`,
      "file:petal-<version>.tgz, with that file beside package.json (petal-move petal-<version>.tgz), or a release address",
    );
  // In Petal's own repository `npm run pack` leaves one per version.
  const packs = own ? [] : files.filter((f) => /^petal-\d+\.\d+\.\d+(-[\w.]+)?\.tgz$/.test(f));
  if (manifest && packs.length > 1)
    add(
      "package.json",
      line || 1,
      9,
      `more than one packed Petal lies here (${packs.join(", ")})`,
      "the one package.json names, and delete the others",
    );

  // Products take the package; a copy that came back is said, not used.
  if (manifest && existsSync(join(root, "vendor/petal")))
    add(
      "package.json",
      line || 1,
      9,
      `vendor/petal is left over, ${installed ? "though petal is in package.json" : "and Petal is a package now"}`,
      installed ? "petal, and delete vendor/petal" : 'petal-move (DESIGN.md, "Move from vendor/petal")',
    );

  for (const [file, { reason, keys }] of wholes)
    if (keys.size) exceptions.set(`${file}:1`, { file, line: 1, reason, covers: keys.size });

  const order = (a, b) => a.file.localeCompare(b.file) || a.line - b.line;
  return { findings: [...findings.values()].sort(order), exceptions: [...exceptions.values()].sort(order) };
}

/** Rule 4 in style sheets: Petal's classes, variables, faces and light, set again by the product. */
function styleRules(code, petal, lib, parts, say) {
  for (const { selector, at, declarations } of rulesOf(code)) {
    const properties = [...declarations.matchAll(/(?:^|;)\s*([-\w]+)\s*:/g)].map((m) => m[1]);
    for (const one of split(selector, /,/)) {
      const chain = compounds(one.text);
      const subject = classesIn(chain.at(-1) ?? "");
      // .button.choose is a kind of the product's own.
      if (!subject.length || !subject.every((name) => petal.classes.has(name))) continue;
      const bare = chain.length === 1 && /^\./.test(chain[0]);
      const arranging = subject.every((name) => ARRANGING.has(name));
      const placed = properties.every((p) => PLACING.test(p) || (arranging && ARRANGEMENT.test(p)));
      if (bare || !placed) {
        say(
          4,
          at,
          `its own rule for Petal's .${subject[0]}`,
          `.${subject[0]} of ${lib} as it is, or a class of your own`,
        );
        break;
      }
    }
  }
  for (const m of code.matchAll(/(?<![-\w])(--[-\w]+)\s*:/g))
    if (petal.variables.has(m[1])) say(4, m.index, `sets Petal's ${m[1]} again`, `the value in ${lib}/tokens.css`);
  for (const m of code.matchAll(/@font-face\s*\{[^}]*\}/g))
    if (FONT_FAMILY.test(m[0])) say(4, m.index, "its own face for a font Petal brings", `${lib}/base.css`);
  for (const m of code.matchAll(/prefers-color-scheme/g))
    say(4, m.index, "its own colors by day and night", `followLight from ${parts} and data-light`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const asked = args.filter((a) => a !== "--json");
  const missing = asked.filter((folder) => !existsSync(folder));
  if (missing.length) {
    console.error(`There is no ${missing.join(", ")} here. Run from the product root.`);
    process.exit(2);
  }
  const result = drift(process.cwd(), asked);
  if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else {
    for (const f of result.findings) console.log(`${f.file}:${f.line}: ${f.what}. Use: ${f.use}.`);
    for (const e of result.exceptions) {
      const covers = e.covers ? ` (covers ${e.covers} ${e.covers === 1 ? "finding" : "findings"})` : "";
      console.log(`exception ${e.file}:${e.line}: ${e.reason}${covers}`);
    }
    console.log(`${result.findings.length} findings, ${result.exceptions.length} exceptions`);
  }
  if (result.findings.length) process.exitCode = 1;
}
