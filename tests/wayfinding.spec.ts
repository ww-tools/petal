// Knowing where one is in the catalogue: moving between parts, what stays in sight, and finding a part.
import { expect, type Locator, type Page, test } from "@playwright/test";
import { entries } from "../src/catalogue";

const list = (page: Page) => page.getByRole("navigation", { name: "Parts" });
const title = (page: Page) => page.locator("body > #root .top-bar h1").first();
const rows = (page: Page) => list(page).locator(".side-rows");
const box = async (locator: Locator) => {
  const found = await locator.boundingBox();
  if (!found) throw new Error("not in sight");
  return found;
};
/** Stays on the window for as long as the page is not loaded again. */
const mark = (page: Page) => page.evaluate(() => Object.assign(window, { loadedOnce: true }));
const marked = (page: Page) => page.evaluate(() => "loadedOnce" in window);

test("A browser test goes through every part from the list and finds that the page was not loaded again, the list kept its place, and the title is at the same position on each.", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await mark(page);
  let place: { x: number; y: number; size: string; demo: number } | undefined;
  for (const entry of entries) {
    const link = list(page).getByRole("link", { name: entry.title, exact: true });
    // Wholly in sight, as a person would have it before pressing.
    await link.evaluate((e) => e.scrollIntoView({ block: "nearest" }));
    const before = await rows(page).evaluate((e) => e.scrollTop);
    const width = (await box(link)).width;
    await link.click();
    await expect(title(page)).toHaveText(entry.title);
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(link).toBeInViewport({ ratio: 0.99 });
    expect(await marked(page), `${entry.title}: loaded again`).toBe(true);
    expect(await rows(page).evaluate((e) => e.scrollTop), `${entry.title}: the list moved`).toBe(before);
    expect((await box(link)).width).toBe(width);
    const at = await box(title(page));
    const here = {
      x: at.x,
      y: at.y,
      size: await title(page).evaluate((e) => getComputedStyle(e).fontSize),
      demo: (await box(page.locator("main .state").first())).y,
    };
    place ??= here;
    expect(here, entry.title).toEqual(place);
  }
});

test("At the end of the longest part, its name, the list with the chosen part and the state on screen are in sight.", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  let longest = { slug: "", title: "", height: 0 };
  await page.goto("/");
  for (const entry of entries) {
    await list(page).getByRole("link", { name: entry.title, exact: true }).click();
    await expect(title(page)).toHaveText(entry.title);
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    if (height > longest.height) longest = { ...entry, height };
  }
  expect(longest.height).toBeGreaterThan(2 * 720);

  await page.goto(`/parts/${longest.slug}`);
  await page.mouse.move(600, 400);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(title(page)).toHaveText(longest.title);
  await expect(title(page)).toBeInViewport({ ratio: 1 });
  await expect(list(page).locator('[aria-current="page"]')).toBeInViewport({ ratio: 1 });
  // The last state is on screen, and the list of states marks it.
  const last = page.locator("main .state").last();
  await expect(last).toBeInViewport();
  const current = page.getByRole("navigation", { name: "States" }).locator('[aria-current="location"]');
  await expect(current).toBeInViewport({ ratio: 1 });
  await expect(current).toHaveText((await last.getAttribute("data-name")) ?? "");
});

test("back, forward, reload and a new tab keep working", async ({ page, context }) => {
  await page.goto("/parts/button?colors=sage");
  await mark(page);
  await list(page).getByRole("link", { name: "Field", exact: true }).click();
  await page.getByRole("link", { name: "Next: EditableText" }).click();
  await page.goBack();
  await expect(title(page)).toHaveText("Field");
  await page.goForward();
  await expect(title(page)).toHaveText("EditableText");
  expect(await marked(page)).toBe(true);
  await expect(page).toHaveURL(/\/parts\/editable-text\?colors=sage$/);
  await page.reload();
  await expect(title(page)).toHaveText("EditableText");
  await expect(list(page).locator('[aria-current="page"]')).toBeInViewport();

  const opened = context.waitForEvent("page");
  await list(page)
    .getByRole("link", { name: "Menu", exact: true })
    .click({ modifiers: ["ControlOrMeta"] });
  await expect(title(await opened)).toHaveText("Menu");
  await expect(title(page)).toHaveText("EditableText");
});

test("a part is found by name or by use, and the list of states leads to each", async ({ page }) => {
  await page.goto("/parts/button");
  await page.keyboard.press("/");
  const find = page.getByRole("searchbox", { name: "Find a part" }).first();
  await expect(find).toBeFocused();
  await find.fill("cannot be restored");
  await expect(list(page).getByRole("link")).toHaveText(["Confirm"]);
  await find.press("Enter");
  await expect(title(page)).toHaveText("Confirm");
  await expect(find).toHaveValue("");
  await find.fill("nothing like this");
  await expect(list(page).getByText("Nothing is called or used like that.")).toBeVisible();
  await find.press("Escape");
  await expect(find).toHaveValue("");

  await list(page).getByRole("link", { name: "Button", exact: true }).click();
  const states = page.getByRole("navigation", { name: "States" });
  await states.getByRole("link", { name: "Disabled" }).click();
  await expect(states.locator('[aria-current="location"]')).toHaveText("Disabled");
  await expect(page.locator("#state-disabled")).toBeInViewport({ ratio: 1 });
  await page.reload();
  await expect(states.locator('[aria-current="location"]')).toHaveText("Disabled");
});

test("in a narrow window the list closes on a choice, and the name and the states stay at the top", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/parts/button");
  await expect(list(page)).toBeHidden();
  await page.keyboard.press("/");
  const find = page.getByRole("searchbox", { name: "Find a part" }).first();
  await expect(find).toBeFocused();
  // Under the bar, not behind it, and the rows scroll in what is left of the window.
  const bar = await box(page.locator("body > #root .top-bar").first());
  expect((await box(find)).y).toBeGreaterThanOrEqual(bar.y + bar.height);
  expect((await box(list(page))).y + (await box(list(page))).height).toBeLessThanOrEqual(700);
  await list(page).getByRole("link", { name: "Field", exact: true }).click();
  await expect(list(page)).toBeHidden();
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(title(page)).toBeInViewport({ ratio: 1 });
  await page.getByRole("button", { name: /^States, now / }).click();
  await page.getByRole("menuitem", { name: "Working" }).click();
  await expect(page.locator("#state-working")).toBeInViewport();
  await page.getByRole("button", { name: "Light and colors" }).click();
  await page.getByRole("menuitem", { name: "Lamplight" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-light", "lamplight");
});

test("in forced colors the current entry of the side list and of the contents is underlined", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/parts/button");
  const lists = [
    { name: "Parts", current: "page" },
    { name: "States", current: "location" },
  ];
  const look = () =>
    Promise.all(
      lists.map(({ name }) =>
        page
          .getByRole("navigation", { name, exact: true })
          .getByRole("link")
          .evaluateAll((links) =>
            links.map((link) => ({
              current: link.getAttribute("aria-current"),
              line: getComputedStyle(link).textDecorationLine,
              width: link.getBoundingClientRect().width,
            })),
          ),
      ),
    );
  for (const { name, current } of lists) {
    const list = page.getByRole("navigation", { name, exact: true });
    await expect(list.locator(`a[aria-current="${current}"]`)).toHaveCount(1);
  }
  const before = await look();
  await page.emulateMedia({ forcedColors: "active" });
  const after = await look();
  for (const [at, links] of after.entries()) {
    expect(links.length).toBeGreaterThan(1);
    expect(links.map((link) => link.line)).toEqual(links.map((link) => (link.current ? "underline" : "none")));
    expect(links.map((link) => link.width)).toEqual(before[at]?.map((link) => link.width));
  }
});
