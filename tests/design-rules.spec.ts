// Each browser rule, shown to fail on a bad example.
import { readFileSync } from "node:fs";
import {
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  expect,
  type Page,
  test,
} from "@playwright/test";
import { designTests } from "../petal/design/design.spec";
import { problems } from "../petal/design/rules";

const html = (body: string) => `<!doctype html><html lang="en"><head><style>
  body { margin: 0; background: #fff; color: #000; font: 16px sans-serif }
  button, input, select { height: 44px; font: inherit }
</style></head><body>${body}</body></html>`;

const bad: [rule: string, example: string, body: string][] = [
  ["sideways-scroll", "a page wider than the window", '<div style="width: 3000px">wide</div>'],
  ["sideways-scroll", "a part that scrolls", '<div style="overflow: auto"><div style="width: 3000px">w</div></div>'],
  ["clipped-text", "a button too narrow", '<button style="width: 40px; overflow: hidden">Add an expense</button>'],
  ["clipped-text", "words that stick out", '<button style="width: 40px; white-space: nowrap">Add an expense</button>'],
  ["clipped-text", "a cut placeholder", '<input aria-label="Name" style="width: 60px" placeholder="Your whole name">'],
  ["control-height", "a low button", '<button style="height: 40px">Add</button>'],
  ["control-height", "a low link", '<nav><a href="/">Home</a></nav>'],
  ["accessible-name", "an unnamed button", '<button style="width: 44px"></button>'],
  ["accessible-name", "an unnamed field", "<input>"],
  ["accessible-name", "words kept from screen readers", '<button><span aria-hidden="true">Add</span></button>'],
  ["accessible-name", "a blank aria-label", '<button aria-label=" " style="width: 44px"></button>'],
  ["accessible-name", "a label without words", '<label><input type="checkbox"></label>'],
  ["accessible-name", "words that are a value, not a name", '<div role="textbox" style="height: 44px">Ada</div>'],
  ["contrast", "pale words", '<p style="color: #999">Hard to read</p>'],
  ["contrast", "a pale placeholder", '<style>::placeholder { color: #ccc }</style><input placeholder="Name">'],
  ["one-main-button", "two main buttons", '<button class="button main">Add</button><button class="main">Save</button>'],
  ["dialog-in-dialog", "a dialog inside a dialog", "<dialog open><dialog open>Sure?</dialog></dialog>"],
  ["console-error", "an error in the console", '<script>console.error("broken")</script>'],
  ["console-error", "an error that is not caught", '<script>throw new Error("broken")</script>'],
];

for (const [rule, example, body] of bad) {
  test(`design rule ${rule} fails on ${example}`, async ({ page }) => {
    const found = await problems(expect, page, () => page.setContent(html(body)));
    expect(found.join("\n")).toContain(`rule ${rule}:`);
  });
}

test("design rules pass a good example", async ({ page }) => {
  const body = `<main><h1>Expenses</h1><p>Read <a href="/">the notes</a> first.</p>
    <label>Name <input></label> <label style="display: flex; height: 44px"><input type="checkbox">Paid</label>
    <button class="button main">Add expense</button></main>`;
  expect(await problems(expect, page, () => page.setContent(html(body)))).toEqual([]);
});

test("design rules take .unseen words as hidden also where they are tilted", async ({ page }) => {
  const style = readFileSync("petal/base.css", "utf8").match(/^\.unseen \{[^}]*\}/m)?.[0];
  const words = '<span class="unseen">Ace of spades, the first card in your hand</span>';
  // As in a fanned hand of cards: the box of 1 px then measures about 1.07 px on screen.
  const card = `<button style="position: relative; width: 60px">A ${words}</button>`;
  const hand = `<style>${style}</style><div style="transform: rotate(4deg); width: 200px">${card}</div>`;
  expect(await looked(page, hand)).toBe("");
});

// Low, cut off, pale and wide, as the layers over a page of a PDF can be.
const layers = `<div style="overflow: auto"><div style="position: relative; width: 3000px">
  <button style="height: 12px; width: 30px; overflow: hidden; white-space: nowrap">Signature here</button>
  <a href="/">Clause 4</a>
  <p style="color: #ccc">Printed pale</p>
  <input aria-label="Your name" style="height: 14px; color: #ddd" value="Ada">
</div></div>`;
const marked = (inside: string, reason = "the pages of the person's PDF") =>
  `<div data-design-document="${reason}">${inside}</div>`;
type Run = (fixtures: { page: Page }) => Promise<void>;
/** A `test` for designTests that only notes the tests it makes, and what they ask of the browser. */
const runner = (note: (title: string, run: Run) => void, use: (options: BrowserContextOptions) => void = () => {}) =>
  Object.assign(note, { use, describe: Object.assign((group: () => void) => group(), { configure: () => {} }) });

const looked = async (page: Page, body: string) =>
  (await problems(expect, page, () => page.setContent(html(body)))).join("\n");
const leftOut = ["control-height", "clipped-text", "contrast", "sideways-scroll"];

test("design rules leave out a marked document and nothing beside it", async ({ page }) => {
  expect(await looked(page, `<main><h1>Form</h1>${marked(layers)}</main>`)).toBe("");
  // The marked box may be the one that scrolls.
  const scroller = `<div data-design-document="their PDF" style="overflow: auto"><div style="width: 3000px">w</div></div>`;
  expect(await looked(page, scroller)).toBe("");

  const outside = await looked(page, `<main><h1>Form</h1>${marked("<p>Page 1</p>")}${layers}</main>`);
  for (const rule of leftOut) expect(outside).toContain(`rule ${rule}:`);
  const beside = await looked(page, `${marked(layers)}<button style="height: 20px">Save</button>`);
  expect(beside.match(/rule [a-z-]+:/g)).toEqual(["rule control-height:"]);

  const still: [rule: string, body: string][] = [
    ["accessible-name", marked("<input>")],
    ["dialog-in-dialog", marked("<dialog open><dialog open>Sure?</dialog></dialog>")],
    ["one-main-button", marked('<button class="main">Add</button><button class="main">Save</button>')],
    ["sideways-scroll", marked('<div style="width: 3000px">wider than the window</div>')],
    ["console-error", marked('<script>console.error("broken")</script>')],
  ];
  for (const [rule, body] of still) expect(await looked(page, body)).toContain(`rule ${rule}:`);
});

test("design rules let a named frame scroll sideways and judge everything in it", async ({ page }) => {
  const wide = '<div style="width: 3000px">w</div>';
  const frame = (inside: string, name = "the synergy grid") =>
    `<div data-design-sideways="${name}" style="overflow-x: auto">${inside}</div>`;
  expect(await looked(page, `<main><h1>Deck</h1>${frame(wide)}</main>`)).toBe("");

  const inside = await looked(
    page,
    frame(`${wide}<button style="height: 20px">Add</button><p style="color: #ccc">x</p>`),
  );
  expect(inside.match(/rule [a-z-]+:/g)).toEqual(["rule control-height:", "rule contrast:"]);

  const still: [why: string, body: string][] = [
    ["a box beside it", `${frame(wide)}<div style="overflow: auto">${wide}</div>`],
    ["a box inside it", frame(`<div style="overflow: auto; width: 200px">${wide}</div>`)],
    ["a box around the scroller", `<div data-design-sideways="a grid"><div style="overflow: auto">${wide}</div></div>`],
    ["the page", `<div data-design-sideways="a grid">${wide}</div>`],
  ];
  for (const [why, body] of still) expect(await looked(page, body), why).toContain("rule sideways-scroll:");

  const refused: [rule: string, body: string][] = [
    ["sideways-reason", frame(wide, " ")],
    ["sideways-place", `<main data-design-sideways="a grid" style="overflow: auto">${wide}</main>`],
    ["sideways-place", frame(`<h1>Deck</h1>${wide}`)],
  ];
  for (const [rule, body] of refused) {
    const found = await looked(page, body);
    expect(found, body).toContain(`rule ${rule}:`);
    expect(found, body).toContain("rule sideways-scroll:");
  }
});

test("a document mark without a reason or around the whole page is a finding", async ({ page }) => {
  const refused = async (rule: string, body: string): Promise<void> => {
    const found = await looked(page, body);
    expect(found, body).toContain(`rule ${rule}:`);
    // Such a mark leaves nothing out.
    for (const left of leftOut) expect(found, body).toContain(`rule ${left}:`);
  };
  await refused("document-reason", marked(layers, ""));
  await refused("document-reason", marked(layers, "  "));
  await refused("document-reason", `<div data-design-document>${layers}</div>`);
  await refused("document-place", `<main data-design-document="their PDF">${layers}</main>`);
  await refused("document-place", marked(`<h1>Form</h1>${layers}`));
  await refused("document-place", `<h1 data-design-document="their PDF">Form ${layers}</h1>`);
  for (const tag of ["html", "body"]) {
    const whole = html(layers).replace(`<${tag}`, `<${tag} data-design-document="their PDF"`);
    const found = await problems(expect, page, () => page.setContent(whole));
    expect(found.join("\n"), tag).toContain("rule document-place:");
    expect(found.join("\n"), tag).toContain("rule contrast:");
  }
  // A heading inside the document is not the page's.
  expect(await looked(page, `<h1>Form</h1>${marked("<h1>Lease</h1>")}`)).toBe("");
});

test("design rule clipped-text fails on a fixed width at the largest text size", async ({ context }) => {
  // A page at an address of its own, with Petal's text sizes and the look read in the head as DESIGN.md has it.
  const sizes = readFileSync(new URL("../petal/tokens.css", import.meta.url), "utf8");
  const body = `<!doctype html><html lang="en"><head><script>
    const look = JSON.parse(localStorage.getItem("look"));
    if (look?.size) document.documentElement.dataset.size = look.size;
  </script><style>${sizes}
    body { font-family: sans-serif }
    button { height: 44px; width: 110px; white-space: nowrap; font: inherit }
  </style></head><body><button type="button">Add expense</button></body></html>`;
  await context.route("**/fixed-width", (route) => route.fulfill({ contentType: "text/html", body }));

  // The very tests designTests makes for this address, two of them run here.
  const made = new Map<string, (fixtures: { page: Page }) => Promise<void>>();
  const note = (title: string, run: (fixtures: { page: Page }) => Promise<void>): void => void made.set(title, run);
  designTests({ test: runner(note), expect }, ["/fixed-width"]);
  const open = async (title: string): Promise<void> => {
    const run = made.get(title);
    expect(run, title).toBeDefined();
    await run?.({ page: await context.newPage() });
  };

  await open("design: /fixed-width at 390 by day");
  await expect(open("design: /fixed-width at 390 in averia, largest")).rejects.toThrow("rule clipped-text:");
});

/** Answers every address with a page made up here, laid out at the device's width unless `viewport` says not. */
const madeUp =
  (body: (address: string) => string, viewport: (address: string) => boolean = () => true) =>
  (context: BrowserContext) =>
    context.route("**/*", (route) => {
      const name = new URL(route.request().url()).pathname;
      const meta = viewport(name) ? '<meta name="viewport" content="width=device-width, initial-scale=1">' : "";
      const page = html(body(name)).replace("<head>", `<head>${meta}<link rel="icon" href="data:,">`);
      return route.fulfill({ contentType: "text/html", body: page });
    });

/** The touch test designTests makes for each address on a device, run in a context of the kind that test asks for. */
async function onTouch(
  device: "phone" | "tablet",
  browser: Browser,
  addresses: string[],
  serve: (context: BrowserContext) => Promise<unknown>,
) {
  const made = new Map<string, [run: Run, options: BrowserContextOptions]>();
  let asked: BrowserContextOptions = {};
  const note = (title: string, run: Run): void => void made.set(title, [run, asked]);
  const use = (options: BrowserContextOptions): void => {
    asked = options;
  };
  designTests({ test: runner(note, use), expect }, addresses);
  const title = (address: string): string => `design: ${address} on a touch ${device}`;
  const options = made.get(title(addresses[0] ?? ""))?.[1];
  const context = await browser.newContext({ ...options, baseURL: test.info().project.use.baseURL });
  await serve(context);
  return {
    context,
    async open(address: string): Promise<void> {
      const run = made.get(title(address))?.[0];
      expect(run, `no ${device} test for ${address}`).toBeDefined();
      const page = await context.newPage();
      await run?.({ page });
      await page.close();
    },
  };
}

test("The design tests open every listed address as a touch phone and fail for a control under 44 px, field text under 16 px and a bar that covers more than a third of the height.", async ({
  browser,
}) => {
  const bar = (style: string): string => `<div style="position: ${style}; left: 0; right: 0; height: 230px">Menu</div>`;
  const pages: Record<string, [finding: RegExp | undefined, body: string]> = {
    "/good": [
      undefined,
      `<main><h1>Expenses</h1><p>Read <a href="/">it</a> first.</p><input aria-label="Name">
        <div style="position: sticky; top: 0; height: 220px">Menu</div>
        <dialog open><div style="position: sticky; top: 0; height: 400px">Long</div></dialog>
        <div style="position: fixed; inset: 60px 0 0; pointer-events: none"></div></main>`,
    ],
    "/low": [/rule control-height: .* 40 px high, less than 44/, '<button style="height: 40px">Add</button>'],
    "/row": [
      /rule control-height: .* 36 px high, less than 44/,
      '<a href="/" style="display: flex; height: 36px">Home</a>',
    ],
    "/narrow": [/rule control-width: .* 30 px wide, less than 44/, '<button style="width: 30px">Go</button>'],
    "/field": [/rule field-text: .* 15 px, less than 16/, '<input aria-label="Name" style="font-size: 15px">'],
    "/fixed-bar": [/rule bar-height: .* 230 of its 664 px/, bar("fixed; bottom: 0")],
    "/sticky-bar": [/rule bar-height: .* 230 of its 664 px/, bar("sticky; top: 0")],
    "/wide": [/rule sideways-scroll:/, '<div style="width: 500px">wide</div>'],
    "/no-viewport": [/rule sideways-scroll: the page is laid out 980 px wide/, "<p>Small</p>"],
  };
  const serve = madeUp(
    (name) => pages[name]?.[1] ?? "",
    (name) => name !== "/no-viewport",
  );
  const { context, open } = await onTouch("phone", browser, Object.keys(pages), serve);
  for (const [address, [finding]] of Object.entries(pages)) {
    if (finding) await expect(open(address), address).rejects.toThrow(finding);
    else await open(address);
  }
  await context.close();
});

test("the design tests find a small control that only a touch tablet shows", async ({ browser }) => {
  const pages: Record<string, string> = {
    "/good": '<main><h1>Expenses</h1><input aria-label="Name"><button class="button main">Add</button></main>',
    "/wide-only": `<style>.wide { display: none } @media (min-width: 768px) { .wide { display: block } }</style>
      <button class="wide" style="height: 40px">Add</button>`,
  };
  const serve = madeUp((name) => pages[name] ?? "");
  const phone = await onTouch("phone", browser, Object.keys(pages), serve);
  await phone.open("/good");
  await phone.open("/wide-only");
  await phone.context.close();

  const tablet = await onTouch("tablet", browser, Object.keys(pages), serve);
  await tablet.open("/good");
  await expect(tablet.open("/wide-only")).rejects.toThrow(
    /wide-only on a touch tablet breaks[\s\S]*rule control-height: .* 40 px high, less than 44/,
  );
  await tablet.context.close();
});

test("Every page of the catalogue passes them.", async ({ browser }) => {
  test.setTimeout(600_000);
  const listed: string[] = JSON.parse(readFileSync(new URL("design-pages.json", import.meta.url), "utf8"));
  // The pages themselves. design.spec.ts opens the listed looks and dialogs of them too.
  const pages = listed.filter((address) => !address.includes("?"));
  const { context, open } = await onTouch("phone", browser, pages, async () => {});
  for (const address of pages) await open(address);
  await context.close();
});
