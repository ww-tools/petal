// Fails when a file breaks a rule of DESIGN.md that can be read from the source. Run from the product root:
//   node vendor/petal/design/check.mjs [folder or file ...]   (without any: src, index.html, public)
// A product's copy of Petal (vendor/petal) is left out, since Petal checks itself.
// A finding is dropped only when its line has a comment that starts with "design:" and says why.
import { existsSync, globSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const NAMED = `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown
burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod
darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue
firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew
hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid
mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream
mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen
paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red rosybrown royalblue
saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen
steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen`;
const NAMED_COLOR = new RegExp(`(?<![-\\w.#])(${NAMED.split(/\s+/).join("|")})(?![-\\w.(])`, "i");
const HEX = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![-\w])/i;
const COLOR_FUNCTION = /(?<![-\w])(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i;
const GRADIENT = /[-\w]*gradient\(/i;
const COLORED =
  /^(--|color$|.*-color$|(background|border|outline|text-decoration|column-rule)(-|$)|fill$|stroke$|bgcolor$|caret$|filter$|(box|text)-shadow$)/;
const SPARKLE =
  /[✦✧✨❇❈]|&#(?:x0*27(?:28|26|27|47|48)|0*(?:10024|10022|10023|10055|10056));|\\(?:u\{?|0{0,2})27(?:28|26|27|47|48)\}?/i;
const SPARKLE_NAME =
  /(?:\bimport\b.*|<\/?|\bclass(?:Name)?\s*=.*|\.|\b(?:function|const|class)\s+)[\w-]*sparkle|sparkle[\w-]*\.(?:svg|png|jpe?g|webp|gif)\b|\b\w+Sparkle|\bSparkle\w/i;
const STRING = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`/g;
const BAD_LABEL = /^(submit|ok)$/;

/** Blanks comments, keeping every offset, and notes the lines excused by a "design:" comment. */
export function uncomment(text, kind, excused) {
  const out = text.split("");
  const blank = (from, to) => {
    if (/^(\/\*|\/\/|<!--)[\s*]*design:\s*(?!\*\/|-->)\S/.test(text.slice(from, to))) excused.add(lineOf(text, from));
    for (let i = from; i < to; i++) if (out[i] !== "\n") out[i] = " ";
  };
  const scan = (from, to, lang) => {
    for (let i = from; i < to; i++) {
      const two = text.slice(i, i + 2);
      const before = text.slice(Math.max(from, i - 30), i).trimEnd();
      let end = -1;
      if (two === "/*") {
        end = text.indexOf("*/", i + 2);
        end = end < 0 ? to : end + 2;
        blank(i, end);
      } else if (lang === "js" && two === "//" && text[i - 1] !== ":") {
        end = text.indexOf("\n", i);
        end = end < 0 ? to : end;
        blank(i, end);
      } else if (`"'\``.includes(text[i]) && !(text[i] === "'" && /\w/.test(text[i - 1] ?? ""))) {
        const string = new RegExp(STRING.source, "y");
        string.lastIndex = i;
        if (string.test(text)) end = string.lastIndex;
      } else if (lang === "js" && text[i] === "/" && /(^|[(,=:[!&|?{;]|\breturn)$/.test(before)) {
        const regex = /^\/(?:\\.|\[(?:\\.|[^\]\n])*\]|[^/\\\n])+\//.exec(text.slice(i, to));
        if (regex) end = i + regex[0].length;
      }
      if (end > i) i = end - 1;
    }
  };
  if (kind === "css" || kind === "js") scan(0, text.length, kind);
  else {
    for (const m of text.matchAll(/<!--[\s\S]*?(-->|$)/g)) blank(m.index, m.index + m[0].length);
    for (const m of text.matchAll(/<(style|script)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
      const from = m.index + m[0].indexOf(">") + 1;
      scan(from, from + m[2].length, m[1].toLowerCase() === "style" ? "css" : "js");
    }
  }
  return out.join("");
}

export const lineOf = (text, at) => text.slice(0, at).split("\n").length;

/** Splits at the top level (outside brackets and strings) and keeps where each part starts. */
export function split(text, separator) {
  const parts = [];
  let depth = 0;
  let from = 0;
  const add = (to) => {
    const part = text.slice(from, to);
    if (part.trim()) parts.push({ text: part.trim(), at: from + part.search(/\S/), end: text[to] });
  };
  for (const m of text.matchAll(new RegExp(`${STRING.source}|[\\s\\S]`, "g"))) {
    if (m[0] === "(" || m[0] === "[") depth++;
    else if (m[0] === ")" || m[0] === "]") depth--;
    else if (depth <= 0 && separator.test(m[0])) {
      add(m.index);
      from = m.index + 1;
    }
  }
  add(text.length);
  return parts;
}

function allowed(part, category, rules) {
  const value = part.replace(/^[-+](?=.)/, "");
  if (rules.lists[category].has(value) || /^0(\.0+)?([a-z]+|%)?$/i.test(value)) return true;
  const call = /^(var|calc|min|max|clamp|env)?\(([\s\S]*)\)$/i.exec(value);
  if (!call) return /^\d*\.?\d+$/.test(value) || /^[*/+-]$/.test(value);
  const [, name = "", inside] = call;
  if (name.toLowerCase() === "env") return true;
  if (name.toLowerCase() === "var") {
    const [token, ...fallback] = split(inside, /,/);
    return rules.tokens.has(token?.text) && fallback.every((f) => allowed(f.text, category, rules));
  }
  return split(inside, /[\s,]/).every((p) => allowed(p.text, category, rules));
}

/** Judges one property and its value, however it was written. `report` takes the offset inside the value. */
function declaration(property, value, rules, report) {
  const clean = value.replace(/\s*!important/i, "");
  const say = (rule, at, why) => report(rule, at, `${why} (${property}: ${clean.trim().replace(/\s+/g, " ")})`);
  const bare = clean.replace(/url\([^)]*\)|"[^"]*"|'[^']*'|var\(\s*--[-\w]+/gi, (m) => " ".repeat(m.length));
  for (const [pattern, why, applies] of [
    [HEX, "literal color", true],
    [COLOR_FUNCTION, "literal color", true],
    [GRADIENT, "gradient", true],
    [/drop-shadow\(/i, "shadow", true],
    [NAMED_COLOR, "named color", COLORED.test(property)],
  ]) {
    const found = applies && pattern.exec(bare);
    if (found) say("color", found.index, why);
  }
  if (/^(-\w+-)?(box|text)-shadow$/.test(property)) {
    if (!/^\s*(none|inherit|initial|unset|transparent|var\(\s*--[-\w]+\s*\))?\s*$/.test(clean))
      say("color", 0, "shadow");
  }
  if (property === "text-transform" && /\buppercase\b/i.test(clean)) say("uppercase", 0, "no uppercase text");
  if (/^border-(left|inline-start)(-color)?$/.test(property)) {
    const plain =
      /^(none|0[a-z]*|transparent|solid|dashed|dotted|double|thin|medium|thick|[\d.]+[a-z]+|var\(\s*--(light-rule|heavy-rule|rule|rule-2)\s*\))$/;
    const parts = split(clean, /\s/).map((p) => p.text);
    const quiet = parts.some((p) => /^(none|0[a-z]*|transparent)$|^var\(/.test(p));
    if (parts.length && !(quiet && parts.every((p) => plain.test(p)))) say("left-border", 0, "no colored left border");
  }
  const rule = /^(margin|padding)(-|$)|^(grid-)?((row|column)-)?gap$/.test(property)
    ? "spacing"
    : /^border(-\w+)*-radius$/.test(property)
      ? "radius"
      : ["font-size", "font-family", "font"].includes(property) && property;
  if (!rule) return;
  const category = rule === "spacing" ? "space" : rule;
  // A number alone, as in fontSize="13", means px. Unitless numbers are fine only inside calc() and the like.
  const sized = rule !== "font" && /^\s*-?(?!0+\s*$)\d*\.?\d+\s*$/.test(clean) ? `${clean.trim()}px` : clean;
  for (const part of split(sized, rule.startsWith("font") ? /[\s,/]/ : /[\s/]/)) {
    const ok =
      rule === "font"
        ? /^(normal|italic|oblique|bold|bolder|lighter|small-caps)$/.test(part.text) ||
          allowed(part.text, "font-size", rules) ||
          allowed(part.text, "font-family", rules)
        : allowed(part.text, category, rules);
    if (!ok) say(rule === "font" ? "font-family" : rule, part.at, `${part.text} is not an allowed value`);
  }
}

export function css(text, base, rules, report) {
  for (const part of split(text, /[;{}]/)) {
    const found = part.end !== "{" && /^([-\w]+)(\s*:\s*)([\s\S]*)$/.exec(part.text);
    if (!found) continue;
    const [, name, colon, value] = found;
    const property = name.startsWith("--") ? name : name.toLowerCase();
    const at = base + part.at + name.length + colon.length;
    declaration(property, value, rules, (rule, offset, why) => report(rule, at + offset, why));
  }
}

/** The end of the expression starting at `from`: a comma, semicolon or closing bracket, or the end of its line. */
function expressionEnd(code, from) {
  let depth = 0;
  for (const m of code.slice(from).matchAll(new RegExp(`${STRING.source}|[\\s\\S]`, "g"))) {
    if ("([{".includes(m[0])) depth++;
    else if (")]}".includes(m[0])) {
      if (depth-- === 0) return from + m.index;
    } else if (depth === 0 && (m[0] === "," || m[0] === ";")) return from + m.index;
    else if (depth === 0 && m[0] === "\n") {
      const [done, next] = [code.slice(from, from + m.index).trim(), code.slice(from + m.index).trim()];
      if (done && !/[?:&|+=]$/.test(done) && !/^[?:&|+.]/.test(next)) return from + m.index;
    }
  }
  return code.length;
}

/** The literals an expression can evaluate to. Comparisons, arithmetic, indexes and call arguments are left out. */
function literals(expression) {
  // Strings are matched first, so that "var(--s1)" is not taken for a call.
  const calls = new RegExp(`${STRING.source}|(?:[\\w$]\\(|[\\w$\\])]\\[)(?:[^()[\\]]|\\([^()]*\\))*[)\\]]`, "g");
  const masked = expression.replace(calls, (m) => (/^["'`]/.test(m) ? m : m.replace(/[^\n]/g, "_")));
  const found = [];
  for (const m of masked.matchAll(new RegExp(`${STRING.source}|(?<![\\w$.])\\d*\\.?\\d+(?![\\w$.])`, "g"))) {
    const before = masked.slice(0, m.index).trimEnd();
    const after = masked.slice(m.index + m[0].length).trimStart();
    if (/([=!<>]=|[<>*/%])$/.test(before) || /^([=!<>]=|[<>*/%])/.test(after)) continue;
    const string = /^["'`]/.test(m[0]);
    const value = string ? m[0].slice(1, -1).replace(/\$\{[^}]*\}[a-z%]*/gi, "0") : m[0];
    found.push({ value, string, at: m.index + (string ? 1 : 0) });
  }
  return found;
}

export function script(code, rules, report) {
  const judge = (name, from, to) => {
    const property = name.startsWith("--") ? name : name.replace(/[A-Z]/g, "-$&").toLowerCase();
    for (const { value, string, at } of literals(code.slice(from, to))) {
      const written = string || value === "0" || property.startsWith("--") ? value : `${value}px`;
      declaration(property, written, rules, (rule, _, why) => report(rule, from + at, why));
    }
  };
  const names =
    "(?:margin|padding)\\w*|gap|rowGap|columnGap|border\\w*|font|fontSize|fontFamily|color|\\w+Color|bgcolor|background\\w*|outline\\w*|fill|stroke|filter|boxShadow|textShadow|WebkitBoxShadow|textTransform|textDecoration|font-size|font-family|stop-color|flood-color";
  // An object property, a JSX or SVG attribute (no space around "="), or an assignment to element.style.
  const written = new RegExp(
    `(?<![\\w$.-])(["']?)(${names})\\1\\s*:|(?<=\\s)(${names})=(?=["'{])|\\.style(?:\\.(\\w+)|\\[["']([-\\w]+)["']\\])\\s*\\+?=(?!=)`,
    "g",
  );
  for (const m of code.matchAll(written)) {
    let from = m.index + m[0].length;
    const braced = m[3] && code[from] === "{";
    if (braced) from++;
    const quoted = m[3] && !braced && new RegExp(STRING.source, "y");
    if (quoted) quoted.lastIndex = from;
    const to = quoted instanceof RegExp && quoted.test(code) ? quoted.lastIndex : expressionEnd(code, from);
    judge(m[2] ?? m[3] ?? m[4] ?? m[5], from, to);
  }
  for (const m of code.matchAll(/\.(?:setProperty|setAttribute)\(\s*["']([-\w]+)["']\s*,/g)) {
    const from = m.index + m[0].length;
    if (m[1] !== "style") judge(m[1], from, expressionEnd(code, from));
  }
  // Colors in any other string: a constant, a theme object, CSS written as text.
  for (const m of code.matchAll(STRING)) {
    const text = m[0].slice(1, -1);
    const before = code.slice(Math.max(0, m.index - 40), m.index);
    const link =
      /(\b(href|to|hash|url|action)\s*([:=]|[!=]==)\s*\{?|querySelector(All)?(<\w+>)?\(|closest\(|matches\()\s*$/i;
    if (
      COLOR_FUNCTION.test(text) ||
      GRADIENT.test(text) ||
      (new RegExp(`^${HEX.source}$`, "i").test(text) && !link.test(before))
    )
      report("color", m.index, `literal color (${m[0]})`);
    if (/(\bstyle=|cssText\s*\+?=|setAttribute\(\s*["']style["']\s*,)\s*\{?\s*$/.test(before))
      css(text, m.index + 1, rules, report);
  }
}

function markup(code, rules, report) {
  for (const m of code.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi))
    css(m[1], m.index + m[0].indexOf(">") + 1, rules, report);
  for (const m of code.matchAll(/(?<=\s)([-\w]+)\s*=\s*(["'])([\s\S]*?)\2/g)) {
    const [, name, , value] = m;
    const at = m.index + m[0].length - 1 - value.length;
    if (name === "style") css(value, at, rules, report);
    else if (/^(fill|stroke|color|bgcolor|stop-color|flood-color|lighting-color|font-size|font-family)$/.test(name))
      declaration(name, value, rules, (rule, offset, why) => report(rule, at + offset, why));
  }
}

/** The opening tags of one name, each with its attributes, and where its children begin and end. */
export function tags(code, name) {
  return [...code.matchAll(new RegExp(`<(${name})(?![\\w.-])`, "g"))].map((m) => {
    const attributes = {};
    /** Attributes written without a value, such as disabled. */
    const bare = [];
    const next = /\s*(?:\{[^{}]*\}|([-\w:]+)(?:\s*=\s*)?)?/y;
    let at = m.index + m[0].length;
    while (at < code.length) {
      next.lastIndex = at;
      const found = next.exec(code);
      if (!found?.[0].trim()) break;
      at = next.lastIndex;
      if (!found[1]) continue;
      if (!/=\s*$/.test(found[0])) {
        bare.push(found[1]);
        continue;
      }
      let end;
      if (code[at] === "{") end = expressionEnd(code, at + 1) + 1;
      else {
        const quoted = new RegExp(`${STRING.source}|[^\\s>]+`, "y");
        quoted.lastIndex = at;
        end = quoted.test(code) ? quoted.lastIndex : at;
      }
      attributes[found[1]] = { value: code.slice(at, end), at };
      at = end;
    }
    const open = code.indexOf(">", at);
    const close = code[open - 1] === "/" ? -1 : code.indexOf(`</${m[1]}>`, open);
    return { at: m.index, attributes, bare, from: open + 1, to: close };
  });
}

function labels(code, report) {
  const check = (text, at) => {
    const word = text.toLowerCase().replace(/&\w+;|[^\p{L}\p{N}]/gu, "");
    if (BAD_LABEL.test(word)) report("button-label", at, `"${text.trim()}" does not say what the button does`);
  };
  const strings = (expression, base, pattern = /()/) => {
    for (const found of literals(expression))
      if (found.string && pattern.test(expression.slice(0, found.at - 1))) check(found.value, base + found.at);
  };
  const attribute = (a) =>
    a && (a.value.startsWith("{") ? strings(a.value, a.at) : check(a.value.replace(/^["']|["']$/g, ""), a.at));

  for (const tag of tags(code, "button|Button")) {
    attribute(tag.attributes.label);
    attribute(tag.attributes["aria-label"]);
    if (tag.to < 0) continue;
    const children = code.slice(tag.from, tag.to);
    // Inside {…} only the strings count; outside, only the text between tags. Attributes of inner tags do not.
    const noTags = children.replace(
      /<\/?[A-Za-z][-\w.]*(?:\s+[-\w:]+(?:=(?:"[^"]*"|'[^']*'|\{[^{}]*\}))?)*\s*\/?>|<\/?>/g,
      (m) => m.replace(/[^\n]/g, " "),
    );
    const text = noTags.replace(/\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}/g, (m, offset) => {
      strings(m, tag.from + offset);
      return m.replace(/[^\n]/g, " ");
    });
    if (text.trim()) check(text.trim(), tag.from + text.search(/\S/));
  }
  for (const tag of tags(code, "input")) {
    const type = tag.attributes.type?.value.replace(/["'{}]/g, "");
    if (type !== "submit" && type !== "button") continue;
    attribute(tag.attributes.value);
    attribute(tag.attributes["aria-label"]);
    if (type === "submit" && !tag.attributes.value)
      report("button-label", tag.at, "a submit input without value says Submit");
  }
  for (const tag of tags(code, "Confirm")) {
    attribute(tag.attributes.name);
    attribute(tag.attributes.sure);
  }
  const lists = [...code.matchAll(/:\s*(?:readonly\s+)?MenuItem\[\]\s*=\s*(?=\[)/g)].map((m) => m.index + m[0].length);
  for (const tag of tags(code, "Menu")) {
    attribute(tag.attributes.name);
    const items = tag.attributes.items;
    if (!items) continue;
    const named = /^\{\s*([\w$]+)\s*\}$/.exec(items.value);
    const declared =
      named && new RegExp(`\\b(?:const|let)\\s+${named[1].replace(/\$/g, "\\$")}\\b[^=]*=\\s*(?=\\[)`).exec(code);
    if (declared) lists.push(declared.index + declared[0].length);
    else strings(items.value, items.at, /\bname\s*:[^,{}]*$/);
  }
  for (const from of lists) strings(code.slice(from, expressionEnd(code, from)), from, /\bname\s*:[^,{}]*$/);
}

// The names and lists come from the Petal this file is part of, wherever it lies.
const PETAL = join(fileURLToPath(import.meta.url), "../..");
const TOKENS = join(PETAL, "tokens.css");

export function readRules() {
  const tokens = new Set(
    [...uncomment(readFileSync(TOKENS, "utf8"), "css", new Set()).matchAll(/(--[-\w]+)\s*:/g)].map((m) => m[1]),
  );
  const section =
    readFileSync(join(PETAL, "DESIGN.md"), "utf8")
      .split(/^## Checked automatically\s*$/m)[1]
      ?.split(/^## /m)[0] ?? "";
  const lists = {};
  for (const category of ["space", "radius", "font-size", "font-family"]) {
    const line = new RegExp(`^- ${category}:(.*)$`, "m").exec(section);
    if (!line) throw new Error(`DESIGN.md has no "${category}" list under "Checked automatically"`);
    lists[category] = new Set([...line[1].matchAll(/`([^`]+)`/g)].map((m) => m[1]));
  }
  return { tokens, lists };
}

export const FOLDERS = ["src", "index.html", "public"];

/** The files to read, as paths from the product root. A folder or file that is not there holds none. */
function sources(root, folders) {
  const found = new Set();
  for (const folder of folders) {
    const path = relative(root, resolve(root, folder)).replaceAll("\\", "/") || ".";
    const stat = statSync(join(root, path), { throwIfNoEntry: false });
    if (stat?.isFile()) found.add(path);
    else if (stat)
      for (const file of globSync("**/*", { cwd: join(root, path), exclude: (name) => name === "node_modules" })) {
        const whole = join(path, file);
        if (statSync(join(root, whole)).isFile()) found.add(whole.replaceAll("\\", "/"));
      }
  }
  return (
    [...found]
      .filter((path) => !/(^|\/)(vendor\/petal|node_modules|dist)\//.test(path))
      // Where the colors are defined is the one place that writes them out.
      .filter((path) => resolve(root, path) !== TOKENS)
      .sort()
  );
}

/** Every finding in the folders of the product at `root`, as { file, line, rule, text }. */
export function check(root = process.cwd(), folders = FOLDERS) {
  const rules = readRules();
  const findings = new Map();
  for (const path of sources(root, folders)) {
    // One color written once is found both as a property and as a string; it is said once.
    const add = (line, rule, text) => {
      const key = `${path}:${line}:${rule}:${rule === "color" ? "" : text}`;
      if (!findings.has(key)) findings.set(key, { file: path, line, rule, text });
    };
    if (/\.test\./.test(path)) continue;
    if (/sparkle[^/]*\.\w+$/i.test(path)) add(1, "sparkle", "a sparkle asset");
    // TypeScript under public/ is served as it is and never runs, so it is not read.
    if (!/\.(css|html|svg|js)$/.test(path) && !(!/(^|\/)public\//.test(path) && /\.(ts|tsx|jsx)$/.test(path))) continue;
    const kind = /\.css$/.test(path) ? "css" : /\.(html|svg)$/.test(path) ? "markup" : "js";
    const excused = new Set();
    const source = readFileSync(join(root, path), "utf8").replaceAll("\r\n", "\n");
    const code = uncomment(source, kind, excused);
    const report = (rule, at, why) => {
      const line = lineOf(code, at);
      if (!excused.has(line)) add(line, rule, why);
    };
    if (kind === "css") css(code, 0, rules, report);
    else {
      if (kind === "js") script(code, rules, report);
      else markup(code, rules, report);
      labels(code, report);
    }
    let at = 0;
    for (const line of code.split("\n")) {
      if (SPARKLE.test(line) || SPARKLE_NAME.test(line)) report("sparkle", at, `no sparkle icons (${line.trim()})`);
      at += line.length + 1;
    }
  }
  return [...findings.values()].sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const asked = process.argv.slice(2);
  const missing = asked.filter((folder) => !existsSync(folder));
  if (missing.length) throw new Error(`There is no ${missing.join(", ")} here. Run from the product root.`);
  const findings = check(process.cwd(), asked.length ? asked : FOLDERS);
  for (const f of findings) console.log(`${f.file}:${f.line}: rule ${f.rule}: ${f.text}`);
  if (findings.length) process.exitCode = 1;
}
