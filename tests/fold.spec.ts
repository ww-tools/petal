// A removed row closes before it is taken out, and comes back when the removal is refused.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { build } from "vite";

const repo = resolve(import.meta.dirname, "..");
const origin = "http://fold.invalid";

// An owner of rows whose saving answers as the test says, and which notes what the rows ask of it.
const owner = `import { useState } from "react";
import { createRoot } from "react-dom/client";
import "../../petal/base.css";
import { Fold } from "../../petal/ui/Fold";
import { Toasts } from "../../petal/ui/Toast";

const log = { answer: { ms: 0, how: "yes" }, saves: 0, gone: [] as string[] };
Object.assign(window, { log });

const save = () => {
  log.saves += 1;
  const { ms, how } = log.answer;
  return new Promise((done, fail) =>
    setTimeout(() => (how === "throw" ? fail(new Error("No connection.")) : done(how === "yes")), ms),
  );
};

function App() {
  const [items, setItems] = useState(["Firewood", "Salt", "Matches"]);
  const [shown, setShown] = useState(true);
  return (
    <main className="page">
      <button type="button" onClick={() => setShown(!shown)}>Turn the page</button>
      {shown && (
        <ul className="ruled">
          {items.map((item) => (
            <Fold
              key={item}
              className="row"
              onRemove={save}
              onGone={() => {
                log.gone.push(item);
                setItems((all) => all.filter((other) => other !== item));
              }}
            >
              {(remove) => (
                <>
                  <span>{item}</span>
                  <button type="button" onClick={() => { remove(); remove(); }}>Remove {item}</button>
                </>
              )}
            </Fold>
          ))}
        </ul>
      )}
      <Toasts />
    </main>
  );
}

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
`;

let folder: string;

test.beforeAll(async () => {
  // Inside node_modules, so that react is found from there.
  mkdirSync(join(repo, "node_modules/.fold"), { recursive: true });
  folder = mkdtempSync(join(repo, "node_modules/.fold/page-"));
  writeFileSync(
    join(folder, "index.html"),
    '<!doctype html><html lang="en"><body><div id="root"></div><script type="module" src="./main.tsx"></script></body></html>',
  );
  writeFileSync(join(folder, "main.tsx"), owner.replaceAll("../../petal", join(repo, "petal")));
  await build({ configFile: false, root: folder, logLevel: "silent", publicDir: false });
});

test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

async function openOwner(page: Page): Promise<void> {
  await page.route(`${origin}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    return route.fulfill({ path: join(folder, "dist", pathname === "/" ? "index.html" : pathname) });
  });
  await page.goto(`${origin}/`);
}

interface Log {
  answer: { ms: number; how: "yes" | "no" | "throw" };
  saves: number;
  gone: string[];
}
const answer = (page: Page, how: Log["answer"]["how"], ms: number) =>
  page.evaluate(
    (next) => {
      (window as unknown as { log: Log }).log.answer = next;
    },
    { how, ms },
  );
const noted = (page: Page) =>
  page.evaluate(() => {
    const { saves, gone } = (window as unknown as { log: Log }).log;
    return { saves, gone };
  });
const press = (page: Page, item: string) => page.getByRole("button", { name: `Remove ${item}` }).click();
const rowOf = (page: Page, item: string) => page.getByRole("listitem").filter({ hasText: item });

/** Movement at a quarter of its speed, so that a busy computer does not skip most of it between two frames. */
async function slowMovement(page: Page): Promise<void> {
  const devtools = await page.context().newCDPSession(page);
  await devtools.send("Animation.enable");
  await devtools.send("Animation.setPlaybackRate", { playbackRate: 0.25 });
}

test("a row that is saved at once still folds away smoothly", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/parts/fold");
  const state = page.locator("#state-saved-at-once");
  await state.scrollIntoViewIfNeeded();
  await page.evaluate(() => document.fonts.ready);
  await slowMovement(page);

  // The height of the pressed row and the top of the one below, in each frame until the row has left.
  const frames = await state.evaluate(
    (section) =>
      new Promise<{ height: number; below: number; left: boolean }[]>((done) => {
        const [row, next] = section.querySelectorAll("li");
        const seen: { height: number; below: number; left: boolean }[] = [];
        const look = () => {
          const left = !row?.isConnected;
          seen.push({
            height: row?.getBoundingClientRect().height ?? 0,
            below: (next?.getBoundingClientRect().top ?? 0) + window.scrollY,
            left,
          });
          if (left) done(seen);
          else requestAnimationFrame(look);
        };
        look();
        row?.querySelector("button")?.click();
      }),
  );

  const full = frames[0]?.height ?? 0;
  const there = frames.filter((frame) => !frame.left).map((frame) => frame.height);
  expect(full).toBeGreaterThan(20);
  expect(new Set(there.filter((height) => height > 0 && height < full)).size).toBeGreaterThan(5);
  expect(there).toEqual([...there].sort((a, b) => b - a));
  // Closed while still on the page.
  expect(there.at(-1)).toBe(0);
  const steps = frames.slice(1).map((frame, at) => Math.abs(frame.below - (frames[at]?.below ?? 0)));
  expect(Math.max(...steps)).toBeLessThan(full / 2);

  await state.getByRole("button", { name: "Remove Salt" }).click();
  await state.getByRole("button", { name: "Remove Matches" }).click();
  await expect(state.getByText("Nothing left to buy.")).toBeVisible();
  await expect(state.getByRole("listitem")).toHaveCount(0);
});

test("a refused row comes back and is never taken out", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openOwner(page);
  const row = rowOf(page, "Firewood");
  const full = (await row.boundingBox())?.height;

  // Before the row has closed (at once, and part of the way) and after it.
  let saves = 0;
  for (const [how, ms] of [
    ["no", 0],
    ["throw", 60],
    ["no", 800],
    ["throw", 800],
  ] as const) {
    await answer(page, how, ms);
    await press(page, "Firewood");
    saves += 1;
    await expect.poll(() => noted(page)).toEqual({ saves, gone: [] });
    // Longer than saving and closing take together.
    await page.waitForTimeout(ms + 300);
    await expect(row).toBeVisible();
    await expect(row).not.toHaveAttribute("inert");
    expect((await row.boundingBox())?.height).toBe(full);
    expect(await noted(page)).toEqual({ saves, gone: [] });
  }

  // The same row, saved after all, is taken out.
  await answer(page, "yes", 0);
  await press(page, "Firewood");
  await expect(row).toHaveCount(0);
  expect(await noted(page)).toEqual({ saves: saves + 1, gone: ["Firewood"] });
});

test("a row is taken out once, when it is both saved and closed", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openOwner(page);

  // Saved long after it closed. Pressed twice, saved once, and the focus is on the row beside it.
  await answer(page, "yes", 800);
  await press(page, "Firewood");
  await expect(page.getByRole("button", { name: "Remove Salt" })).toBeFocused();
  await expect(rowOf(page, "Firewood")).toBeHidden();
  expect(await noted(page)).toEqual({ saves: 1, gone: [] });
  await expect.poll(() => noted(page)).toEqual({ saves: 1, gone: ["Firewood"] });
});

test("a row that leaves the page meanwhile is still taken out once it is saved", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openOwner(page);
  await slowMovement(page);
  const turn = page.getByRole("button", { name: "Turn the page" });

  // Gone before it was saved, and saved before it had closed.
  let saves = 0;
  const gone: string[] = [];
  for (const [item, ms] of [
    ["Firewood", 800],
    ["Salt", 0],
  ] as const) {
    await answer(page, "yes", ms);
    await press(page, item);
    await turn.click();
    await expect(page.getByRole("listitem")).toHaveCount(0);
    saves += 1;
    gone.push(item);
    await expect.poll(() => noted(page)).toEqual({ saves, gone });
    await turn.click();
    await expect(rowOf(page, item)).toHaveCount(0);
  }
  await page.waitForTimeout(300);
  expect(await noted(page)).toEqual({ saves, gone });
});

test("with less movement a saved row is taken out at once", async ({ page }) => {
  await openOwner(page);
  for (const [item, still] of [
    ["Firewood", false],
    ["Salt", true],
  ] as const) {
    await page.emulateMedia({ reducedMotion: still ? "no-preference" : "reduce" });
    await page.evaluate((on) => document.documentElement.setAttribute("data-still", String(on)), still);
    // Read in the same turn of the browser, a moment after the press: no movement was waited for.
    const gone = await page.getByRole("button", { name: `Remove ${item}` }).evaluate(async (button) => {
      (button as HTMLElement).click();
      await new Promise((done) => setTimeout(done, 50));
      return (window as unknown as { log: Log }).log.gone.at(-1);
    });
    expect(gone).toBe(item);
  }
});
