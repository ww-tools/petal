// Each browser rule, shown to fail on a bad example.
import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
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
  designTests({ test: Object.assign(note, { describe: { configure: () => {} } }), expect }, ["/fixed-width"]);
  const open = async (title: string): Promise<void> => {
    const run = made.get(title);
    expect(run, title).toBeDefined();
    await run?.({ page: await context.newPage() });
  };

  await open("design: /fixed-width at 390 by day");
  await expect(open("design: /fixed-width at 390 in averia, largest")).rejects.toThrow("rule clipped-text:");
});
