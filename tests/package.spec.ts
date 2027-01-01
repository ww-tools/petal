// Petal as other products get it: one packed file, installed with npm.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { pack } from "../tools/package.mjs";
import { bundle, emptyFolder, install, open, origin, repo } from "./product";

const { version } = JSON.parse(readFileSync(join(repo, "package.json"), "utf8"));
const made: string[] = [];
const folder = (): string => {
  made.push(emptyFolder());
  return made.at(-1) as string;
};
test.afterEach(() => {
  for (const path of made.splice(0)) rmSync(path, { recursive: true, force: true });
});

function write(root: string, files: Record<string, string>): void {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
}

/** Every file of a folder but what is installed or built, with its text. */
function contents(root: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    const path = relative(root, join(entry.parentPath, entry.name)).replaceAll("\\", "/");
    if (entry.isFile() && !/^(node_modules|dist)\//.test(path)) files[path] = readFileSync(join(root, path), "latin1");
  }
  return files;
}

/** `npm install`, with no network and nothing remembered from before. React is there already. */
function npmInstall(product: string, ...what: string[]): void {
  const cache = folder();
  // --include=dev: where NODE_ENV is "production", npm would leave out the product's types without a word.
  const options = ["--offline", "--include=dev", "--cache", cache, "--no-audit", "--no-fund"];
  execFileSync("npm", ["install", ...options, ...what], {
    cwd: product,
    stdio: "pipe",
  });
}

function run(product: string, command: string[]): { status: number | null; said: string } {
  const [name = "", ...args] = command;
  const done = spawnSync(name, args, { cwd: product, encoding: "utf8" });
  return { status: done.status, said: done.stdout + done.stderr };
}

const html = (head: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Expenses</title>
    <link rel="icon" href="data:,">${head}
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;

test("A test packs Petal twice and gets the same file, installs it into an empty product with React, builds that product and opens a page with a part, a font and a color from Petal.", async ({
  page,
}) => {
  test.slow();
  const first = pack(folder());
  const second = pack(folder());
  expect(first.endsWith(`petal-${version}.tgz`)).toBe(true);
  expect(readFileSync(second).equals(readFileSync(first))).toBe(true);

  const product = folder();
  for (const name of ["react", "react-dom", "@types/react", "@types/react-dom"]) install(product, name);
  const installed = (name: string): string =>
    JSON.parse(readFileSync(join(repo, "node_modules", name, "package.json"), "utf8")).version;
  const listed = (...names: string[]) => Object.fromEntries(names.map((name) => [name, installed(name)]));
  write(product, {
    "package.json": JSON.stringify({
      name: "expenses",
      private: true,
      type: "module",
      dependencies: listed("react", "react-dom"),
      devDependencies: listed("@types/react", "@types/react-dom"),
    }),
    "index.html": html(""),
    "src/main.tsx": `import { Button, Toasts, toast } from "petal";
import { createRoot } from "react-dom/client";
import "petal/base.css";
import "./app.css";

createRoot(document.getElementById("root") as HTMLElement).render(
  <main className="page">
    <h1>Expenses</h1>
    <Button kind="main" onPress={() => toast("Expense added")}>Add expense</Button>
    <Toasts />
  </main>,
);
`,
    "src/app.css": "h1 {\n  color: var(--accent-text);\n}\n",
    // The product's compiler reads the types that come with the package.
    "src/types.d.ts": 'declare module "*.css";\n',
  });
  // The packed file lies in the product, as DESIGN.md says.
  cpSync(first, join(product, `petal-${version}.tgz`));
  npmInstall(product, `./petal-${version}.tgz`);
  // React is the product's own, not one that came with Petal.
  expect(existsSync(join(product, "node_modules/petal/node_modules"))).toBe(false);

  const tsc = join(repo, "node_modules/typescript/bin/tsc");
  const options = "--ignoreConfig --noEmit --strict --target ES2024 --module ESNext --moduleResolution bundler";
  const files = ["src/main.tsx", "src/types.d.ts"];
  expect(run(product, [process.execPath, tsc, ...options.split(" "), "--jsx", "react-jsx", ...files])).toEqual({
    status: 0,
    said: "",
  });
  // What loads the design checks in a product is Node, which is stricter than a bundler.
  const load = "const { designTests } = await import('petal/design'); if (!designTests) process.exit(1)";
  expect(run(product, [process.execPath, "--input-type=module", "-e", load])).toEqual({ status: 0, said: "" });

  await bundle(product);
  const assets = readdirSync(join(product, "dist/assets"));
  const built = (ending: string) =>
    assets
      .filter((name) => name.endsWith(ending))
      .map((name) => readFileSync(join(product, "dist/assets", name), "utf8"))
      .join("");
  expect(built(".css")).toContain(".button");
  // Parts the product does not use stay out of its build, with their styles.
  for (const unused of [".carousel", ".column-body", ".side-list"]) expect(built(".css")).not.toContain(unused);
  expect(built(".js")).not.toContain("carousel");

  const { errors, asked } = await open(page, join(product, "dist"));
  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page.locator(".toast").getByText("Expense added")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const heading = page.getByRole("heading", { name: "Expenses" });
  await expect(heading).toHaveCSS("font-family", /Averia Serif Libre/);
  expect(await page.evaluate(() => document.fonts.check("700 1rem 'Averia Serif Libre'"))).toBe(true);
  expect(asked.some((url) => /averia-serif-libre-latin-700-normal-[\w-]+\.woff2$/.test(url))).toBe(true);
  // --accent-text of tokens.css by day.
  const accent = /--accent-text:\s*(#[0-9a-f]{6})/i.exec(readFileSync(join(repo, "petal/tokens.css"), "utf8"))?.[1];
  const rgb = [1, 3, 5].map((at) => Number.parseInt((accent ?? "").slice(at, at + 2), 16));
  await expect(heading).toHaveCSS("color", `rgb(${rgb.join(", ")})`);
  expect(asked.filter((url) => !url.startsWith(`${origin}/`) && !url.startsWith("data:"))).toEqual([]);
  expect(errors).toEqual([]);

  expect(run(product, ["node_modules/.bin/petal-check"])).toEqual({ status: 0, said: "" });
  expect(run(product, ["node_modules/.bin/petal-drift"])).toEqual({
    status: 0,
    said: "0 findings, 0 exceptions\n",
  });
});

const vendored = {
  "package.json": `{
  "name": "expenses",
  "private": true,
  "type": "module",
  "scripts": {
    "check": "node vendor/petal/design/check.mjs && node vendor/petal/design/drift.mjs"
  },
  "dependencies": {
    "react": "19.3.1",
    "react-dom": "19.3.1"
  }
}
`,
  "mandalia.json": `{
  "schema": 1,
  "libraries": ["petal"],
  "checks": [
    { "name": "design rules", "run": "node vendor/petal/design/check.mjs" },
    { "name": "nothing kept beside Petal", "run": "node vendor/petal/design/drift.mjs" }
  ]
}
`,
  "index.html": html(`
    <link data-look="averia" as="font" type="font/woff2" crossorigin href="/vendor/petal/fonts/averia-sans-libre-latin-400-normal.woff2">`),
  "src/main.tsx": `import { createRoot } from "react-dom/client";
import { Toasts } from "../vendor/petal";
import { Button } from "../vendor/petal/ui/Button";
import { PageHead, type MenuItem, Menu } from "../vendor/petal/ui";
import "../vendor/petal/base.css";
import "./app.css";

const items: MenuItem[] = [{ name: "By name", act: () => {} }];

createRoot(document.getElementById("root") as HTMLElement).render(
  <main className="page">
    <PageHead title="Expenses">
      <Button kind="main">Add expense</Button>
      <Menu name="Sort" label="Sort" items={items} />
    </PageHead>
    <p className="total">12 euros</p>
    <Toasts />
  </main>,
);
`,
  "src/app.css": `@import "../vendor/petal/tokens.css";
.total {
  color: var(--accent-text);
}
`,
  "tests/design.spec.ts": `import { expect, test } from "@playwright/test";
import { designTests } from "../vendor/petal/design/design.spec";

designTests({ test, expect }, ["/"]);
`,
  "tests/colors.spec.ts": `import { readFileSync } from "node:fs";
import { join } from "node:path";

export const tokens = readFileSync(new URL("../vendor/petal/tokens.css", import.meta.url), "utf8");
export const base = readFileSync("vendor/petal/base.css", "utf8");
export const rules = readFileSync(join(process.cwd(), "vendor", "petal", "DESIGN.md"), "utf8");
`,
};

/** What a person sees of the small product. */
async function seen(page: Page, product: string) {
  const { errors } = await open(page, join(product, "dist"));
  await page.evaluate(() => document.fonts.ready);
  const look = (element: Element) => {
    const style = getComputedStyle(element);
    // Not the width: whether a late "optional" font is used on a load is up to the browser.
    return [element.textContent, style.color, style.backgroundColor, style.fontFamily];
  };
  const parts = [page.getByRole("button", { name: "Add expense" }), page.locator(".total"), page.locator("h1")];
  const result = await Promise.all(parts.map((part) => part.evaluate(look)));
  expect(errors).toEqual([]);
  await page.context().unrouteAll();
  return result;
}

test("A test runs petal-move on a small product with vendor/petal: it builds as before and nothing of vendor/petal is left.", async ({
  page,
}) => {
  test.slow();
  const product = folder();
  for (const name of ["react", "react-dom"]) install(product, name);
  write(product, vendored);
  cpSync(join(repo, "petal"), join(product, "vendor/petal"), { recursive: true });
  const fonts = () => readdirSync(join(product, "dist/assets")).filter((name) => name.endsWith(".woff2"));
  await bundle(product);
  const before = { seen: await seen(page, product), fonts: fonts() };

  const file = pack(folder());
  cpSync(file, join(product, `petal-${version}.tgz`));
  // The command as the packed file has it: a product runs it before it has installed anything.
  const unpacked = folder();
  execFileSync("tar", ["-xzf", file, "-C", unpacked]);
  const move = [process.execPath, join(unpacked, "package/move.mjs"), `petal-${version}.tgz`];
  const first = run(product, move);
  expect(first.status, first.said).toBe(0);
  expect(first.said).toContain("run npm install");
  expect(first.said).not.toMatch(/(src|tests)\/[\w.]+:\d+/);

  expect(existsSync(join(product, "vendor/petal"))).toBe(false);
  const after = contents(product);
  for (const [path, text] of Object.entries(after))
    if (!path.endsWith(".tgz")) expect(text, path).not.toMatch(/vendor\/petal|"vendor", "petal"/);
  expect(JSON.parse(after["package.json"] ?? "").dependencies.petal).toBe(`file:petal-${version}.tgz`);
  expect(JSON.parse(after["mandalia.json"] ?? "").libraries).toBeUndefined();
  expect(after["mandalia.json"]).toContain('{ "name": "design rules", "run": "petal-check" },');
  expect(after["mandalia.json"]).toContain('"run": "petal-drift"');
  expect(after["src/main.tsx"]).toContain('import { Button } from "petal";');
  expect(after["src/main.tsx"]).toContain('import "petal/base.css";');
  expect(after["src/app.css"]).toContain('@import "petal/tokens.css";');
  expect(after["tests/design.spec.ts"]).toContain('from "petal/design";');

  const again = run(product, move);
  expect(again.said).toContain("Nothing to change.");
  expect(contents(product)).toEqual(after);

  npmInstall(product);
  await bundle(product);
  expect({ seen: await seen(page, product), fonts: fonts() }).toEqual(before);
  // The paths the tests read are there.
  const paths =
    "for (const file of ['base.css', 'tokens.css', 'DESIGN.md']) readFileSync('node_modules/petal/' + file)";
  expect(run(product, [process.execPath, "-e", `const { readFileSync } = require('node:fs'); ${paths}`]).status).toBe(
    0,
  );
  expect(run(product, ["node_modules/.bin/petal-check"])).toEqual({ status: 0, said: "" });
  const drift = run(product, ["node_modules/.bin/petal-drift"]);
  expect(drift.said).toBe("0 findings, 0 exceptions\n");

  // The finder knows Petal's code in the package too, and a copy of the folder that is left over.
  write(product, {
    "src/Tick.tsx": readFileSync(join(repo, "petal/ui/Check.tsx"), "utf8").replaceAll("Check", "Tick"),
    "vendor/petal/base.css": "",
  });
  const found = run(product, ["node_modules/.bin/petal-drift"]).said;
  expect(found).toContain("src/Tick.tsx");
  expect(found).toContain("a copy of Petal's Check");
  expect(found).toContain("vendor/petal is left over, though petal is in package.json");
  // The design check leaves the installed package out, and no longer a copy.
  write(product, { "vendor/petal/base.css": "a { color: red; }" });
  expect(run(product, ["node_modules/.bin/petal-check", "vendor"]).said).toContain("vendor/petal/base.css");
});

test("The packed file holds only what is meant to be shared.", () => {
  // What makes the Even fonts is here, and stays here.
  const tool = readFileSync(join(repo, "tools/even-digits.mjs"), "utf8");
  expect(tool).toContain('from "fonteditor-core"');
  const into = folder();
  execFileSync("tar", ["-xzf", pack(into), "-C", into]);
  const root = join(into, "package");
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => !entry.isDirectory())
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll("\\", "/"));
  const meant = [
    /^(package\.json|DESIGN\.md|SKILL\.md|move\.mjs|base\.css|tokens\.css)$/,
    /^(index|ui\/\w+|design\/(screens|rules))\.(js|js\.map|d\.ts)$/,
    /^ui\/\w+\.css$/,
    /^design\/(check|drift|kit|prints)\.mjs$|^design\/parts\.json$/,
    /^fonts\/([\w-]+\.woff2|LICENSE-[\w-]+|[\w-]+\.css)$/,
  ];
  expect(files.filter((file) => !meant.some((pattern) => pattern.test(file)))).toEqual([]);
  expect(files.filter((file) => /\.(test|spec)\./.test(file))).toEqual([]);
  expect(files.filter((file) => /even-digits/.test(file))).toEqual([]);
  for (const file of files.filter((file) => /\.m?js$|^package\.json$/.test(file)))
    expect(readFileSync(join(root, file), "utf8"), file).not.toMatch(/["'](fonteditor-core|@fontsource\/)|even-digits/);
  for (const file of ["DESIGN.md", "SKILL.md", "design/check.mjs", "design/drift.mjs", "index.js", "ui/index.d.ts"])
    expect(files).toContain(file);
  // Nothing says where on this computer it was made.
  for (const file of files) {
    const text = readFileSync(join(root, file), "latin1");
    for (const path of [repo, `${homedir()}/`, into, "node_modules/.petal"]) expect(text, file).not.toContain(path);
  }
  const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  expect(manifest).toMatchObject({ name: "petal", version, private: true, sideEffects: ["**/*.css"] });
  expect(Object.keys(manifest.peerDependencies)).toEqual(["react", "react-dom"]);
  expect(manifest.dependencies).toBeUndefined();
});
