#!/usr/bin/env node
// Fails when a file breaks a rule of DESIGN.md that can be read from the source. Run from the product root:
//   petal-check [folder or file ...]   (without any: src, index.html, public)
// With a copy of Petal instead of the package: node vendor/petal/design/check.mjs. Petal itself (vendor/petal or
// node_modules) is left out, since Petal checks itself.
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

/** A value as a message quotes it: on one line and short. */
function short(value) {
  const line = value.trim().replace(/\s+/g, " ");
  return line.length > 80 ? `${line.slice(0, 80)}...` : line;
}

/** The last `length` characters before `to`, not counting blanks: a long comment leaves any number of them. */
const behind = (code, to, length) => code.slice(0, to).trimEnd().slice(-length);

/** Words after which a value starts, so that a "/" there opens a regex and a "<" an element. */
const BEFORE_VALUE =
  /^(return|case|default|typeof|instanceof|in|of|new|delete|void|throw|await|yield|else|do|extends)$/;
const BEFORE_BLOCK = /^(|=>|[;{})]|else|do|try|finally)$/;
const WORD = /[\w$#\u0080-\uffff]+/y;
const REGEX = /\/(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\[\n])+\/\w*/y;
const COMMENT = /\/\*[\s\S]*?(?:\*\/|$)|\/\/.*/y;

/**
 * Reads code as the language does: strings and templates (with their ${…}), regexes, comments, the text between JSX
 * tags, and pairs of brackets. What a quote or slash means depends on all before it, so it is never guessed from the
 * character beside it. `sure` is false when the code does not come out even, and then no style may be left out.
 */
function read(code) {
  const found = { strings: [], pairs: [], comments: [], texts: [], regexes: [] };
  let sure = true;
  const notElements = new Set();
  const match = (pattern, at) => {
    pattern.lastIndex = at;
    return pattern.exec(code)?.[0] ?? "";
  };

  /** Runs `part`, which returns an end or -1. After -1 nothing it noted is kept. */
  const attempt = (part) => {
    const lengths = Object.values(found).map((list) => list.length);
    const before = sure;
    const end = part();
    if (end < 0) {
      Object.values(found).forEach((list, i) => {
        list.length = lengths[i];
      });
      sure = before;
    }
    return end;
  };

  /** The end of the string or template at `from`, or -1 when it has none. */
  const string = (from) => {
    const quote = code[from];
    const holes = [];
    for (let i = from + 1; i < code.length; i++) {
      if (code[i] === "\\") i++;
      else if (code[i] === quote) {
        found.strings.push({ from, to: i + 1, holes });
        return i + 1;
      } else if (quote !== "`" && code[i] === "\n") return -1;
      else if (quote === "`" && code[i] === "$" && code[i + 1] === "{") {
        const end = walk(i + 2, true);
        if (end < 0) return -1;
        holes.push([i, end + 1]);
        i = end;
      }
    }
    return -1;
  };

  /** The end of the {…} at `from`, or -1. */
  const braces = (from) => {
    const end = walk(from + 1, true);
    if (end < 0) return -1;
    found.pairs.push({ open: from, close: end });
    return end + 1;
  };

  /** The end of the JSX element at `from`, or -1 when the "<" there starts none, as in <T>(a: T) => a. */
  const element = (from) => {
    const name = match(/[\w$.:-]*/y, from + 1);
    let i = from + 1 + name.length;
    // The types a component is given: <List<string> items={…}>.
    if (name && code[i] === "<") {
      for (let depth = 0; i < code.length; i++) {
        if (code[i] === "<") depth++;
        else if (code[i] === ">" && code[i - 1] !== "=" && --depth === 0) break;
      }
      i++;
    }
    for (;;) {
      i += match(/\s*/y, i).length;
      const comment = match(COMMENT, i);
      if (comment) {
        found.comments.push({ from: i, to: i + comment.length });
        i += comment.length;
      } else if (code.startsWith("/>", i)) return i + 2;
      else if (code[i] === ">") break;
      else if (code[i] === "{") i = braces(i);
      else if (code[i] === "<") i = element(i);
      else if (code[i] === '"' || code[i] === "'") {
        // No backslash escapes here, and the value may run over lines.
        const end = code.indexOf(code[i], i + 1);
        if (end < 0) return -1;
        found.strings.push({ from: i, to: end + 1, holes: [] });
        i = end + 1;
      } else {
        const attribute = match(/[\w$:-]+\s*=?/y, i);
        if (!attribute) return -1;
        i += attribute.length;
      }
      if (i < 0) return -1;
    }
    for (i++; i < code.length; ) {
      const text = match(/[^<{]*/y, i);
      if (text) found.texts.push({ from: i, to: i + text.length });
      i += text.length;
      const closing = match(/<\/\s*[\w$.:-]*\s*>/y, i);
      if (closing) return closing.replace(/[<>/\s]/g, "") === name ? i + closing.length : -1;
      i = code[i] === "{" ? braces(i) : code[i] === "<" ? element(i) : -1;
      if (i < 0) return -1;
    }
    return -1;
  };

  /** Walks code from `from`. In a `hole` it returns the offset of the } that closes it, or -1. */
  const walk = (from, hole) => {
    const open = [];
    // The last token, and whether a value ended with it: then "/" divides and "<" compares.
    let last = "";
    let ended = false;
    let i = from;
    const past = (end, token) => {
      i = end;
      last = token;
      ended = true;
    };
    while (i < code.length) {
      const c = code[i];
      if (/\s/.test(c)) {
        i++;
        continue;
      }
      const comment = c === "/" && match(COMMENT, i);
      if (comment) {
        found.comments.push({ from: i, to: i + comment.length });
        i += comment.length;
        continue;
      }
      const word = match(WORD, i);
      if (word) {
        const plain = last === "." || !BEFORE_VALUE.test(word);
        past(i + word.length, last === "." ? "name" : word);
        ended = plain;
      } else if (c === '"' || c === "'" || c === "`") {
        const start = i;
        const end = attempt(() => string(start));
        if (end < 0) sure = false;
        past(end < 0 ? i + 1 : end, "string");
      } else if (c === "/" && !ended && last !== "<" && match(REGEX, i)) {
        const end = i + match(REGEX, i).length;
        found.regexes.push({ from: i, to: end });
        past(end, "regex");
      } else if (c === "<" && !ended && /[\w$>]/.test(code[i + 1] ?? "") && !notElements.has(i)) {
        const start = i;
        const end = attempt(() => element(start));
        if (end < 0) notElements.add(i);
        else past(end, "element");
      } else if ("([{".includes(c)) {
        const block = c === "{" ? ended || BEFORE_BLOCK.test(last) : /^(if|while|for|with)$/.test(last);
        open.push({ at: i, c, block });
        i++;
        last = c;
        ended = false;
      } else if (")]}".includes(c)) {
        const pair = open.pop();
        if (!pair && hole) return c === "}" ? i : -1;
        if (!pair || "([{".indexOf(pair.c) !== ")]}".indexOf(c)) {
          if (hole) return -1;
          sure = false;
        }
        if (pair) found.pairs.push({ open: pair.at, close: i });
        past(i + 1, c);
        ended = !pair?.block;
      } else {
        const sign = match(/=>|\+\+|--|\.{3}/y, i) || c;
        // a++ and a! are still values.
        if (!(ended && (/^(\+\+|--)$/.test(sign) || (c === "!" && code[i + 1] !== "=")))) ended = false;
        i += sign.length;
        last = sign;
      }
    }
    if (hole) return -1;
    if (open.length) sure = false;
    return i;
  };
  walk(code.startsWith("#!") ? match(/.*/y, 0).length : 0, false);

  found.strings.sort((a, b) => a.from - b.from);
  return { ...found, sure };
}

let lastRead = { code: "", parts: read("") };
/** `read` for a whole file, which is asked for many times in a row. */
function readFile(code) {
  if (lastRead.code !== code) {
    const parts = read(code);
    const inside = new Uint8Array(code.length);
    // Outer parts come first, so a string inside ${…} marks its own text again after its hole is cleared.
    const text = parts.strings.map((s) => ({ from: s.from + 1, to: s.to - 1, holes: s.holes }));
    for (const { from, to, holes = [] } of [...text, ...parts.texts].sort((a, b) => a.from - b.from)) {
      inside.fill(1, from, to);
      for (const [a, b] of holes) inside.fill(0, a, b);
    }
    const closed = [...parts.strings, ...parts.texts, ...parts.regexes, ...parts.comments];
    lastRead = { code, parts: { ...parts, inside, ends: new Map(closed.map((p) => [p.from, p.to])) } };
  }
  return lastRead.parts;
}

/** A template's text with each ${…} and its unit replaced by 0, every other offset kept. */
function filled(code, { from, to, holes }) {
  let text = code.slice(from + 1, to - 1);
  for (const [a, b] of holes) {
    const end = b + /^[a-z%]*/i.exec(code.slice(b))[0].length;
    text = text.slice(0, a - from - 1) + "0".padEnd(end - a) + text.slice(end - from - 1);
  }
  return text;
}

/** Blanks comments, keeping every offset, and notes the lines excused by a "design:" comment. */
export function uncomment(text, kind, excused) {
  const out = text.split("");
  const blank = (from, to) => {
    if (/^(\/\*|\/\/|<!--)[\s*]*design:\s*(?!\*\/|-->)\S/.test(text.slice(from, to))) excused.add(lineOf(text, from));
    for (let i = from; i < to; i++) if (out[i] !== "\n") out[i] = " ";
  };
  const scan = (from, to, lang) => {
    const part = text.slice(from, to);
    if (lang === "js") for (const c of read(part).comments) blank(from + c.from, from + c.to);
    else
      for (const m of part.matchAll(new RegExp(`${STRING.source}|/\\*[\\s\\S]*?(?:\\*/|$)`, "g")))
        if (m[0].startsWith("/*")) blank(from + m.index, from + m.index + m[0].length);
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
  const say = (rule, at, why) => report(rule, at, `${why} (${property}: ${short(clean)})`);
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
    if (!ok) say(rule === "font" ? "font-family" : rule, part.at, `${short(part.text)} is not an allowed value`);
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
  const { ends } = readFile(code);
  let depth = 0;
  for (let i = from; i < code.length; i++) {
    const c = code[i];
    if (ends.has(i)) i = ends.get(i) - 1;
    else if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) {
      if (depth-- === 0) return i;
    } else if (depth === 0 && (c === "," || c === ";")) return i;
    else if (depth === 0 && c === "\n") {
      const [done, next] = [code.slice(from, i).trim(), code.slice(i).trim()];
      if (done && !/[?:&|+=]$/.test(done) && !/^[?:&|+.]/.test(next)) return i;
    }
  }
  return code.length;
}

/** The literals an expression can evaluate to. Comparisons, arithmetic, indexes and call arguments are left out. */
function literals(expression) {
  const { strings } = read(expression);
  const outer = strings.filter((s) => !strings.some((o) => o.from < s.from && s.to <= o.to));
  // What strings hold is hidden first, so that "var(--s1)" is not taken for a call.
  let masked = expression;
  for (const { from, to } of outer)
    masked = masked.slice(0, from + 1) + "_".repeat(to - from - 2) + masked.slice(to - 1);
  const calls = /(?:[\w$]\(|[\w$\])]\[)(?:[^()[\]]|\([^()]*\))*[)\]]/g;
  masked = masked.replace(calls, (m) => m.replace(/[^\n]/g, "~"));
  const numbers = [...masked.matchAll(/(?<![\w$.])\d*\.?\d+(?![\w$.])/g)].map((m) => ({
    from: m.index,
    to: m.index + m[0].length,
  }));
  const found = [];
  for (const literal of [...outer, ...numbers].sort((a, b) => a.from - b.from)) {
    const { from, to, holes } = literal;
    const before = masked.slice(0, from).trimEnd();
    const after = masked.slice(to).trimStart();
    if (masked[from] === "~" || /([=!<>]=|[<>*/%])$/.test(before) || /^([=!<>]=|[<>*/%])/.test(after)) continue;
    if (!holes) {
      found.push({ value: expression.slice(from, to), string: false, at: from });
      continue;
    }
    const source = expression.slice(from + 1, to - 1);
    let value = source;
    for (const [a, b] of [...holes].reverse()) {
      const end = b + /^[a-z%]*/i.exec(expression.slice(b))[0].length;
      value = `${value.slice(0, a - from - 1)}0${value.slice(end - from - 1)}`;
      // A string chosen inside ${…} is part of the value; a number there may be in any unit.
      for (const chosen of literals(expression.slice(a + 2, b - 1)))
        if (chosen.string) found.push({ ...chosen, at: a + 2 + chosen.at });
    }
    found.push({ value, source, string: true, at: from + 1 });
  }
  return found;
}

/** A size followed by a family, as the CSS font shorthand is written. */
const CSS_FONT =
  /(^|\s)(\d*\.?\d+(px|pt|pc|r?em|ex|ch|%|v[hw]|vmin|vmax|mm|cm|in)|0|(var|calc|clamp|min|max)\((?:[^()]|\([^()]*\))*\)|(x{1,3}-)?(small|large)|medium|smaller|larger)(\s*\/\s*[^\s,]+)?\s+["'a-z-]|^var\(--[-\w]+\)\s+var\(/i;

/** Whether what these brackets hold is given to the page as a style. */
function styles(code, { open, close }) {
  const before = behind(code, open, 200);
  return (
    /\bstyle=\s*$/.test(before) ||
    /\bCSSProperties\b[\w\s<>[\],|&.]*(=[^;{}]*)?[\s(]*$/.test(before) ||
    /\bCSSProperties\s*>\s*\([^;{}]*$/.test(before) ||
    /\bObject\.assign\(\s*[\w$.?!]*\.style\s*,[^;()]*$/.test(before) ||
    /^[\s)]*(as|satisfies)\s+[\w.<>, ]*CSSProperties\b/.test(
      code
        .slice(close + 1)
        .trimStart()
        .slice(0, 100),
    )
  );
}

/** A style given as an attribute of a tag, in markup written as text. */
const MARKUP_STYLE =
  /(?<=<[a-z][^<>]*\s)(fill|stroke|color|bgcolor|stop-color|flood-color|font-size|font-family)=\\?(["'])([^"'\\]*)\\?\2/gi;

export function script(code, rules, report) {
  const { strings, pairs, inside, ends, sure } = readFile(code);
  const around = (at) => pairs.filter((p) => p.open < at && at < p.close).sort((a, b) => b.open - a.open);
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
    // A name inside a string or between tags is text, not a property.
    if (sure && inside[m.index]) continue;
    // An object property follows "{" or ",", and directly inside "(" it is a parameter with its type.
    const enclosing = m[2] ? around(m.index) : [];
    if (sure && m[2] && (!/[{,]/.test(behind(code, m.index, 1)) || code[enclosing[0]?.open] === "(")) continue;
    let from = m.index + m[0].length;
    const braced = m[3] && code[from] === "{";
    if (braced) from++;
    const to = (m[3] && !braced && ends.get(from)) || expressionEnd(code, from);
    // "font" also names things that are no style, such as the font of a PDF library.
    if (
      sure &&
      m[2] === "font" &&
      !enclosing.some((pair) => styles(code, pair)) &&
      !literals(code.slice(from, to)).some((l) => l.string && CSS_FONT.test(l.source.replace(/\$\{[^}]*\}/g, "0")))
    )
      continue;
    judge(m[2] ?? m[3] ?? m[4] ?? m[5], from, to);
  }
  for (const m of code.matchAll(/\.(?:setProperty|setAttribute)\(\s*["']([-\w]+)["']\s*,/g)) {
    const from = m.index + m[0].length;
    if (!(sure && inside[m.index]) && m[1] !== "style") judge(m[1], from, expressionEnd(code, from));
  }
  // Colors in any string: a constant, a theme object, CSS written as text.
  for (const { from, to, holes } of strings) {
    const text = code.slice(from + 1, to - 1);
    const before = code.slice(Math.max(0, from - 40), from);
    const link =
      /(\b(href|to|hash|url|action)\s*([:=]|[!=]==)\s*\{?|querySelector(All)?(<\w+>)?\(|closest\(|matches\()\s*$/i;
    if (
      COLOR_FUNCTION.test(text) ||
      GRADIENT.test(text) ||
      (new RegExp(`^${HEX.source}$`, "i").test(text) && !link.test(before))
    )
      report("color", from, `literal color (${short(code.slice(from, to))})`);
    // Markup written as text carries its styles with it.
    const written = filled(code, { from, to, holes });
    for (const m of written.matchAll(/\bstyle=\\?(["'])([\s\S]*?)\\?\1|<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
      const sheet = m[2] ?? m[3];
      css(sheet, from + 1 + m.index + m[0].indexOf(sheet), rules, report);
    }
    for (const m of written.matchAll(MARKUP_STYLE))
      declaration(m[1], m[3], rules, (rule, _, why) => report(rule, from + 1 + m.index, why));
  }
  // CSS written as text, where it is known to be CSS.
  const known = /(\bstyle=|cssText\s*\+?=(?!=)|setAttribute\(\s*["']style["']\s*,|<style\b[^<>]*>(?=\s*\{))\s*/g;
  for (const m of code.matchAll(known)) {
    if (inside[m.index]) continue;
    let start = m.index + m[0].length;
    const braced = /^(style=|<style)/.test(m[1]) && code[start] === "{";
    if (braced) start++;
    // An object is read by its property names.
    if (code.slice(start).trimStart().startsWith("{")) continue;
    const end = (!braced && m[1] === "style=" && ends.get(start)) || expressionEnd(code, start);
    for (const string of strings)
      if (string.from >= start && string.to <= end) css(filled(code, string), string.from + 1, rules, report);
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
    if (BAD_LABEL.test(word)) report("button-label", at, `"${short(text)}" does not say what the button does`);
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
    // A picture shown as an icon or in an <img> cannot see the page's color variables.
    const picture = path.endsWith(".svg");
    const report = (rule, at, why) => {
      if (picture && rule === "color" && /^(literal|named) color/.test(why)) return;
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
      if (SPARKLE.test(line) || SPARKLE_NAME.test(line)) report("sparkle", at, `no sparkle icons (${short(line)})`);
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
