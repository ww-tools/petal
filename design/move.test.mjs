import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { move } from "../petal/move.mjs";

const made = [];
afterEach(() => {
  for (const root of made.splice(0)) rmSync(root, { recursive: true, force: true });
});

function product(files) {
  const root = mkdtempSync(join(tmpdir(), "move-"));
  made.push(root);
  for (const [path, text] of Object.entries({ "vendor/petal/ui/index.ts": "", ...files })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
const read = (root, path) => readFileSync(join(root, path), "utf8");

const PACKAGE = '{\n  "devDependencies": {\n    "vitest": "5.1.2"\n  }\n}\n';

it("says what it could not change, and leaves that as it was", () => {
  const source = `import { useMatches } from "../vendor/petal/ui/scroller";
import All from "../vendor/petal/ui/Button";
import { Field } from "petal";
`;
  const root = product({
    "package.json": PACKAGE,
    "src/a.ts": source,
    "CLAUDE.md": "Parts are in vendor/petal.\n",
    "vendor/charts/index.ts": 'import { Button } from "../petal/ui";\n',
  });
  const { left } = move(root, "1.2.3");
  expect(read(root, "src/a.ts")).toBe(source);
  expect(read(root, "vendor/charts/index.ts")).toBe('import { Button } from "../petal/ui";\n');
  for (const place of ["src/a.ts:1:", "src/a.ts:2:", "CLAUDE.md:1:", "vendor/charts/index.ts:1:", "vitest settings"])
    expect(left.filter((line) => line.startsWith(place))).toHaveLength(1);
  // Another package has the name on npm's public registry.
  expect(left.join("\n")).toContain('another package called "petal"');
  expect(JSON.parse(read(root, "package.json")).dependencies).toEqual({ petal: "1.2.3" });
  expect(existsSync(join(root, "vendor/petal"))).toBe(false);
  expect(move(root, "1.2.3").changed).toEqual([]);
});

it("keeps the other libraries listed", () => {
  const root = product({ "package.json": PACKAGE, "mandalia.json": '{ "libraries": ["charts", "petal"] }\n' });
  move(root, "1.2.3");
  expect(read(root, "mandalia.json")).toBe('{ "libraries": ["charts"] }\n');
});

it("changes nothing when there is nothing to move or no such file", () => {
  const root = product({ "package.json": PACKAGE });
  expect(() => move(root, "petal-9.9.9.tgz")).toThrow("no packed file");
  rmSync(join(root, "vendor"), { recursive: true });
  expect(() => move(root, "1.2.3")).toThrow("nothing to move");
  expect(read(root, "package.json")).toBe(PACKAGE);
});
