// Fingerprints: what is left of code, style and text once names, spaces and comments are evened out. Only numbers
// are kept, so that a copy can be known without keeping what it was copied from.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { uncomment } from "./check.mjs";

const KEYWORDS = new Set(
  `as async await break case catch class const continue default delete do else export extends false finally for from
function if import in instanceof let new null of return static switch this throw true try typeof undefined var void
while yield`.split(/\s+/),
);
const TOKEN =
  /"(?:\\.|[^"\\\n])*"|(?<!\w)'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`|\d[\w.]*|[A-Za-z_$][\w$]*|=>|\?\.|\?\?|&&|\|\||[!=]==?|[^\s]/g;
/** Below this a piece of code is too small to tell a copy from a coincidence. */
const TOKENS = 60;
const DISTINCT = 40;
const RUN = 6;
const ALIKE = 0.65;

const hash = (text) => Number.parseInt(createHash("sha1").update(text).digest("hex").slice(0, 8), 16);

/** Each function, component and constant at the top of a file. `code` has its comments blanked. */
export function codePrints(code) {
  const starts = [];
  const top =
    /^(?:export\s+(?:default\s+)?)?(?:(?:async\s+)?function\*?|class|const|let|var|interface|type|enum)\s+([\w$]+)|^(?:import|export)\b/gm;
  for (const m of code.matchAll(top))
    starts.push({ at: m.index, name: /interface|type |enum/.test(m[0]) ? null : m[1] });
  const units = [];
  starts.forEach(({ at, name }, i) => {
    if (!name) return;
    const tokens = code.slice(at, starts[i + 1]?.at).match(TOKEN) ?? [];
    while (tokens[0] === "export" || tokens[0] === "default") tokens.shift();
    if (tokens.length < TOKENS) return;
    const even = tokens.map((token, n) => {
      if (/^["'`]/.test(token)) return "S";
      if (/^\d/.test(token)) return "N";
      // Names of members and of page elements stay: a renamed copy still calls showModal and writes <button>.
      const kept = tokens[n - 1] === "." || tokens[n - 1] === "?." || tokens[n - 1] === "<" || tokens[n - 1] === "/";
      return /^[A-Za-z_$]/.test(token) && !KEYWORDS.has(token) && !kept ? "I" : token;
    });
    const runs = new Set();
    for (let n = 0; n + RUN <= even.length; n++) runs.add(hash(even.slice(n, n + RUN).join(" ")));
    // Long lists of the same shape say nothing about where they came from.
    if (runs.size >= DISTINCT) units.push({ kind: "code", name, at, prints: [...runs] });
  });
  return units;
}

const LAYOUT =
  /^(display|flex|grid|gap|row-gap|column-gap|margin|padding|width|height|min-|max-|align|justify|place|order|position|top|left|right|bottom|inset|overflow|z-index|box-sizing)/;

/** Each style rule that has a look of its own. Rules that only arrange are never taken for copies. */
export function blockPrints(text) {
  const units = [];
  for (const m of text.matchAll(/([^{}@;][^{}@;]*)\{([^{}]*)\}/g)) {
    const declarations = m[2]
      .split(";")
      .map((d) =>
        d
          .replace(/\s+/g, " ")
          .replace(/\s*:\s*/, ":")
          .trim()
          .toLowerCase(),
      )
      .filter((d) => d.includes(":"))
      .map((d) => d.replace(/var\(\s*--[-\w]+/g, "var(--v").replace(/^--[-\w]+/, "--v"));
    const look = declarations.filter((d) => !LAYOUT.test(d));
    if (declarations.length < 5 || look.length < 2) continue;
    const name = m[1].trim().replace(/\s+/g, " ");
    units.push({ kind: "css", name, at: m.index + m[1].search(/\S/), prints: [...new Set(declarations.map(hash))] });
  }
  return units;
}

/** A note, line by line. */
export function textPrint(text) {
  const lines = text
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 12);
  return { kind: "text", prints: [...new Set(lines.map(hash))] };
}

/** Whether two prints are one thing, renamed or lightly changed. */
export function printsAlike(a, b) {
  if (a.prints.length < 4 || b.prints.length < 4) return false;
  const other = new Set(b.prints);
  const shared = a.prints.filter((p) => other.has(p)).length;
  return shared / (a.prints.length + other.size - shared) >= (a.kind === "css" ? 0.75 : ALIKE);
}

/** A whole file: its bytes for a font, else its words without comments and spacing. */
export function fileHash(file, path) {
  let content = readFileSync(file);
  if (!/\.(woff2?|png|jpe?g|webp)$/.test(path)) {
    const kind = /\.css$/.test(path) ? "css" : /\.(tsx?|mjs|jsx?)$/.test(path) ? "js" : null;
    let text = content.toString("utf8").replaceAll("\r\n", "\n");
    if (kind) text = uncomment(text, kind, new Set());
    text = text.replace(/\s+/g, "");
    // So little could be anybody's.
    if (text.length < 120) return null;
    content = text;
  }
  return createHash("sha256").update(content).digest("hex").slice(0, 16);
}
