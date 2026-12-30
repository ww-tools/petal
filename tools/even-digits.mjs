// Makes the Even fonts in petal/fonts: a typeface's digits, all as wide as its widest one, so that numbers stay put
// while they change. Nothing else is in them, and the outlines are not touched.
//   npm run fonts              (node tools/even-digits.mjs)    writes <file>-<weight>.woff2 into petal/fonts
//   npm run fonts -- --check   (... --check)                   writes nothing, and exits 1 with a list of what is wrong
//
// Another typeface:
//   1. npm install --save-exact -D @fontsource/<typeface>   (a version that has .woff files: 5 has, 6 has not)
//   2. add a line to FONTS below; a name the typeface reserves (see its LICENSE) must not be in `family`
//   3. npm run fonts, then npm run fonts -- --check
//   4. by hand: an @font-face for each weight in petal/fonts/even.css, its notice in petal/fonts/LICENSE-even, and
//      `family` where it is to be used (--figures-sans and --figures-serif in petal/tokens.css)
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";
import { createFont, woff2 } from "fonteditor-core";

/** What is made: `file` begins the names of the written files, `from` is the package the digits are taken from. */
const FONTS = [
  { family: "Even Sans", file: "even-sans", from: "@fontsource/averia-sans-libre", weights: [400, 700] },
  { family: "Even Serif", file: "even-serif", from: "@fontsource/averia-serif-libre", weights: [400, 700] },
];

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const shipped = join(repo, "petal/fonts");
const DIGITS = [..."0123456789"].map((digit) => digit.charCodeAt(0));
const EMAIL = /[^\s@()<>]+@[^\s@()<>]+\.[a-z]{2,}/i;

// Its loader adds handlers that answer any later error by printing the whole of its compiled code.
const handlers = ["uncaughtException", "unhandledRejection"].map((event) => [event, process.listeners(event)]);
await woff2.init();
for (const [event, before] of handlers)
  for (const added of process.listeners(event)) if (!before.includes(added)) process.removeListener(event, added);

const read = (bytes, type) => createFont(bytes, { type, inflate: (data) => [...inflateSync(Buffer.from(data))] });

/** One entry of FONTS in one weight. */
const each = () => FONTS.flatMap((font) => font.weights.map((weight) => ({ ...font, weight })));

function source({ from, weight }) {
  const name = `${from.split("/")[1]}-latin-${weight}-normal.woff`;
  return read(readFileSync(join(repo, "node_modules", from, "files", name)), "woff");
}

const digit = (font, code) => font.glyf.find((glyph) => glyph.unicode?.includes(code));

/** The bytes of one Even font. */
function make(wanted) {
  const out = source(wanted);
  const font = out.get();
  const digits = DIGITS.map((code) => digit(font, code));
  const cell = Math.max(...digits.map((glyph) => glyph.advanceWidth));
  const moved = digits.map((glyph, at) => {
    const by = Math.round((cell - glyph.advanceWidth) / 2);
    return {
      ...glyph,
      unicode: [DIGITS[at]],
      advanceWidth: cell,
      leftSideBearing: glyph.leftSideBearing + by,
      xMin: glyph.xMin + by,
      xMax: glyph.xMax + by,
      contours: glyph.contours.map((contour) => contour.map((point) => ({ ...point, x: point.x + by }))),
    };
  });
  // A font must have a first glyph for what it lacks. An empty one: the next font in the list is used anyway.
  const missing = { contours: [], advanceWidth: cell, leftSideBearing: 0, xMin: 0, yMin: 0, xMax: 0, yMax: 0 };
  const style = font.name.fontSubFamily;
  out.set({
    ...font,
    glyf: [{ ...missing, name: ".notdef" }, ...moved],
    // Only these: what else the source says of itself is about the whole typeface.
    name: {
      // The notice has to stay (SIL Open Font License); the author's address does not have to be in it.
      copyright: font.name.copyright.split(/ [\w-]+\.ttf: /)[0].replace(/ \([^()]*@[^()]*\)/g, ""),
      fontFamily: wanted.family,
      fontSubFamily: style,
      uniqueSubFamily: `${wanted.family} ${style}`,
      fullName: `${wanted.family} ${style}`,
      postScriptName: `${wanted.family.replaceAll(" ", "")}-${style}`,
      licence: "SIL Open Font License, Version 1.1",
      urlOfLicence: "http://scripts.sil.org/OFL",
    },
  });
  return out.write({ type: "woff2", toBuffer: true });
}

/** Every text in a font's name table, once, also of the entries that fonteditor passes over. */
function names(ttf) {
  const tables = ttf.readUInt16BE(4);
  for (let at = 12; at < 12 + tables * 16; at += 16) {
    if (ttf.toString("latin1", at, at + 4) !== "name") continue;
    const table = ttf.subarray(ttf.readUInt32BE(at + 8));
    const entries = Array.from({ length: table.readUInt16BE(2) }, (_, entry) => {
      const record = 6 + entry * 12;
      const start = table.readUInt16BE(4) + table.readUInt16BE(record + 10);
      const bytes = Buffer.from(table.subarray(start, start + table.readUInt16BE(record + 8)));
      // Platform 1 (Macintosh) writes one byte for a character, the others two.
      return table.readUInt16BE(record) === 1 ? bytes.toString("latin1") : bytes.swap16().toString("utf16le");
    });
    // A writer may give each text once for Windows and once more for the Macintosh.
    return [...new Set(entries)];
  }
  return [];
}

/** What is wrong with one Even font, given its bytes and the typeface it is taken from. */
function wrong(bytes, original) {
  const ttf = Buffer.from(woff2.decode(bytes));
  const font = read(ttf, "ttf").get();
  const found = names(ttf)
    .filter((name) => EMAIL.test(name))
    .map((name) => `an email address in the name table: ${name}`);
  const mapped = Object.keys(font.cmap).map(Number);
  const [first] = font.glyf;
  const digits = DIGITS.map((code) => digit(font, code));
  if (
    font.glyf.length !== 11 ||
    mapped.join() !== DIGITS.join() ||
    first.contours?.length ||
    digits.includes(undefined)
  )
    return [...found, "the glyphs are not the ten digits and an empty first one"];
  const widths = [...new Set(digits.map((glyph) => glyph.advanceWidth))];
  if (widths.length > 1) return [...found, `the digits have different widths: ${widths.join(", ")}`];
  const originals = DIGITS.map((code) => digit(original, code));
  const widest = Math.max(...originals.map((glyph) => glyph.advanceWidth));
  if (widths[0] !== widest) found.push(`the digits are ${widths[0]} wide, the widest of the source is ${widest}`);
  digits.forEach((glyph, at) => {
    const from = originals[at];
    const by = glyph.xMin - from.xMin;
    // As much room added on the left as on the right, to the unit.
    if (Math.abs(widths[0] - from.advanceWidth - 2 * by) > 1) found.push(`${at} is not centered`);
    const points = (contours, moved) =>
      JSON.stringify(contours.map((c) => c.map((p) => [p.x + moved, p.y, !!p.onCurve])));
    if (points(glyph.contours, 0) !== points(from.contours, by))
      found.push(`${at} has another outline than the source's`);
  });
  return found;
}

/** What a person or a browser is told of a font besides its shapes. */
function told(bytes) {
  const ttf = Buffer.from(woff2.decode(bytes));
  const { head, hhea } = read(ttf, "ttf").get();
  return JSON.stringify([names(ttf), head.unitsPerEm, hhea.ascent, hhea.descent, hhea.lineGap]);
}

/** A list of what is wrong with the fonts in `folder`, or with those that would be made now. Empty when all is well. */
export function check(folder = shipped) {
  return each().flatMap((wanted) => {
    const file = `${wanted.file}-${wanted.weight}.woff2`;
    const original = source(wanted).get();
    const made = make(wanted);
    const found = wrong(made, original).map((what) => `${file}, newly made: ${what}`);
    let kept;
    try {
      kept = readFileSync(join(folder, file));
    } catch {
      return [...found, `${file}: not there`];
    }
    found.push(...wrong(kept, original).map((what) => `${file}: ${what}`));
    if (told(kept) !== told(made)) found.push(`${file}: its names or heights differ from the newly made one's`);
    return found;
  });
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  try {
    if (args.length === 0)
      for (const wanted of each()) {
        const file = `${wanted.file}-${wanted.weight}.woff2`;
        writeFileSync(join(shipped, file), make(wanted));
        console.log(`petal/fonts/${file}`);
      }
    else if (args.join() === "--check") {
      const found = check();
      for (const line of found) console.error(line);
      console.log(found.length ? `${found.length} wrong` : `${each().length} fonts as they should be`);
      process.exitCode = found.length ? 1 : 0;
    } else throw new Error("usage: node tools/even-digits.mjs [--check]");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
