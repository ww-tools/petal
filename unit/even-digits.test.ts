import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { check } from "../tools/even-digits.mjs";

const files = ["even-sans-400", "even-sans-700", "even-serif-400", "even-serif-700"].map((name) => `${name}.woff2`);

test("the shipped Even fonts agree with newly made ones", () => {
  expect(check()).toEqual([]);
});

test("the check names what is wrong with a font, and a missing one", () => {
  const folder = mkdtempSync(join(tmpdir(), "even-"));
  try {
    for (const file of files.slice(2)) copyFileSync(join("petal/fonts", file), join(folder, file));
    // Averia itself: more than digits, of several widths, with the author's address.
    const averia = "node_modules/@fontsource/averia-sans-libre/files/averia-sans-libre-latin-400-normal.woff2";
    copyFileSync(averia, join(folder, "even-sans-400.woff2"));
    const found = check(folder);
    expect(found).toContainEqual(expect.stringMatching(/^even-sans-400\.woff2: an email address/));
    expect(found).toContain("even-sans-400.woff2: the glyphs are not the ten digits and an empty first one");
    expect(found).toContain("even-sans-700.woff2: not there");
    expect(found.filter((line) => line.startsWith("even-serif"))).toEqual([]);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
