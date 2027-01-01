import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { drift } from "../petal/design/drift.mjs";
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
  const source = `import { scrollerOf } from "../vendor/petal/ui/scroller";
import All from "../vendor/petal/ui/Button";
import { Field } from "petal";
`;
  const root = product({
    "package.json": PACKAGE,
    "petal-1.2.3.tgz": "",
    "src/a.ts": source,
    "CLAUDE.md": "Parts are in vendor/petal.\n",
    "vendor/charts/index.ts": 'import { Button } from "../petal/ui";\n',
  });
  const { left } = move(root, "1.2.3");
  expect(read(root, "src/a.ts")).toBe(source);
  expect(read(root, "vendor/charts/index.ts")).toBe('import { Button } from "../petal/ui";\n');
  for (const place of ["src/a.ts:1:", "src/a.ts:2:", "CLAUDE.md:1:", "vendor/charts/index.ts:1:", "vitest settings"])
    expect(left.filter((line) => line.startsWith(place))).toHaveLength(1);
  expect(JSON.parse(read(root, "package.json")).dependencies).toEqual({ petal: "file:petal-1.2.3.tgz" });
  expect(existsSync(join(root, "vendor/petal"))).toBe(false);
  expect(move(root, "1.2.3").changed).toEqual([]);
});

it("petal-move takes useMatches from the package", () => {
  const source = 'import { useMatches } from "../vendor/petal/ui/scroller";\n';
  const root = product({ "package.json": PACKAGE, "petal-1.2.3.tgz": "", "src/a.ts": source });
  move(root, "1.2.3");
  expect(read(root, "src/a.ts")).toBe('import { useMatches } from "petal";\n');
});

it("keeps the other libraries listed", () => {
  const mandalia = '{ "libraries": ["charts", "petal"] }\n';
  const root = product({ "package.json": PACKAGE, "mandalia.json": mandalia, "petal-1.2.3.tgz": "" });
  move(root, "1.2.3");
  expect(read(root, "mandalia.json")).toBe('{ "libraries": ["charts"] }\n');
});

it("changes nothing when there is nothing to move or no such file", () => {
  const root = product({ "package.json": PACKAGE });
  expect(() => move(root, "petal-9.9.9.tgz")).toThrow("no packed file");
  rmSync(join(root, "vendor"), { recursive: true });
  expect(() => move(root, "file:petal-1.2.3.tgz")).toThrow("nothing to move");
  expect(read(root, "package.json")).toBe(PACKAGE);
});

it("petal-move never names a bare version and updates to a newer packed file", () => {
  const manifest = '{\n  "dependencies": {\n    "petal": "file:petal-0.9.0.tgz"\n  }\n}\n';
  const root = product({ "package.json": manifest, "petal-0.9.0.tgz": "" });
  rmSync(join(root, "vendor"), { recursive: true });
  const has = (name) => existsSync(join(root, name));
  const petal = () => JSON.parse(read(root, "package.json")).dependencies.petal;

  expect(() => move(root, "0.10.0")).toThrow(/no petal-0\.10\.0\.tgz here.*beside package\.json/);
  expect(read(root, "package.json")).toBe(manifest);
  expect(has("petal-0.9.0.tgz")).toBe(true);

  // Names that are not exactly a packed Petal stay.
  const kept = ["petal-charts-1.0.0.tgz", "petal-old.tgz", "petal-0.1.0.tgz.bak"];
  for (const name of [...kept, "petal-0.10.0.tgz", "petal-0.10.0-rc.1.tgz"]) writeFileSync(join(root, name), "");
  const { changed, left } = move(root, "petal-0.10.0.tgz");
  expect(petal()).toBe("file:petal-0.10.0.tgz");
  expect(changed).toEqual(["package.json", "petal-0.10.0-rc.1.tgz (removed)", "petal-0.9.0.tgz (removed)"]);
  expect(left.join("\n")).toContain("run npm install");
  for (const name of [...kept, "petal-0.10.0.tgz"]) expect(has(name), name).toBe(true);
  expect(move(root, "petal-0.10.0.tgz").changed).toEqual([]);
  expect(move(root, "0.10.0").changed).toEqual([]);

  // A file that is not there takes nothing with it, and going back keeps the newer one.
  move(root, "file:petal-2.0.0.tgz");
  expect(has("petal-0.10.0.tgz")).toBe(true);
  writeFileSync(join(root, "petal-0.9.0.tgz"), "");
  const back = move(root, "0.9.0");
  expect(petal()).toBe("file:petal-0.9.0.tgz");
  expect(has("petal-0.10.0.tgz")).toBe(true);
  expect(back.left.join("\n")).toContain("petal-0.10.0.tgz: newer");
});

it("petal-move writes the address of a release, which passes petal-drift, and keeps the packed files", () => {
  const manifest = '{\n  "dependencies": {\n    "petal": "file:petal-0.9.0.tgz"\n  }\n}\n';
  const root = product({ "package.json": manifest, "petal-0.9.0.tgz": "" });
  const release = "https://github.com/owner/petal/releases";
  for (const wrong of [`${release}/tag/v1.0.0`, "https://example.com/petal-1.0.0.tgz", "https://"])
    expect(() => move(root, wrong), wrong).toThrow("GitHub release");
  expect(read(root, "package.json")).toBe(manifest);

  const address = `${release}/download/v1.0.0/petal-1.0.0.tgz`;
  const { changed, left } = move(root, address);
  expect(JSON.parse(read(root, "package.json")).dependencies.petal).toBe(address);
  expect(changed).toEqual(["package.json", "vendor/petal/ (removed)"]);
  expect(existsSync(join(root, "petal-0.9.0.tgz"))).toBe(true);
  expect(left.filter((line) => line.startsWith("petal-0.9.0.tgz: no longer named"))).toHaveLength(1);
  expect(move(root, address).changed).toEqual([]);
  expect(drift(root).findings.filter((f) => f.rule === 9)).toEqual([]);
});

it("petal-move changes a command quoted in a test as it does in package.json", () => {
  const [check, drifted] = ["node vendor/petal/design/check.mjs", "node ./vendor/petal/design/drift.mjs"];
  const settings = JSON.stringify({ scripts: { check: `${check} src && ${drifted}` } });
  const run = [
    `execSync("${check}");`,
    `exec("${drifted}", done);`,
    `spawn("${check} src", { shell: true });`,
    `spawnSync("node", ["vendor/petal/design/drift.mjs"]);`,
  ];
  const root = product({
    "package.json": settings,
    "mandalia.json": JSON.stringify({ checks: [{ run: drifted }] }),
    "petal-1.2.3.tgz": "",
    "tests/check.spec.ts": `expect(a).toContain('${check} src && ${drifted}');\nexpect(b).toBe(\`${check}\`);\n`,
    "tests/run.spec.mjs": run.join("\n"),
  });
  move(root, "1.2.3");
  expect(JSON.parse(read(root, "package.json")).scripts.check).toBe("petal-check src && petal-drift");
  expect(JSON.parse(read(root, "mandalia.json")).checks[0].run).toBe("petal-drift");
  expect(read(root, "tests/check.spec.ts")).toBe(
    "expect(a).toContain('petal-check src && petal-drift');\nexpect(b).toBe(`petal-check`);\n",
  );
  expect(read(root, "tests/run.spec.mjs")).toBe(run.join("\n").replaceAll("vendor/petal", "node_modules/petal"));
  expect(move(root, "1.2.3").changed).toEqual([]);
});

const folderNamed = `for (const folder of ["src", "vendor"]) look(folder);
const all = join(root, 'vendor');
const also = join(root, \`vendor\`);
const both = ["vendor", readFileSync("vendor/petal/x.zip")];
const other = "vendors";
`;
const listed = (left) => left.filter((line) => line.startsWith("tests/")).map((line) => line.split(": ")[0]);

it("petal-move removes an empty vendor folder and lists the lines that name it", () => {
  const root = product({
    "package.json": PACKAGE,
    "petal-1.2.3.tgz": "",
    "tests/folders.spec.ts": folderNamed,
    "notes.md": 'The folder "vendor" held it.\n',
  });
  const { left } = move(root, "1.2.3");
  expect(existsSync(join(root, "vendor"))).toBe(false);
  expect(read(root, "tests/folders.spec.ts")).toBe(folderNamed);
  expect(listed(left)).toEqual([1, 2, 3, 4].map((line) => `tests/folders.spec.ts:${line}`));
  expect(left).toContain("tests/folders.spec.ts:2: const all = join(root, 'vendor');");
  expect(left.filter((line) => line.startsWith("notes.md"))).toEqual([]);
  expect(move(root, "1.2.3").changed).toEqual([]);
});

it("petal-move does not list the vendor folder while another library is in it or on an update", () => {
  const files = { "package.json": PACKAGE, "petal-1.2.3.tgz": "", "tests/a.spec.ts": 'look("vendor");\n' };
  const alone = product(files);
  expect(listed(move(alone, "1.2.3").left)).toEqual(["tests/a.spec.ts:1"]);
  writeFileSync(join(alone, "petal-1.3.0.tgz"), "");
  expect(listed(move(alone, "1.3.0").left)).toEqual([]);

  // Any file keeps the folder, also one that is not looked into.
  for (const other of ["vendor/charts/index.ts", "vendor/logo.png"]) {
    const root = product({ ...files, [other]: "" });
    expect(listed(move(root, "1.2.3").left), other).toEqual([]);
    expect(existsSync(join(root, other)), other).toBe(true);
  }
});
