import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import * as petal from "../petal";
import { about } from "../src/about";
import { entries, helpers } from "../src/catalogue";

const root = join(import.meta.dirname, "..");

test("every shared part is in the catalogue", () => {
  const index = readFileSync(join(root, "petal/ui/index.ts"), "utf8");
  // A new file of parts in petal/ui has to be exported, or nobody can use it.
  const files = readdirSync(join(root, "petal/ui")).filter((file) => /^[A-Z].*\.tsx$/.test(file));
  for (const file of files) expect(index, `${file} is not in petal/ui/index.ts`).toContain(`"./${file.slice(0, -4)}"`);

  const shown = entries.flatMap((entry) => entry.parts);
  expect(shown).toContain("Meter");
  expect(helpers).toEqual(expect.arrayContaining(["useMatches", "moved"]));
  expect([...shown, ...helpers].sort()).toEqual(Object.keys(petal).sort());

  // Each has an address of its own, which the design rules are held to.
  const pages: string[] = JSON.parse(readFileSync(join(root, "tests/design-pages.json"), "utf8"));
  for (const entry of entries) expect(pages).toContain(`/parts/${entry.slug}`);
  // Each says beside its states how it is written.
  expect(Object.keys(about).sort()).toEqual(entries.map((entry) => entry.slug).sort());

  const app = readFileSync(join(root, "src/App.tsx"), "utf8");
  for (const entry of entries) expect(app).toMatch(new RegExp(`^  "?${entry.slug}"?: \\w+,$`, "m"));
});
