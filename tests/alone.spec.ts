// A product gets petal/ as plain source, in vendor/petal, with react and react-dom and nothing else.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { build, createLogger } from "vite";

const repo = resolve(import.meta.dirname, "..");
const petal = join(repo, "petal");
const origin = "http://product.invalid";

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Expenses</title>
    <link rel="icon" href="data:,">
    <script>
      document.documentElement.dataset.light = matchMedia("(prefers-color-scheme: dark)").matches ? "lamplight" : "day";
    </script>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`;

// Every part is taken through "ui", which notes what was taken, so that a part added later cannot be missed here.
const main = `import { createRoot } from "react-dom/client";
import * as parts from "../vendor/petal/ui";
import "../vendor/petal/base.css";

const used = new Set<string>();
const ui = new Proxy({ ...parts }, {
  get: (all, name: string) => {
    used.add(name);
    return all[name as keyof typeof all];
  },
});
Object.assign(window, { unused: () => Object.keys(parts).filter((name) => !used.has(name)) });

const rows = [{ id: "a", name: "Bread" }, { id: "b", name: "Milk" }];
const id = (row: { id: string }) => row.id;
const name = (row: { name: string }) => row.name;
const nothing = () => {};

function App() {
  const [liked, like] = ui.useSaved(false, async () => {});
  const look = ui.useLook();
  const { setLook } = ui;
  const copyText = ui.copyText;
  const copy = () => copyText("2");
  return (
    <main className="page stack">
      <ui.TopBar name="Expenses" />
      <ui.ScrollColumns label="Board" columns={[{ id: "a", name: "To do", children: <p>Shop.</p> }]} />
      <ui.BackToTop />
      <ui.PageHead title="Expenses">
        <ui.Button kind="main" onPress={() => ui.toast("Expense added")}>Add expense</ui.Button>
      </ui.PageHead>
      <ui.Entrance view="expenses">
        <ui.Avatars label="Who shares" people={rows} />
        <ui.Choices label="How often" choices={[{ label: "Once", effect: "Only this time." }]} onChoose={nothing} />
        <ui.EditableText label="Group" value="Summer" onSave={() => true} />
        <ul className="ruled"><ui.Fold onRemove={nothing}>{() => "Salt"}</ui.Fold></ul>
        <ui.Form send="Send invitation" kind="second" onSend={nothing}><p>One person.</p></ui.Form>
        <ui.Help about="your share">Split evenly.</ui.Help>
        <ui.Labeled name="Day"><input className="field" type="date" /></ui.Labeled>
        <ui.Link href="/notes" go={nothing}>Notes</ui.Link>
        <ui.Radios label="Split" words={ui.lookChoices.size} value={look.size} onChoose={(size) => setLook({ size })} />
        <ui.Tips />
        <ui.When data="Fetched" rows={1}>{(data) => <p>{data}</p>}</ui.When>
        <ui.Working what="Copying photos" />
        <ui.Band label="Notes"><p>Paid in cash.</p></ui.Band>
        <ui.Button pressed={liked} onPress={() => like(!liked)}>Like</ui.Button>
        <ui.Carousel label="Receipts" items={rows} id={id} name={name}>{(row) => <p>{row.name}</p>}</ui.Carousel>
        <ui.Check label="Paid" checked onChange={nothing} />
        <ui.Confirm name="Delete all" onYes={nothing} />
        <ui.Count value={2} label="expenses" />
        <ui.Dialog title="Rename" open={false} onClose={nothing}><p>Name</p></ui.Dialog>
        <ui.Empty text="No receipts yet"><ui.Button onPress={nothing}>Add receipt</ui.Button></ui.Empty>
        <ui.Field label="Amount" value="12" onChange={nothing} />
        <ui.Hold onHeld={nothing}>Clear</ui.Hold>
        <ui.Button onPress={nothing}><ui.IconSwap swapped={false} icons={["▶", "■"]} names={["Play", "Stop"]} /></ui.Button>
        <ui.List label="Expenses" items={rows} id={id} name={name} onReorder={nothing}>{(row) => row.name}</ui.List>
        <ui.Menu name="Sort" label="Sort" items={[{ name: "By name", act: nothing }]} />
        <ui.Opening name="open" label="Trips" items={rows} id={id} title={name} card={name} page={name} />
        <ui.Reveal result="Balanced" checking="Checking" />
        <ui.Rolling value={12} />
        <ui.Select label="Currency" words={{ eur: "Euro" }} value="eur" onChoose={nothing} />
        <ui.Skeleton rows={2} />
        <ui.Tabs name="tab" words={{ all: "All", mine: "Mine" }}>{(open) => <p>{open}</p>}</ui.Tabs>
        <ui.SideList label="Pages" find="Find a page" groups={[{ name: "All", items: [{ href: "/a", name: "A" }] }]} go={nothing} />
        <ui.Trail name="Summer" go={nothing} />
        <ui.Contents label="Places" items={[{ id: "a", name: "A" }, { id: "b", name: "B" }]} />
        <ui.Snippet code="1 + 1" />
        <ui.Button onPress={copy}>Copy the total</ui.Button>
        <ui.Tooltip text="Opens the help"><ui.Button onPress={nothing}>Help</ui.Button></ui.Tooltip>
      </ui.Entrance>
      <ui.Toasts />
    </main>
  );
}

const root = document.getElementById("root") as HTMLElement;
ui.applyLook();
ui.shine("day");
ui.followLight();
createRoot(root).render(<App />);
if (!ui.still()) void ui.move(root, [{ opacity: 0 }, { opacity: 1 }]);
void ui.morph("grow", () => ui.place(root, document.createElement("div")));
`;

/** Copies a package of the repo, and what it depends on, as real files. */
function install(product: string, name: string): void {
  const to = join(product, "node_modules", name);
  if (existsSync(to)) return;
  const from = realpathSync(join(repo, "node_modules", name));
  cpSync(from, to, { recursive: true, dereference: true });
  const { dependencies = {} } = JSON.parse(readFileSync(join(from, "package.json"), "utf8"));
  for (const dependency of Object.keys(dependencies)) install(product, dependency);
}

/** What in the files of a folder reaches outside it, other than to react and react-dom. */
function outside(folder: string): string[] {
  const found: string[] = [];
  const named = [
    /^\s*(?:import|export)\b[^"'`;=()]*?\bfrom\s*["']([^"']+)["']/gm,
    /^\s*import\s*["']([^"']+)["']/gm,
    /\b(?:import|require)\s*\(\s*["'`]([^"'`]+)["'`]/g,
    /@import\s+(?:url\(\s*)?["']([^"']+)["']/g,
    /(?<![\\\w])url\(\s*["']?([^"')]+)/g,
  ];
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const path = join(entry.parentPath, entry.name);
    const file = relative(folder, path).replaceAll(sep, "/");
    const type = extname(file);
    if (type === ".md" || type === ".woff2" || entry.name.startsWith("LICENSE")) continue;
    // A new kind of file, or a link, has to be thought about before it passes.
    if (!entry.isFile() || !/^\.(tsx?|mjs|css)$/.test(type)) {
      found.push(`${file}: not a kind of file that is read here`);
      continue;
    }
    const text = readFileSync(path, "utf8");
    for (const pattern of named)
      for (const [, to = ""] of text.matchAll(pattern)) {
        if (/^react(-dom)?(\/|$)/.test(to) || (type === ".mjs" && to.startsWith("node:")) || to.startsWith("#"))
          continue;
        // In CSS a name without "./" is a file beside it; in script it is a package.
        const local = type === ".css" ? !/^([a-z]+:|\/)/i.test(to) : to.startsWith(".");
        const inside = local && !relative(folder, resolve(dirname(path), to)).startsWith("..");
        if (!inside) found.push(`${file}: reaches ${to}`);
      }
    for (const [what] of text.matchAll(
      /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|https?:\/\/|["'(]\/\/\w|\bimport\s*\(\s*(?!["'])/g,
    ))
      found.push(`${file}: ${what}`);
  }
  return found;
}

/** Builds the product with nothing of the repo's own settings. Anything doubtful fails it. */
async function bundle(product: string): Promise<void> {
  const logger = createLogger("silent");
  const warnings: string[] = [];
  logger.warn = logger.warnOnce = (message) => void warnings.push(message);
  await build({
    configFile: false,
    root: product,
    envDir: false,
    publicDir: false,
    logLevel: "silent",
    customLogger: logger,
    css: { postcss: {} },
    // So that every font is a file of its own, to be seen asked for.
    build: { assetsInlineLimit: 0 },
    plugins: [
      {
        name: "nothing-from-outside",
        // A folder above the temporary one could have a node_modules too.
        buildEnd() {
          for (const id of this.getModuleIds()) {
            if (id.startsWith("\0") || id.startsWith("vite/")) continue;
            if (!id.startsWith(`${product}/`)) this.error(`${id} is not part of the product`);
          }
        },
      },
    ],
  });
  expect(warnings).toEqual([]);
}

async function look(page: Page, dist: string): Promise<void> {
  const errors: string[] = [];
  const asked: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => asked.push(request.url()));
  await page.context().route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const path = join(dist, url.pathname === "/" ? "index.html" : url.pathname);
    return existsSync(path) ? route.fulfill({ path }) : route.fulfill({ status: 404 });
  });
  await page.goto(`${origin}/`);

  await page.getByRole("button", { name: "Add expense" }).click();
  await expect(page.locator(".toast").getByText("Expense added")).toBeVisible();
  const like = page.getByRole("button", { name: "Like" });
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => (window as unknown as { unused(): string[] }).unused())).toEqual([]);

  // Every face, also those that no words on this page need.
  // Not the stand-ins (fonts/stand-in.css): they are the computer's own, and it need not have each of them.
  const fonts = await page.evaluate(async () => {
    const own = [...document.fonts].filter((face) => !face.family.includes("stand-in"));
    await Promise.all(own.map((face) => face.load()));
    return own.map((face) => face.status);
  });
  const files = readdirSync(join(petal, "fonts")).filter((name) => name.endsWith(".woff2"));
  expect(fonts).toEqual(files.map(() => "loaded"));
  expect(asked.filter((url) => url.endsWith(".woff2"))).toHaveLength(files.length);
  expect(asked.filter((url) => !url.startsWith(`${origin}/`) && !url.startsWith("data:"))).toEqual([]);
  expect(errors).toEqual([]);
}

test("the shared folder stands alone", async ({ page }) => {
  expect(outside(petal)).toEqual([]);

  const product = realpathSync(mkdtempSync(join(tmpdir(), "petal-alone-")));
  try {
    expect(relative(repo, product).startsWith("..")).toBe(true);
    cpSync(petal, join(product, "vendor/petal"), { recursive: true });
    for (const name of ["react", "react-dom"]) install(product, name);
    mkdirSync(join(product, "src"));
    writeFileSync(join(product, "package.json"), '{ "private": true, "type": "module" }\n');
    writeFileSync(join(product, "index.html"), html);
    writeFileSync(join(product, "src/main.tsx"), main);

    await bundle(product);
    await look(page, join(product, "dist"));

    const check = spawnSync(process.execPath, ["vendor/petal/design/check.mjs"], { cwd: product, encoding: "utf8" });
    expect({ status: check.status, said: check.stdout + check.stderr }).toEqual({ status: 0, said: "" });
  } finally {
    rmSync(product, { recursive: true, force: true });
  }
});
