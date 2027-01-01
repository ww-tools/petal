import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { check } from "../petal/design/check.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const made = [];
afterEach(() => {
  for (const root of made.splice(0)) rmSync(root, { recursive: true, force: true });
});

function product(files) {
  const root = mkdtempSync(join(tmpdir(), "design-"));
  made.push(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
const found = (path, text) => check(product({ [path]: text })).map((f) => `${f.file}:${f.line} ${f.rule}`);

const bad = {
  color: [
    ["src/a.css", "a {\n  color: #fff;\n}", 2],
    ["src/a.css", "a { background: oklch(50% 0.1 20); }", 1],
    ["src/a.css", "a { border: 1px solid Red; }", 1],
    ["src/a.css", "a {\n  background-image:\n    repeating-conic-gradient(var(--ink), var(--soft));\n}", 3],
    ["src/a.css", "a { box-shadow: 0 1px 2px var(--ink); }", 1],
    ["src/a.css", "a { filter: drop-shadow(0 0 1px var(--ink)); }", 1],
    ["src/a.tsx", 'const a = <p style={{ textShadow: "0 0 2px var(--ink)" }} />;', 1],
    ["src/a.tsx", 'const a = <path fill="red" />;', 1],
    ["src/a.tsx", 'const a = <p style={{ color: on ? "var(--ink)" : "white" }} />;', 1],
    ["src/a.ts", 'export const brand = "#a0b1c2";', 1],
    ["src/a.ts", 'el.style.background = "hsl(1 2% 3%)";', 1],
    ["index.html", '<body style="color: black"></body>', 1],
  ],
  spacing: [
    ["src/a.css", "a { margin-top: 13px; }", 1],
    ["src/a.css", "a {\n  padding:\n    var(--s1)\n    7px;\n}", 4],
    ["src/a.css", ":root { --mine: 13px; }\na { gap: var(--mine); }", 2],
    ["src/a.css", "a { margin: calc(var(--s1) + 3px); }", 1],
    ["src/a.tsx", "const a = <p style={{ marginLeft: 4 }} />;", 1],
    ["src/a.tsx", 'const a = <p style={{ rowGap: wide ? "var(--s2)" : "3px" }} />;', 1],
    ["src/a.ts", 'el.style.paddingTop = "5px";', 1],
    ["src/a.ts", 'el.style.setProperty("padding", "5px");', 1],
  ],
  radius: [
    ["src/a.css", "a { border-top-left-radius: 8px; }", 1],
    ["src/a.tsx", "const a = <p style={{ borderRadius: 12 }} />;", 1],
  ],
  "font-size": [
    ["src/a.css", "a { font-size: 13px; }", 1],
    ["src/a.tsx", 'const a = <text fontSize="13">x</text>;', 1],
    ["src/a.tsx", "const a = <text fontSize={13}>x</text>;", 1],
  ],
  "font-family": [
    ["src/a.css", "a { font-family: var(--sans), serif; }", 1],
    ["src/a.css", "a { font: 700 1rem Arial; }", 1],
    ["src/a.ts", 'el.style.fontFamily = "Arial";', 1],
  ],
  "left-border": [
    ["src/a.css", "a { border-left: 3px solid var(--line); }", 1],
    ["src/a.css", "a { border-inline-start: 2px solid; }", 1],
    ["src/a.tsx", 'const a = <p style={{ borderLeftColor: "var(--need)" }} />;', 1],
  ],
  uppercase: [
    ["src/a.css", "a { text-transform: uppercase; }", 1],
    ["src/a.tsx", 'const a = <p style={{ textTransform: "uppercase" }} />;', 1],
  ],
  sparkle: [
    ["src/a.tsx", "const a = <p>New ✨</p>;", 1],
    ["src/a.tsx", "const a = <p>&#x2728;</p>;", 1],
    ["src/a.ts", 'const a = "\\u2726";', 1],
    ["src/a.tsx", 'import { Sparkles } from "icons";', 1],
    ["src/a.tsx", "const a = <IconSparkle />;", 1],
    ["src/a.css", ".sparkle { color: var(--ink); }", 1],
    ["public/sparkles.svg", "<svg/>", 1],
  ],
  "button-label": [
    ["src/a.tsx", "const a = <button>Submit</button>;", 1],
    ["src/a.tsx", "const a = (\n  <Button onPress={() => go(1 > 0)}>\n    OK!\n  </Button>\n);", 3],
    ["src/a.tsx", 'const a = <button>{busy ? "Saving" : "Submit"}</button>;', 1],
    ["src/a.tsx", "const a = (\n  <button>\n    <Icon /> Ok\n  </button>\n);", 3],
    ["src/a.tsx", 'const a = <Button label="ok" onPress={go}>x</Button>;', 1],
    ["src/a.tsx", 'const a = <input type="submit" />;', 1],
    ["index.html", '<input type="button" value="OK">', 1],
    ["src/a.tsx", 'const a = <Confirm name="Delete" sure="OK" onYes={go} />;', 1],
    ["src/a.tsx", 'const a = <Menu name="Submit" label="x" items={[]} />;', 1],
    ["src/a.tsx", 'const a = <Menu name="More" items={[{ name: "OK", act }]} />;', 1],
    ["src/a.tsx", 'const all = [{ name: "Submit", act }];\nconst a = <Menu name="More" items={all} />;', 1],
  ],
};

for (const [rule, cases] of Object.entries(bad)) {
  describe(rule, () => {
    it.each(cases)("%s: %j", (path, text, line) => {
      expect(found(path, text)).toContain(`${path}:${line} ${rule}`);
    });
  });
}

it("colors written out in an .svg file are allowed", () => {
  for (const text of [
    '<svg>\n<rect fill="#000"/>\n</svg>',
    '<svg><rect fill="red" stroke="rgb(0 0 0)"/></svg>',
    '<svg><rect style="fill: #9e2c55; stroke: white"/></svg>',
    "<svg>\n<style>\n  rect { fill: oklch(50% 0.1 20); stroke: Black; }\n</style>\n<rect/>\n</svg>",
  ])
    expect(found("public/a.svg", text)).toEqual([]);
});

it("an .svg file is still held to the other rules, and a drawing in code to the colors", () => {
  for (const [text, rule] of [
    ['<svg><text font-size="13">x</text></svg>', "font-size"],
    ['<svg><text font-family="Arial">x</text></svg>', "font-family"],
    ['<svg><rect style="fill: linear-gradient(#000, #fff)"/></svg>', "color"],
    ['<svg><rect style="filter: drop-shadow(0 0 1px #000)"/></svg>', "color"],
    ["<svg><style>rect { box-shadow: 0 0 1px #000; }</style></svg>", "color"],
    ["<svg><text>\u2728</text></svg>", "sparkle"],
    ["<svg><button>Submit</button></svg>", "button-label"],
  ])
    expect(found("public/a.svg", text)).toEqual([`public/a.svg:1 ${rule}`]);
  expect(found("public/sparkles.svg", '<svg><rect fill="#000"/></svg>')).toEqual(["public/sparkles.svg:1 sparkle"]);
  const drawn = 'const a = (\n  <svg>\n    <rect fill="#000"/>\n  </svg>\n);';
  expect(found("src/a.tsx", drawn)).toEqual(["src/a.tsx:3 color"]);
});

describe("what passes", () => {
  it.each([
    ["src/a.css", "a { color: currentColor; background: transparent; box-shadow: none; border-color: inherit; }"],
    ["src/a.css", "#add:hover { color: var(--ink); white-space: nowrap; }"],
    [
      "src/a.css",
      "a { margin: 0 auto -12px calc(-1 * var(--s1)); padding: max(var(--s2), env(safe-area-inset-top)); }",
    ],
    ["src/a.css", "a { gap: clamp(var(--s1), var(--s2), 48px) !important; border-radius: 50%; }"],
    ["src/a.css", "a { font: inherit; font-size: var(--small); font-family: var(--mono); }"],
    [
      "src/a.css",
      "a { border-left: var(--light-rule); border-inline-start: 0; }\nb { border-left: 1px solid var(--rule-2); }",
    ],
    ["src/a.css", "/* color: red; margin: 3px; ✨ */"],
    ["src/a.tsx", "// color: #fff ✨\nconst a = <p>{/* <button>OK</button> */}</p>;"],
    ["src/a.tsx", 'const a = <a href="#add">Status: red, see http://x.test // it\'s #123</a>;'],
    ["src/a.tsx", "interface P { gap: number; color?: string }\nconst gap = 4;\nconst s = { marginTop: gap * 2 };"],
    // biome-ignore lint/suspicious/noTemplateCurlyInString: the fixture is source text with a placeholder
    ["src/a.tsx", "const a = <p style={{ height: 13, padding: 0, margin: `${x}px`, gap: sizes[2] }} />;"],
    ["src/a.tsx", 'const a = <p style={{ margin: "var(--s1) auto", fontSize: "var(--head)" }} />;'],
    ["src/a.tsx", 'const a = <button onClick={() => send("ok")}>Add expense</button>;'],
    ["src/a.tsx", 'const a = <button>{state === "ok" ? "Send again" : "OK, send it"}</button>;'],
    ["src/a.test.tsx", "const a = <button>OK</button>;"],
  ])("%s: %j", (path, text) => {
    expect(found(path, text)).toEqual([]);
  });

  it("the untouched template", () => {
    expect(check(join(here, ".."), ["petal", "src", "index.html"])).toEqual([]);
  });
});

describe("font", () => {
  it("words like font: inside a message or PDF code are not taken for a style", () => {
    const message = "throw new Error(`signature font: ${status}`);\n";
    const rest = 'const a = "one";\nconst b = `two ${a}`;\n'.repeat(30);
    expect(found("src/a.ts", message + rest)).toEqual([]);
    const pdf = 'page.use({ font: "F1", size: 12 });\nconst o = { font: "Helvetica" };\ndraw(t, { font: bold });';
    expect(found("src/pdf.ts", pdf)).toEqual([]);
  });

  it("a wrong font in a real style is still found, in a short message", () => {
    for (const text of [
      'const a = <p style={{ font: "700 13px Arial" }} />;',
      'const a = <p style={{ font: "Arial" }} />;',
      'const a = <p style={on ? { font: "Arial" } : undefined} />;',
      'const s: CSSProperties = { font: "Arial" };',
      'const s: Record<string, React.CSSProperties> = { head: { font: "Arial" } };',
      'const s = { font: "Arial" } as CSSProperties;',
      'const s = { font: "Arial" } satisfies CSSProperties;',
      'const s = useMemo<CSSProperties>(() => ({ font: "Arial" }), []);',
      'Object.assign(el.style, { font: "Arial" });',
      'el.style.font = "Arial";',
      "const t = { font: `${size}px Arial` };",
    ])
      expect(found("src/a.tsx", text), text).toContain("src/a.tsx:1 font-family");
    // A comment, however long, hides neither the property nor what makes its object a style.
    const note = `/* ${"why ".repeat(100)}*/`;
    for (const text of [
      `const a = <p style={${note} { font: "Arial" }} />;`,
      `const s: CSSProperties = ${note} { ${note} font: "Arial" };`,
      `const s = { font: "Arial" } ${note} as CSSProperties;`,
      `Object.assign(el.style, ${note} { font: "Arial" });`,
    ])
      expect(found("src/a.tsx", text), text).toEqual(["src/a.tsx:1 font-family"]);
    const comment = "  // The card keeps its own room here.\n".repeat(8);
    const card = `const card = {\n  display: "grid",\n${comment}  padding: 7,\n};`;
    expect(found("src/a.ts", card)).toEqual(["src/a.ts:11 spacing"]);
    const long = `el.style.fontFamily = "${"Arial ".repeat(500)}";\nexport const c = "rgb(0 0 0) ${"y".repeat(2000)}";`;
    const findings = check(product({ "src/a.ts": long }));
    expect(findings.length).toBeGreaterThan(1);
    for (const { text } of findings) expect(text.length).toBeLessThan(250);
  });
});

describe("strings", () => {
  it.each([
    "const f = (font: string) => font;",
    'function f(a: number, padding: number = 7, color: "red" | "blue" = "red") {}',
    'function f(font = "Helvetica") {}',
    'const a = "the padding: 7px is text";',
    "const a = <p>the padding: 7px is text</p>;",
    "const a = `${`font: ${x}`} // margin: 3px`;",
    'log("el.style.color = red");',
    'const a = `<p style="padding: ${n}px">`;',
    "const a = <p>Three sizes, padding: 7px and more</p>;",
    "const a = <T,>(padding: number = 7, b: T) => b;",
    'log(`set <b> fill="red"`);',
  ])("is no style: %j", (text) => {
    expect(found("src/a.tsx", text)).toEqual([]);
  });

  it.each([
    "const a = `${render({ padding: 7 })}`;",
    'const a = `a ${`b ${el.style.setProperty("padding", "7px")}`}`;',
    'const s = { padding: `${on ? "7px" : 0} 0` };',
    'const s = { "padding": 7 };',
    "const a = '<p style=\"padding: 7px\">';",
    'el.style.cssText = "top: 0;" + "padding: 7px";',
    'const a = <p style={on ? "padding: 7px" : ""} />;',
    "const a = <style>{`a { padding: 7px }`}</style>;",
    'el.setAttribute("style", `padding: 7px; margin: ${n}px`);',
    "const q = /`/;\nconst s = { padding: 7 };",
    // A quote in a regex, wherever a regex may stand, opens no string.
    "const q = (l) => /^[\"'`]/.test(l);\nconst s = { padding: 7 };\nconst t = `a`;",
    "if (a) /`/.test(b);\nconst s = { padding: 7 };\nconst t = `a`;",
    "function f() {}\n/`/.test(b);\nconst s = { padding: 7 };\nconst t = `a`;",
    "const q = a || typeof /'/, s = { padding: 7, b: '' };",
    "const q = [a / 2, `b`, c++ / 2, d! / 2, { padding: 7 }, `/`];",
    "const s = { a: x.some((s) => /\\(/.test(s)), padding: 7 };",
    "const s = { a: x.some((s) => /[)`]/.test(s)), padding: 7 };\nconst t = `a`;",
    // Nor does one in the text between tags.
    "const a = <p>{a}'s list, <b style={{ padding: 7 }}>shared</b> with {b}'s family</p>;",
    "const a = <p>{a}'s <b style={{ padding: 7 }}>{on ? 'x' : 'y'}</b></p>;",
    "const a = <p>` // it's (<b style={{ padding: 7 }} /> `</p>;",
    "const a = <List<string> of={b}>'<b style={{ padding: 7 }} />'</List>;",
    "const f = <T,>(a: T) => a;\nconst a = <>{b}'s <b style={{ padding: 7 }} />'</>;",
    'const a = <p title="a \\" style={{ padding: 7 }} id="b" />;',
    // Code that does not come out even is read in full.
    "const a = `;\nconst s = { padding: 7 };",
    "const a = (;\nconst s = { padding: 7 };",
  ])("still found: %j", (text) => {
    expect(found("src/a.tsx", text).map((f) => f.split(" ")[1])).toEqual(["spacing"]);
  });
});

it("a style in markup written as text is still found", () => {
  expect(found("src/a.ts", "const a = '<rect fill=\"red\"/>';")).toEqual(["src/a.ts:1 color"]);
});

describe("exceptions", () => {
  it.each([
    ["src/a.css", "a { padding: 26px; /* design: room for the arrow */ }"],
    ["src/a.ts", 'el.style.color = "red"; // design: a sample of the color'],
    ["src/a.tsx", "const a = <button>OK</button>; {/* design: quoting another program */}"],
    ["index.html", '<body style="color: red"> <!-- design: before the styles load -->'],
  ])("with a reason: %s", (path, text) => {
    expect(found(path, text)).toEqual([]);
  });

  it.each([
    "a { padding: 26px; /* design: */ }",
    "a { padding: 26px; /* room for the arrow */ }",
    "/* design: on another line */\na { padding: 26px; }",
    'a { padding: 26px; content: "/* design: not a comment */"; }',
  ])("not without a reason on the line: %j", (text) => {
    expect(found("src/a.css", text)).toHaveLength(1);
  });
});

describe("command line", () => {
  const run = (root, ...folders) =>
    spawnSync(process.execPath, [join(here, "../petal/design/check.mjs"), ...folders], { cwd: root, encoding: "utf8" });

  it("looks at the folders it is given", () => {
    const root = product({
      "src/a.css": "a { color: red; }",
      "app/b.tsx": 'const b = <p style={{ color: "red" }} />;',
    });
    expect(run(root, "app").stdout).toMatch(/^app\/b\.tsx:1: rule color: /);
    expect(run(root, "app").stdout).not.toContain("src/");
  });

  it("leaves the installed Petal out", () => {
    const root = product({
      "node_modules/petal/a.css": "a { color: red; }",
      "vendor/petal/a.css": "a { color: red; }",
    });
    expect(check(root, ["."]).map((f) => f.file)).toEqual(["vendor/petal/a.css"]);
  });

  it("says when a folder it is given is not there", () => {
    expect(run(product({}), "nowhere").status).not.toBe(0);
  });

  it("exits 1 and names file, line and rule", () => {
    const result = run(product({ "src/a.css": "\na { color: red; }" }));
    expect(result.status).toBe(1);
    expect(result.stdout).toMatch(/^src\/a\.css:2: rule color: /);
  });

  it("exits 0 when clean", () => {
    const result = run(product({ "src/a.css": "a { color: var(--ink); }" }));
    expect([result.status, result.stdout]).toEqual([0, ""]);
  });
});
