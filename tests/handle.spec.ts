// Moving a row by its Handle: by its menu, by a mouse, and by a finger that has rested on it.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type CDPSession, expect, type Locator, type Page, test } from "@playwright/test";
import { build } from "vite";

const list = (page: Page) => page.getByRole("list", { name: "Chores", exact: true });
const rows = (page: Page) => list(page).locator(".row-body");
const grip = (page: Page, name: string) => page.getByRole("button", { name: `Move ${name}`, exact: true });
const start = ["Water the plants", "Sweep the stairs", "Buy stamps", "Air the cellar"];

async function middle(of: Locator): Promise<{ x: number; y: number }> {
  const box = await of.boundingBox();
  if (!box) throw new Error("not on the page");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test("a handle opens a menu of places and keeps the focus on the row it moved", async ({ page }) => {
  await page.goto("/parts/handle");
  await grip(page, "Buy stamps").click();
  await page.getByRole("menuitem", { name: "Move to the top" }).click();
  await expect(rows(page)).toHaveText(["Buy stamps", "Water the plants", "Sweep the stairs", "Air the cellar"]);
  await expect(grip(page, "Buy stamps")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Move up" })).toBeDisabled();
  await expect(page.getByRole("menuitem", { name: "Move down" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(rows(page)).toHaveText(["Water the plants", "Buy stamps", "Sweep the stairs", "Air the cellar"]);
  await expect(grip(page, "Buy stamps")).toBeFocused();
});

test("a mouse drags a handle at once, and no menu opens after it", async ({ page }) => {
  await page.goto("/parts/handle");
  const from = await middle(grip(page, "Water the plants"));
  const to = await middle(grip(page, "Buy stamps"));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y + 4, { steps: 8 });
  await page.mouse.up();
  await expect(rows(page)).toHaveText(["Sweep the stairs", "Buy stamps", "Water the plants", "Air the cellar"]);
  await expect(page.getByRole("menu")).toHaveCount(0);
  // The next press is a press again.
  await grip(page, "Water the plants").click();
  await expect(page.getByRole("menuitem", { name: "Move up" })).toBeVisible();
});

test("Escape puts a dragged row back", async ({ page }) => {
  await page.goto("/parts/handle");
  const from = await middle(grip(page, "Water the plants"));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y + 100, { steps: 8 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(rows(page)).toHaveText(start);
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test.describe("on a touch phone", () => {
  test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });

  const touch = async (cdp: CDPSession, type: "touchStart" | "touchMove" | "touchEnd", x = 0, y = 0) => {
    await cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  };
  const open = async (page: Page) => {
    await page.goto("/parts/handle");
    await grip(page, "Water the plants").evaluate((element) => element.scrollIntoView({ block: "center" }));
    const at = await middle(grip(page, "Water the plants"));
    return { at, cdp: await page.context().newCDPSession(page), scrolled: await page.evaluate(() => scrollY) };
  };
  const slide = async (page: Page, cdp: CDPSession, x: number, from: number, by: number) => {
    for (let i = 1; i <= 12; i++) {
      await touch(cdp, "touchMove", x, from + (by * i) / 12);
      await page.waitForTimeout(16);
    }
  };

  test("a swipe that starts on a handle scrolls and moves nothing", async ({ page }) => {
    const { at, cdp, scrolled } = await open(page);
    await touch(cdp, "touchStart", at.x, at.y);
    await slide(page, cdp, at.x, at.y, -150);
    await touch(cdp, "touchEnd");
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(scrolled + 50);
    await expect(rows(page)).toHaveText(start);
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("a finger that rests on a handle drags the row, and the page stays", async ({ page }) => {
    const { at, cdp, scrolled } = await open(page);
    const to = await middle(grip(page, "Buy stamps"));
    await touch(cdp, "touchStart", at.x, at.y);
    await expect(list(page).locator("li").first()).toHaveClass("lifted");
    await slide(page, cdp, at.x, at.y, to.y - at.y + 4);
    await touch(cdp, "touchEnd");
    await expect(rows(page)).toHaveText(["Sweep the stairs", "Buy stamps", "Water the plants", "Air the cellar"]);
    expect(await page.evaluate(() => scrollY)).toBe(scrolled);
    await expect(page.getByRole("menu")).toHaveCount(0);
  });

  test("a tap on a handle opens its menu", async ({ page }) => {
    await page.goto("/parts/handle");
    await grip(page, "Buy stamps").tap();
    await page.getByRole("menuitem", { name: "Move to the top" }).tap();
    await expect(rows(page).first()).toHaveText("Buy stamps");
  });
});

test.describe("data that arrives during a drag", () => {
  const repo = resolve(import.meta.dirname, "..");
  const origin = "http://handle.invalid";
  // An owner of rows that others change too.
  const owner = `import { useState } from "react";
import { createRoot } from "react-dom/client";
import "../../petal/base.css";
import { Handle } from "../../petal/ui/Handle";
import { useReorder } from "../../petal/ui/useReorder";

function App() {
  const [rows, setRows] = useState([{ id: "a", name: "Bread" }, { id: "b", name: "Salt" }, { id: "c", name: "Tea" }]);
  Object.assign(window, {
    rename: () => setRows((all) => all.map((row) => (row.id === "b" ? { ...row, name: "Sea salt" } : row))),
    add: () => setRows((all) => [...all, { id: "d", name: "Jam" }]),
  });
  const order = useReorder(rows, (row) => row.id, (row) => row.name, setRows);
  return (
    <ul ref={order.list} className={order.held ? "list sorting" : "list"}>
      {rows.map((row) => (
        <li key={row.id} {...order.row(row.id)}>
          <div className="row-main">
            <Handle order={order} id={row.id} />
            <div className="row-body">{row.name}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
`;
  let folder: string;

  test.beforeAll(async () => {
    // Inside node_modules, so that react is found from there.
    mkdirSync(join(repo, "node_modules/.handle"), { recursive: true });
    folder = mkdtempSync(join(repo, "node_modules/.handle/page-"));
    writeFileSync(
      join(folder, "index.html"),
      '<!doctype html><html lang="en"><body><div id="root"></div><script type="module" src="./main.tsx"></script></body></html>',
    );
    writeFileSync(join(folder, "main.tsx"), owner.replaceAll("../../petal", join(repo, "petal")));
    await build({ configFile: false, root: folder, logLevel: "silent", publicDir: false });
  });
  test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

  async function lift(page: Page): Promise<void> {
    await page.route(`${origin}/**`, (route) => {
      const path = new URL(route.request().url()).pathname;
      return route.fulfill({ path: join(folder, "dist", path === "/" ? "index.html" : path) });
    });
    await page.goto(origin);
    const from = await middle(grip(page, "Bread"));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y + 200, { steps: 8 });
  }
  const call = (page: Page, what: "rename" | "add") =>
    page.evaluate((name) => (window as unknown as Record<string, () => void>)[name]?.(), what);

  test("a drop keeps what arrived meanwhile", async ({ page }) => {
    await lift(page);
    await call(page, "rename");
    await page.mouse.up();
    await expect(page.locator(".row-body")).toHaveText(["Sea salt", "Tea", "Bread"]);
  });

  test("a row that arrives lets go of the one held", async ({ page }) => {
    await lift(page);
    await call(page, "add");
    await expect(page.locator(".lifted")).toHaveCount(0);
    await page.mouse.up();
    await expect(page.locator(".row-body")).toHaveText(["Bread", "Salt", "Tea", "Jam"]);
    await expect(page.getByRole("menu")).toHaveCount(0);
  });
});
