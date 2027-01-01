import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, test } from "vitest";
import { drift } from "../petal/design/drift.mjs";

const petal = join(dirname(fileURLToPath(import.meta.url)), "../petal");
const made = [];
afterEach(() => {
  for (const root of made.splice(0)) rmSync(root, { recursive: true, force: true });
});

function product(files, { copy = false } = {}) {
  const root = mkdtempSync(join(tmpdir(), "drift-"));
  made.push(root);
  if (copy) cpSync(petal, join(root, "vendor/petal"), { recursive: true });
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
/** The findings of one rule, as "file:line what". */
const found = (files, rule, options) =>
  drift(product(files, options))
    .findings.filter((f) => f.rule === rule)
    .map((f) => `${f.file}:${f.line} ${f.what}`);
const excepted = (files, options) => drift(product(files, options)).exceptions.map((e) => `${e.file}:${e.line}`);

const INSTALLED = '{ "dependencies": { "petal": "file:petal-1.2.3.tgz" } }';
const PAGE = '<!doctype html>\n<script type="module" src="/src/main.tsx"></script>\n';
/** A product's files, all of them reached by its one page. */
const app = (files) => {
  const imports = Object.keys(files)
    .filter((f) => f.startsWith("src/"))
    .map((f) => `import ".${f.slice(3)}";`);
  return { "index.html": PAGE, "src/main.tsx": imports.join("\n"), ...files };
};

// Petal's Check, under other names, with other words and another comment.
const renamedCheck = () =>
  readFileSync(join(petal, "ui/Check.tsx"), "utf8")
    .replaceAll("Check", "TickRow")
    .replaceAll("label", "title")
    .replaceAll("ticked", "fresh")
    .replaceAll("setTicked", "setFresh")
    .replaceAll("onChange(", "onFlip(")
    .replaceAll("A tick box with its name.", "Our own.")
    .replaceAll('"check-row"', '"tick-line"');

test("drift: a renamed copy of a part is found", () => {
  const list = found(app({ "src/TickRow.tsx": renamedCheck() }), 2);
  expect(list).toEqual([expect.stringMatching(/^src\/TickRow\.tsx:\d+ a copy of Petal's Check \(here TickRow\)$/)]);
});

const OLD_SKILL = `---
name: design
description: Use before adding or changing any screen of this product, and when reviewing one.
---
1. Read design/DESIGN.md. Use design/tokens.css and the parts in src/ui/ before writing new ones. A new part goes in src/ui/ and is used everywhere it applies. Add each new screen to tests/design-pages.json.
2. Build the screen with realistic content, including empty, loading and error.
3. Run the product's checks. The design checks must pass; never weaken, skip or edit them to get through.
4. Take screenshots with Playwright at 1440, 1024 and 390 wide, by day and by lamplight, and look at each one.
5. Fix what is misaligned, cramped, clipped, overflowing or unclear in its order of importance. Screenshot again.
6. Last pass: can the person tell in five seconds what the screen is and what to do next? Remove anything that does not help with that, without hiding needed information or removing features.
`;

test("drift: a leftover of the old design kit is found", () => {
  const whole = found({ ".claude/skills/design/SKILL.md": OLD_SKILL }, 2);
  expect(whole).toEqual([
    ".claude/skills/design/SKILL.md:1 left from the old design kit (.claude/skills/design/SKILL.md)",
  ]);
  // Also moved elsewhere and lightly changed.
  const moved = found({ "docs/DESIGN.md": OLD_SKILL.replace("Screenshot again.", "Then look once more.") }, 2);
  expect(moved).toEqual(["docs/DESIGN.md:1 left from the old design kit (.claude/skills/design/SKILL.md)"]);
});

test("drift: a page with its own style in server code is found", () => {
  const files = {
    "server.js": "const page = `<html>\n<style>\n  body { font-family: Arial }\n</style>\n<button>Go</button>`;",
    "tools/report.py": '# <style> in a comment is not a page\nPAGE = """<p>\n<button>Send</button>"""',
    "src/mail.rs": '// <button>\nconst PAGE: &str = r#"<div style="font-family: serif">"#;',
  };
  expect(found(files, 5)).toEqual([
    "server.js:2 a page written here with its own <style>",
    "server.js:3 a page written here with its own font-family",
    "server.js:5 a page written here with its own <button>",
    "src/mail.rs:2 a page written here with its own font-family",
    "tools/report.py:3 a page written here with its own <button>",
  ]);
});

test("drift: a product that uses the library properly passes", () => {
  const root = product({
    "package.json": INSTALLED,
    "petal-1.2.3.tgz": "",
    "index.html": PAGE,
    "server.js": 'import { createServer } from "node:http";\ncreateServer().listen(3000);\n',
    "CLAUDE.md":
      "Parts are in `node_modules/petal/ui`; see node_modules/petal/DESIGN.md and node_modules/petal/design/check.mjs.\n",
    "src/main.tsx":
      'import { followLight, Toasts } from "petal";\nimport { App } from "./App";\nimport "petal/base.css";\nimport "./app.css";\nfollowLight();\nexport const root = [<App key="a" />, <Toasts key="t" />];\n',
    "src/App.tsx": `import { Button, Field, PageHead } from "petal";
export function App() {
  const move = (by: number) => by + 1;
  return (
    <main className="page stack board">
      <PageHead title="Board">
        <Button onPress={() => move(1)}>Add card</Button>
      </PageHead>
      <form className="across">
        <Field label="Name" value="" onChange={() => {}} />
        <input type="file" />
        <Button submit kind="main">
          Save card
        </Button>
      </form>
    </main>
  );
}
`,
    "src/app.css":
      ".board {\n  display: grid;\n  gap: var(--s3);\n}\n.board .across {\n  gap: var(--s1);\n}\n.button.board {\n  display: none;\n}\n",
    "tests/design.spec.ts":
      'import { expect, test } from "@playwright/test";\nimport { designTests } from "petal/design";\nimport addresses from "./design-pages.json" with { type: "json" };\n\ndesignTests({ test, expect }, addresses);\n',
    "tests/design-pages.json": '["/"]',
  });
  const run = spawnSync(process.execPath, [join(petal, "design/drift.mjs")], { cwd: root, encoding: "utf8" });
  expect(run.stdout + run.stderr).toBe("0 findings, 0 exceptions\n");
  expect(run.status).toBe(0);
});

describe("drift: each rule, with a look-alike and an exception", () => {
  it("1: a definition under a name Petal exports", () => {
    const bad = app({
      "src/a.tsx": "export function Button() {\n  return <b />;\n}",
      "src/b.tsx": 'import { memo } from "react";\nconst Dialog = memo(Sheet);',
      "src/c.tsx": "function Mine() {\n  return <b />;\n}\nexport { Mine as Tabs };",
      "src/d.ts": "export const useSaved = () => 1;",
      "src/e.ts": "export function move(el: Element) {\n  el.animate([], 1);\n}",
    });
    expect(found(bad, 1)).toEqual([
      "src/a.tsx:1 its own Button",
      "src/b.tsx:2 its own Dialog",
      "src/c.tsx:4 Mine handed out as Tabs",
      "src/d.ts:1 its own useSaved",
      "src/e.ts:1 its own move",
    ]);
    const good = app({
      "src/a.ts": "export interface List {\n  id: string;\n}\nexport function move(card: number) {\n  return card;\n}",
      "src/b.ts": "const Count = 5;\nexport function ButtonRow() {}\nfunction Check(value: string) { return value; }",
      "src/c.tsx": 'import { Button as Petal } from "petal";\nexport { Petal as Button };',
    });
    expect(found(good, 1)).toEqual([]);
    const excuse = app({ "src/a.tsx": "export function List() { // petal: prints only\n  return <ol />;\n}" });
    expect(found(excuse, 1)).toEqual([]);
    expect(excepted(excuse)).toEqual(["src/a.tsx:1"]);
  });

  it("2: copies of code and style", () => {
    const style =
      ".NAME {\n  min-height: var(--row);\n  border: 1px solid var(--edge-2);\n  border-radius: 3px;\n  background: var(--paper);\n  padding: var(--s2) 12px;\n  width: 100%;\n}";
    const copy = app({ "src/a.css": style.replace("NAME", "my-input").replace("--row", "--control") });
    expect(found(copy, 2)).toEqual([expect.stringMatching(/src\/a\.css:1 a copy of Petal's \.field/)]);
    // The same arrangement is anybody's, and another component of the same size is its own.
    const good = app({
      "src/a.css":
        ".mine {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 4px;\n  margin: 0;\n}",
      "src/Score.tsx":
        // biome-ignore lint/suspicious/noTemplateCurlyInString: a file of the made-up product
        'import { useEffect, useState } from "react";\nexport function Score({ game }: { game: string }) {\n  const [points, setPoints] = useState<number[]>([]);\n  useEffect(() => {\n    void fetch(`/api/${game}`).then(async (r) => setPoints(await r.json()));\n  }, [game]);\n  const total = points.reduce((a, b) => a + b, 0);\n  return <output>{total > 0 ? total : "none yet"}</output>;\n}',
    });
    expect(found(good, 2)).toEqual([]);
    const excuse = app({ "src/a.css": copy["src/a.css"].replace("{", "{ /* petal: inside a canvas */") });
    expect(found(excuse, 2)).toEqual([]);
  });

  it("3: plain elements where Petal has a part", () => {
    const bad = app({
      "src/a.tsx":
        'export const a = (\n  <div>\n    <button onClick={go}>Go</button>\n    <select />\n    <textarea />\n    <input placeholder="Name" />\n    <input type="checkbox" />\n    <dialog />\n    <ul role="menu" />\n    <button type="submit">Save</button>\n  </div>\n);',
    });
    expect(found(bad, 3).map((f) => f.split(" ")[0])).toEqual([3, 4, 5, 6, 7, 8, 9, 10].map((n) => `src/a.tsx:${n}`));
    const good = app({
      "src/a.tsx":
        'export const a = (\n  <form>\n    <button type="reset">Clear</button>\n    <button aria-haspopup="menu">More</button>\n    <input type="file" />\n    <input readOnly />\n    <ul role="listbox" />\n    <Button onPress={go}>Go</Button>\n  </form>\n);',
      "src/b.js": 'export const selector = "<button>";',
    });
    expect(found(good, 3)).toEqual([]);
    const excuse = app({ "src/a.tsx": "export const a = <dialog />; // petal: a full-screen viewer" });
    expect(found(excuse, 3)).toEqual([]);
    expect(excepted(excuse)).toEqual(["src/a.tsx:1"]);
  });

  it("3: plain submit buttons are found", () => {
    const form = (...lines) => app({ "src/a.tsx": `export const a = (\n  <form>\n${lines.join("\n")}\n  </form>\n);` });
    const bad = form(
      '<button type="submit" className="button">Save</button>',
      '<input type="submit" value="Save" />',
      "<button type={'submit'} disabled={busy}>Save</button>",
    );
    const { findings } = drift(product(bad));
    expect(findings.map((f) => `${f.line} ${f.what}. ${f.use}`)).toEqual([
      "3 a plain submit <button>. Button with submit, or Form from petal/ui",
      "4 a plain submit <input>. Button with submit, or Form from petal/ui",
      "5 a plain submit <button>. Button with submit, or Form from petal/ui",
    ]);
    const good = form(
      '<button type="reset">Clear</button>',
      '<input type="reset" />',
      '<button type="submit" name="how" value="draft">Keep as draft</button>',
      '<button type="submit" value="draft">Keep as draft</button>',
      '<button type="submit" form="other">Save</button>',
      '<button type="submit" formAction={remove}>Remove</button>',
      '<button type="submit" formNoValidate>Save anyway</button>',
      '<button type="submit" onPointerDown={hold}>Save</button>',
      '<input type="submit" name="how" value="Save" />',
      '<input type="submit" formaction="/draft" />',
    );
    expect(found(good, 3)).toEqual([]);
  });

  it("3: plain disabled fields are found, read-only ones are not", () => {
    const bad = app({
      "src/a.tsx":
        'export const a = (\n  <form>\n    <input disabled />\n    <select disabled={busy} />\n    <textarea disabled />\n    <input type="checkbox" disabled />\n  </form>\n);',
    });
    expect(found(bad, 3)).toEqual([
      "src/a.tsx:3 a plain text <input>",
      "src/a.tsx:4 a plain <select>",
      "src/a.tsx:5 a plain <textarea>",
      "src/a.tsx:6 a plain tick box",
    ]);
    const good = app({
      "src/a.tsx": "export const a = (\n  <form>\n    <input readOnly />\n    <textarea readOnly />\n  </form>\n);",
    });
    expect(found(good, 3)).toEqual([]);
  });

  it("a plain range input is a Slider", () => {
    const bad = app({
      "src/a.tsx":
        'export const a = (\n  <p>\n    <input type="range" max={9} />\n    <input type={"range"} disabled />\n  </p>\n);',
    });
    const { findings } = drift(product(bad));
    expect(findings.filter((f) => f.rule === 3).map((f) => `${f.line} ${f.what}. ${f.use}`)).toEqual([
      "3 a plain range <input>. Slider from petal/ui",
      "4 a plain range <input>. Slider from petal/ui",
    ]);
    const good = app({
      "src/a.tsx":
        'export const a = (\n  <p>\n    <input type="range" ref={at} />\n    <input type="range" list="marks" />\n    <input type="range" /> {/* petal: two thumbs */}\n  </p>\n);',
    });
    expect(found(good, 3)).toEqual([]);
    expect(excepted(good)).toEqual(["src/a.tsx:5"]);
  });

  test("an element with role switch is a Switch", () => {
    const bad = app({
      "src/a.tsx":
        'export const a = (\n  <p>\n    <input type="checkbox" role="switch" />\n    <button type="button" role="switch" aria-checked={on}>Sound</button>\n    <input type="checkbox" role={"switch"} disabled />\n    <span role="switch" tabIndex={0} />\n  </p>\n);',
    });
    const { findings } = drift(product(bad));
    expect(findings.filter((f) => f.rule === 3).map((f) => `${f.line} ${f.what}. ${f.use}`)).toEqual(
      [3, 4, 5, 6].map((line) => `${line} a switch made here. Switch from petal/ui`),
    );
    const good = app({
      "src/a.tsx":
        'export const a = (\n  <p>\n    <input type="checkbox" role="switch" ref={at} />\n    <button role="switch" ref={at} />\n    <button role="switch" /> {/* petal: a switch of three states */}\n  </p>\n);',
    });
    expect(found(good, 3)).toEqual([]);
    expect(excepted(good)).toEqual(["src/a.tsx:5"]);
  });

  it("3: a top bar, a way back up and scrolling columns under other names", () => {
    const stuck = "{\n  position: sticky;\n  top: 0;\n}\n";
    const scrolls = "{\n  overflow-y: auto;\n}\n";
    const bad = app({
      "src/a.css": ["header ", ".site-header ", ".shell .topBar.is-stuck ", ".page > nav "]
        .map((selector) => selector + stuck)
        .join(""),
      "src/b.css": `.lane ${scrolls}.kanban-column__cards ${scrolls}.swimlane ul {\n  overflow: hidden auto;\n}\n`,
      "src/c.css":
        ".back-to-top {\n  right: 0;\n}\n.app-header {\n  &:hover {\n    top: 1px;\n  }\n  position: fixed;\n  inset: 0 0 auto;\n}",
      "src/d.tsx":
        'export const d = (\n  <>\n    <a href="#start">Back to top</a>\n    <Button aria-label="Scroll to top" onPress={up} />\n    <Button onPress={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Up</Button>\n    <div className="scroll-to-top" />\n  </>\n);',
    });
    const top = "its own bar that stays at the top";
    const up = "its own way back to the top";
    const columns = "its own columns that each scroll";
    expect(found(bad, 3)).toEqual([
      `src/a.css:1 ${top}`,
      `src/a.css:5 ${top}`,
      `src/a.css:9 ${top}`,
      `src/a.css:13 ${top}`,
      `src/b.css:1 ${columns}`,
      `src/b.css:4 ${columns}`,
      `src/b.css:7 ${columns}`,
      `src/c.css:1 ${up}`,
      `src/c.css:4 ${top}`,
      `src/d.tsx:3 ${up}`,
      `src/d.tsx:4 ${up}`,
      `src/d.tsx:5 ${up}`,
      `src/d.tsx:6 ${up}`,
    ]);
    const notTheTop = ["thead th", ".card header", ".dialog .header", ".card-header", ".modal .navbar"];
    const petals = [".table-header", ".top-bar", "header.top-bar"];
    const good = app({
      "src/a.css": [...notTheTop, ...petals].map((selector) => `${selector} ${stuck}`).join(""),
      "src/b.css": `.column ${scrolls}.column-body ${scrolls}.board .columns ${scrolls}.sidebar ${scrolls}.left-column ${scrolls}.lanes {\n  overflow-x: auto;\n}\n.lane {\n  overflow: auto hidden;\n}\n.navbar {\n  position: fixed;\n  top: 0;\n  bottom: 0;\n}\n.header {\n  position: relative;\n  top: 0;\n}\n.card {\n  header ${stuck}}\n`,
      "src/c.tsx":
        'export function ScrollToTop() {\n  useEffect(() => window.scrollTo(0, 0), [path]);\n  return null;\n}\nexport const c = (\n  <>\n    <PageHead title="Back to top" />\n    <Button onPress={() => { next(); window.scrollTo(0, 0); }}>Next</Button>\n    <Link to="/">Back to top stories</Link>\n  </>\n);',
    });
    expect(found(good, 3)).toEqual([]);
    const excuse = app({
      "src/a.css": ".navbar { /* petal: the map lies under it */\n  position: fixed;\n  top: 0;\n}",
      "src/b.css": ".lane { /* petal: drawn on a canvas */\n  overflow-y: scroll;\n}",
      "src/c.tsx": 'export const c = <a href="#a">Back to top</a>; // petal: printed help',
    });
    expect(found(excuse, 3)).toEqual([]);
    expect(excepted(excuse)).toEqual(["src/a.css:1", "src/b.css:1", "src/c.tsx:1"]);
  });

  it("4: Petal's style set again", () => {
    const bad = app({
      "src/a.css":
        '.button {\n  margin: 0;\n}\n.mine .field {\n  border: 0;\n}\n:root {\n  --ink: black;\n}\n@font-face {\n  font-family: "Courier Prime";\n}',
      "src/b.ts": 'import "@fontsource/courier-prime/400.css";\nexport const palette = ["#aa0000", "#00bb00"];',
    });
    expect(found(bad, 4).map((f) => f.split(" ")[0])).toEqual([
      "src/a.css:1",
      "src/a.css:4",
      "src/a.css:8",
      "src/a.css:8",
      "src/a.css:10",
      "src/b.ts:1",
      "src/b.ts:2",
      "src/b.ts:2",
    ]);
    const good = app({
      "src/a.css":
        '.main {\n  color: var(--ink);\n}\n.button.wide {\n  width: 100%;\n}\n.mine .button {\n  margin-left: auto;\n}\n.big {\n  --figures: "Even Serif", var(--serif);\n}',
      "tools/contrast.ts": 'export const black = "#000000";',
    });
    expect(found(good, 4)).toEqual([]);
    const excuse = app({ "src/a.css": ".button { /* petal: printed pages */\n  margin: 0;\n}" });
    expect(found(excuse, 4)).toEqual([]);
    expect(excepted(excuse)).toEqual(["src/a.css:1"]);
  });

  it("5: pages written by code", () => {
    const good = {
      "server.js":
        'const a = text.includes("<style>");\n// <button>\nconst b = "<p style=\'font-family: inherit\'>";\nconst c = "<buttons>";',
    };
    expect(found(good, 5)).toEqual([]);
    const excuse = { "server.js": 'const mail = "<style>p {}</style>"; // petal: mail cannot load our styles' };
    expect(found(excuse, 5)).toEqual([]);
    expect(excepted(excuse)).toEqual(["server.js:1"]);
  });

  it("6: what nothing uses", () => {
    const bad = {
      "index.html": PAGE,
      "src/main.tsx": 'import "./app.css";\nexport const a = <p className="used" />;',
      "src/app.css": ".used {\n  margin: 0;\n}\n.gone {\n  margin: 0;\n}",
      "src/old.ts": "export const a = 1;",
      "package.json": '{\n  "dependencies": {\n    "@fontsource/courier-prime": "5.3.1"\n  }\n}',
    };
    expect(found(bad, 6)).toEqual([
      "package.json:3 a package only the old kit needed (@fontsource/courier-prime)",
      "src/app.css:4 a style for .gone, which appears nowhere",
      "src/old.ts:1 no page reaches this file",
    ]);
    const good = {
      "index.html": PAGE,
      "src/main.tsx":
        // biome-ignore lint/suspicious/noTemplateCurlyInString: a file of the made-up product
        'import "./app.css";\nimport("./pages/" + name);\nconst p = import(`./pages/${name}`);\nexport const a = <p className={`tag-${kind}`} />;',
      "src/app.css": ".tag-red {\n  margin: 0;\n}\n.used-by-library .inner,\n.tag-blue {\n  margin: 0;\n}",
      "src/x.ts": 'export const name = "used-by-library";',
      "src/pages/one.ts": "export const a = 1;",
      "src/shared.ts": "export const a = 1;",
      "server.js": 'import "./src/shared.ts";\nimport "./src/x.ts";',
    };
    expect(found(good, 6)).toEqual([]);
    // With no page to start from, nothing can be said.
    expect(found({ "src/lib.ts": "export const a = 1;" }, 6)).toEqual([]);
    const excuse = { ...bad, "src/old.ts": "// petal: run by hand\nexport const a = 1;" };
    expect(found(excuse, 6)).not.toContain("src/old.ts:1 no page reaches this file");
    expect(excepted(excuse)).toEqual(["src/old.ts:1"]);
  });

  it("7: notes and tests that point at the old kit", () => {
    const bad = {
      "docs/notes.md": "Buttons are in src/ui/Button.\nColors: `design/tokens.css`.",
      "tests/a.spec.ts": 'import { problems } from "../tests/design-rules";',
    };
    expect(found(bad, 7)).toEqual([
      "docs/notes.md:1 sends people to src/ui/Button, which is gone",
      "docs/notes.md:2 sends people to design/tokens.css, which is gone",
      "tests/a.spec.ts:1 sends people to tests/design-rules, which is gone",
    ]);
    const good = {
      "docs/notes.md":
        "See node_modules/petal/design/check.mjs, petal/tokens.css and tests/design-pages.json.\nsrc/ui/Chart",
      // A file of the product's own that took the old name is not the old kit.
      "docs/own.md": "Charts: src/ui/Button.tsx",
      "src/ui/Button.tsx": "export const Chart = 1;",
    };
    expect(found(good, 7)).toEqual([]);
    const excuse = { "docs/notes.md": "It was src/ui/Button. <!-- petal: history -->" };
    expect(found(excuse, 7)).toEqual([]);
    expect(excepted(excuse)).toEqual(["docs/notes.md:1"]);
  });

  it("8: the library is there and unused", () => {
    const has = (files) => ({ "package.json": INSTALLED, "petal-1.2.3.tgz": "", ...files });
    expect(found(has({ "index.html": PAGE, "src/main.tsx": "export const a = 1;" }), 8)).toEqual([
      "index.html:1 the product has Petal and imports nothing from it",
    ]);
    expect(found(has({ "index.html": PAGE, "src/main.tsx": 'import "petal/base.css";' }), 8)).toEqual([]);
    expect(found({ "index.html": PAGE }, 8)).toEqual([]);
    const excuse = has({ "index.html": "<!doctype html> <!-- petal: moving over next week -->" });
    expect(found(excuse, 8)).toEqual([]);
    expect(excepted(excuse)).toEqual(["index.html:1"]);
  });

  it("9: a copy in vendor/petal came back", () => {
    const copy = { copy: true };
    expect(found({ "package.json": INSTALLED, "petal-1.2.3.tgz": "" }, 9, copy)).toEqual([
      "package.json:1 vendor/petal is left over, though petal is in package.json",
    ]);
    expect(found({ "package.json": "{}" }, 9, copy)).toEqual([
      "package.json:1 vendor/petal is left over, and Petal is a package now",
    ]);
    // Without a package.json there is no file to name, and nothing breaks.
    expect(found({ "index.html": PAGE }, 9, copy)).toEqual([]);
  });

  it("says so when an exception has no reason", () => {
    expect(found({ "src/a.ts": "export const a = 1; // petal:" }, 0)).toEqual([
      "src/a.ts:1 an exception without a reason",
    ]);
    const bare = app({ "src/a.tsx": "export const a = <dialog />; /* petal: */" });
    expect(found(bare, 3)).toHaveLength(1);
  });

  it("gives the same as data, for the folders asked", () => {
    const root = product({ "a/x.tsx": "export const a = <dialog />;", "b/y.tsx": "export const b = <dialog />;" });
    const script = join(petal, "design/drift.mjs");
    const run = spawnSync(process.execPath, [script, "--json", "a"], { cwd: root, encoding: "utf8" });
    expect(run.status).toBe(1);
    expect(JSON.parse(run.stdout)).toEqual({
      findings: [{ file: "a/x.tsx", line: 1, rule: 3, what: "a plain <dialog>", use: "Dialog from petal/ui" }],
      exceptions: [],
    });
  });
});

test("drift: a comment alone on line 1 excuses the whole file", () => {
  const faults =
    "export const a = <dialog />;\nexport const b = <select />;\nexport function Button() {\n  return <b />;\n}";
  const forms = {
    "src/a.tsx": `// petal: a viewer of its own\n${faults}`,
    "src/b.tsx": `/* petal: a viewer of its own */\n${faults}`,
    "src/c.css": "/* petal: a viewer of its own */\n.button {\n  margin: 0;\n}\n:root {\n  --ink: black;\n}",
    "src/d.js": `#!/usr/bin/env node\n// petal: a viewer of its own\nexport const d = "<style></style>";`,
    "tools/e.py": '# petal: a viewer of its own\nPAGE = "<button>Send</button>"',
    "f.html": "<!-- petal: a viewer of its own -->\n<style></style>",
  };
  const { findings, exceptions } = drift(product(app(forms)));
  expect(findings).toEqual([]);
  expect(exceptions.map((e) => `${e.file}:${e.line} ${e.covers}`)).toEqual([
    "f.html:1 1",
    "src/a.tsx:1 3",
    "src/b.tsx:1 3",
    "src/c.css:1 3",
    "src/d.js:1 1",
    "tools/e.py:1 1",
  ]);
  expect(exceptions[1]).toEqual({ file: "src/a.tsx", line: 1, reason: "a viewer of its own", covers: 3 });

  // A line with its own comment is listed for itself; other files are not covered.
  const root = product(
    app({
      "src/a.tsx": "// petal: viewer\nexport const a = <dialog />;\nexport const b = <select />; // petal: native",
      "src/b.tsx": "export const c = <dialog />;",
      "src/c.tsx": "// petal: nothing to cover\nexport const d = 1;",
    }),
  );
  const run = spawnSync(process.execPath, [join(petal, "design/drift.mjs")], { cwd: root, encoding: "utf8" });
  expect(run.stdout).toBe(
    "src/b.tsx:1: a plain <dialog>. Use: Dialog from petal/ui.\n" +
      "exception src/a.tsx:1: viewer (covers 1 finding)\n" +
      "exception src/a.tsx:3: native\n" +
      "1 findings, 2 exceptions\n",
  );
});

test("drift: a comment behind code on line 1 excuses only that line", () => {
  const rest = "\nexport const b = <select />;";
  const files = app({
    "src/a.tsx": `export const a = <dialog />; // petal: viewer${rest}`,
    "src/b.tsx": `export const a = <dialog />; /* petal: viewer */${rest}`,
    "src/c.tsx": `/* petal: viewer */ export const a = <dialog />; /* the rest */${rest}`,
    "src/d.tsx": `// The viewer. // petal: viewer${rest}`,
    "src/e.tsx": `export const a = 1;\n// petal: viewer${rest}`,
    "src/f.tsx": `// petal:${rest}`,
    "src/g.tsx": `// petal: viewer${rest}\n// petal:`,
  });
  expect(found(files, 3).map((f) => f.split(" ")[0])).toEqual(
    ["a", "b", "c", "d"].map((n) => `src/${n}.tsx:2`).concat("src/e.tsx:3", "src/f.tsx:2"),
  );
  expect(found(files, 0).map((f) => f.split(" ")[0])).toEqual(["src/f.tsx:1", "src/g.tsx:3"]);
});

test("drift: pages behind a typed import.meta.glob are in use", () => {
  const calls = [
    'import.meta.glob<Page>("./a/*/index.tsx")',
    'import.meta.glob<Record<string, Page>>("./b/*.tsx")',
    'import.meta.glob<{ default: () => void }>("./c/*.tsx", { eager: true })',
    'import.meta.glob<{\n  default: Map<string, () => Page>;\n  title: ">";\n}>(\n  "./d/*.tsx",\n)',
    'import.meta.glob<Page>([\n  "./e/*.tsx", // the first "one\n  "!./skipped/*.tsx",\n  \'./f/*.tsx\',\n  // "./unused/*.tsx"\n])',
    'import.meta.glob(["./g/*.tsx", "/src/h/*.tsx", "@/i/*.tsx"])',
  ];
  const pages = ["a/x/index", "b/x", "c/x", "d/x", "e/x", "f/x", "g/x", "h/x", "i/x", "skipped/x", "unused/x"];
  const files = {
    "index.html": PAGE,
    "src/main.tsx": calls.map((call, i) => `export const p${i} = ${call};`).join("\n"),
    ...Object.fromEntries(pages.map((p) => [`src/${p}.tsx`, "export default 1;"])),
  };
  expect(found(files, 6)).toEqual([
    "src/skipped/x.tsx:1 no page reaches this file",
    "src/unused/x.tsx:1 no page reaches this file",
  ]);
});

test("drift: a plain button or text box that Petal can now replace is found", () => {
  const file = (lines) => app({ "src/a.tsx": `export const a = (\n  <form>\n${lines.join("\n")}\n  </form>\n);` });
  const lines = (files) => found(files, 3).map((f) => f.replace("src/a.tsx:", ""));
  const bad = [
    "<button aria-expanded={open}>More</button>",
    '<button aria-controls="list">List</button>',
    "<button ref={opener}>Open</button>",
    "<button onKeyDown={key}>Move</button>",
    '<button type="submit" ref={send}>Save</button>',
    '<input type="submit" value="Save" onKeyDown={key} />',
    "<input ref={name} />",
    '<input type="number" ref={sum} />',
    "<textarea ref={words} />",
  ];
  expect(lines(file(bad))).toEqual([
    "3 a plain <button>",
    "4 a plain <button>",
    "5 a plain <button>",
    "6 a plain <button>",
    "7 a plain submit <button>",
    "8 a plain submit <input>",
    "9 a plain text <input>",
    "10 a plain number <input>",
    "11 a plain <textarea>",
  ]);
  // What Petal still has no part for, also beside what it now has.
  const good = [
    '<button aria-haspopup="menu" aria-expanded={open}>Menu</button>',
    '<button popovertarget="tip" ref={opener}>Tip</button>',
    "<button draggable onKeyDown={key}>Card</button>",
    "<button onPointerDown={hold}>Hold</button>",
    "<button onMouseEnter={show}>Show</button>",
    "<button onTouchStart={show}>Show</button>",
    "<button onDragOver={drop}>Drop</button>",
    "<button onKeyUp={release}>Talk</button>",
    '<button type="reset" ref={clear}>Clear</button>',
    '<button type="submit" name="how" value="draft" ref={send}>Draft</button>',
    '<button type="submit" form="other" aria-expanded={open}>Save</button>',
    "<input readOnly ref={link} />",
    '<input list="names" ref={name} />',
    "<input multiple ref={name} />",
    '<input type="file" ref={picker} />',
    '<input type="checkbox" ref={tick} />',
    "<textarea readOnly ref={words} />",
    "<select ref={pick} />",
  ];
  expect(lines(file(good))).toEqual([]);
  // A length limit or a hidden name is no reason to keep a box of one's own.
  const boxes = [
    "<input maxLength={3} />",
    '<input aria-label="Ticket letters" />',
    '<input type="search" maxlength="3" aria-label="Find" />',
    "<textarea maxLength={200} aria-label={name} />",
    '<input type="number" maxLength={3} />',
  ];
  expect(
    drift(product(file(boxes)))
      .findings.filter((f) => f.rule === 3)
      .map((f) => `${f.what}: ${f.use}`),
  ).toEqual([
    "a plain text <input>: Field with maxLength from petal/ui",
    "a plain text <input>: Field with labelUnseen from petal/ui",
    "a plain search <input>: Field with maxLength and labelUnseen from petal/ui",
    "a plain <textarea>: Field with long and maxLength and labelUnseen from petal/ui",
    "a plain number <input>: Field from petal/ui",
  ]);
});

test("drift: petal named by the address of its GitHub release passes", () => {
  const said = (petal) => found({ "package.json": JSON.stringify({ dependencies: { petal } }, null, 2) }, 9);
  const releases = "https://github.com/some-owner/petal/releases/download";
  for (const version of ["1.2.3", "1.2.3-rc.1"])
    expect(said(`${releases}/v${version}/petal-${version}.tgz`), version).toEqual([]);
  for (const spec of [
    `${releases}/v1.2.3/petal-1.2.4.tgz`,
    `${releases}/latest/petal-1.2.3.tgz`,
    `${releases}/v1.2.3/petal-1.2.3.tgz?x=1`,
    "http://github.com/some-owner/petal/releases/download/v1.2.3/petal-1.2.3.tgz",
    "https://example.com/some-owner/petal/releases/download/v1.2.3/petal-1.2.3.tgz",
    "https://github.com/some-owner/other/releases/download/v1.2.3/petal-1.2.3.tgz",
  ])
    expect(said(spec), spec).toHaveLength(1);
});

test("drift: petal named by anything but its packed file is found", () => {
  const said = (petal, files = {}, kind = "dependencies") =>
    found({ "package.json": JSON.stringify({ [kind]: { petal } }, null, 2), ...files }, 9);
  const file = { "petal-1.2.3.tgz": "" };
  for (const spec of ["1.2.3", "^1.2.3", "latest", "npm:petal@1.2.3", "file:../petal", "file:petal-1.2.3.tgz"])
    expect(said(spec), spec).toEqual([
      expect.stringMatching(/^package\.json:3 .*another package from npm's registry$/),
    ]);
  expect(said("1.2.3", file)).toHaveLength(1);
  expect(said("1.2.3", file, "devDependencies")).toHaveLength(1);
  expect(said("*", {}, "peerDependencies")).toHaveLength(1);
  expect(said("file:petal-1.2.3.tgz", file)).toEqual([]);
  expect(said("file:./petal-1.2.3.tgz", file)).toEqual([]);
  expect(said("file:petal-1.2.3.tgz", { ...file, "petal-1.2.2.tgz": "" })).toEqual([
    "package.json:3 more than one packed Petal lies here (petal-1.2.2.tgz, petal-1.2.3.tgz)",
  ]);
});

it("an unrelated function called moved is no finding, a copy of Petal's moved or useMatches is", () => {
  const unrelated = app({
    "src/a.ts": "const moved = (e) => Math.abs(e.movementX) > 4;\nexport const drop = (l) => l.splice(0, 1);\n",
  });
  expect(found(unrelated, 1)).toEqual([]);
  const own = app({
    "src/a.ts": `export function moved(list, from, to) {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
`,
    "src/b.ts": "export const moved = (list, from, to) => list.toSpliced(from, 1).toSpliced(to, 0, list[from]);\n",
    "src/c.ts": "export function useMatches(query) {\n  return matchMedia(query).matches;\n}\n",
  });
  expect(found(own, 1)).toEqual([
    "src/a.ts:1 its own moved",
    "src/b.ts:1 its own moved",
    "src/c.ts:1 its own useMatches",
  ]);
});
