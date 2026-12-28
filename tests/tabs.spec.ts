import { expect, type Page, test } from "@playwright/test";

/** One state of the page Tabs, by its name. */
const state = (page: Page, name: string) => page.locator(`.state[data-name="${name}"]`);

test("Home and End go to the first and last tab", async ({ page }) => {
  await page.goto("/parts/tabs");
  const tabs = state(page, "Working");
  const first = tabs.getByRole("tab", { name: "Open" });
  const last = tabs.getByRole("tab", { name: "All" });
  await first.focus();
  await page.keyboard.press("End");
  await expect(last).toBeFocused();
  await expect(last).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute("aria-selected", "true");
  for (const keys of ["Control+End", "Alt+End", "Shift+End", "Meta+End"]) {
    await page.keyboard.press(keys);
    await expect(first).toHaveAttribute("aria-selected", "true");
  }
});

test("arrows with another key held are left to the browser", async ({ page }) => {
  await page.goto("/parts/tabs");
  const tabs = state(page, "Working");
  const paid = tabs.getByRole("tab", { name: "Paid" });
  await paid.click();
  // What reaches the window, and whether the browser may still act on it.
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    addEventListener("keydown", (e) => {
      if (e.key.startsWith("Arrow")) seen.push(`${e.key} ${e.defaultPrevented}`);
    });
  });
  const expected: string[] = [];
  for (const held of ["Alt", "Control", "Shift", "Meta"])
    for (const key of ["ArrowLeft", "ArrowRight"]) {
      await paid.press(`${held}+${key}`);
      expected.push(`${key} false`);
      await expect(paid).toHaveAttribute("aria-selected", "true");
      await expect(paid).toBeFocused();
    }
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual(expected);
});

test("tabs that are links lead to addresses and mark the current one", async ({ page }) => {
  await page.goto("/parts/tabs");
  await page.evaluate(() => Object.assign(window, { loaded: true }));
  const views = state(page, "Links to views").getByRole("navigation", { name: "House" });
  const link = (name: string) => views.getByRole("link", { name });
  const marked = async (name: string): Promise<void> => {
    await expect(link(name)).toHaveAttribute("aria-current", "page");
    await expect(views.locator("[aria-current]")).toHaveCount(1);
    await expect.poll(() => views.locator(".tab-mark").boundingBox()).toEqual(await link(name).boundingBox());
  };
  await expect(views.getByRole("link")).toHaveCount(3);
  await expect(views.getByRole("tab")).toHaveCount(0);
  await link("Rooms").scrollIntoViewIfNeeded();
  await marked("Rooms");
  const width = (await link("People").boundingBox())?.width;
  await link("People").click();
  await expect(page).toHaveURL(/\?view=people$/);
  await link("People").scrollIntoViewIfNeeded();
  await marked("People");
  expect((await link("People").boundingBox())?.width).toBe(width);
  // Tab goes from one link to the next, and Enter follows it.
  await page.keyboard.press("Tab");
  await expect(link("Money")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\?view=money$/);
  await marked("Money");
  await page.goBack();
  await expect(page).toHaveURL(/\?view=people$/);
  await marked("People");
  expect(await page.evaluate(() => "loaded" in window)).toBe(true);
});

test("on a phone the current link is brought into sight", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/parts/tabs");
  const strip = state(page, "Links with long words").getByRole("navigation");
  const current = strip.locator('[aria-current="page"]');
  await expect(current).toHaveText("What broke and who will mend it");
  await expect.poll(() => strip.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
  const [box, around] = [await current.boundingBox(), await strip.boundingBox()];
  expect(box && around && box.x >= around.x - 1).toBe(true);
});

test("tabs without a name leave the address alone and open on the tab they are told", async ({ page }) => {
  // A tab without a name reads nothing from the address either.
  await page.goto("/parts/tabs?undefined=large");
  const address = page.url();
  const tabs = state(page, "A picture above");
  await expect(tabs.getByRole("tab", { name: "Medium" })).toHaveAttribute("aria-selected", "true");
  await expect(tabs.getByRole("img", { name: "A medium jug" })).toBeVisible();
  for (const size of ["Small", "Large", "Medium"]) {
    await tabs.getByRole("tab", { name: size }).click();
    await expect(tabs.getByRole("img", { name: `A ${size.toLowerCase()} jug` })).toBeVisible();
    expect(page.url()).toBe(address);
  }
});

test("tabs that keep their content still have what was typed", async ({ page }) => {
  await page.goto("/parts/tabs");
  const tabs = state(page, "Keeps what was typed");
  const bread = tabs.getByRole("tab", { name: "Bread" });
  const drinks = tabs.getByRole("tab", { name: "Drinks" });
  // A tab not opened yet has nothing drawn in it.
  await expect(tabs.locator("input")).toHaveCount(1);
  await tabs.getByLabel("Which bread").fill("Rye");
  await drinks.click();
  await tabs.getByLabel("Which drinks").fill("Cider");
  await expect(tabs.getByLabel("Which bread")).toBeHidden();
  await expect(tabs.getByRole("tabpanel")).toHaveCount(1);
  // From the strip, Tab goes past the hidden field to the one in sight.
  await drinks.focus();
  await page.keyboard.press("Tab");
  await expect(tabs.getByLabel("Which drinks")).toBeFocused();
  await bread.click();
  await expect(tabs.getByLabel("Which bread")).toHaveValue("Rye");
  // Each tab points to its own panel, which is named by it.
  for (const tab of [bread, drinks]) {
    const panel = page.locator(`[id="${await tab.getAttribute("aria-controls")}"]`);
    await expect(panel).toHaveAttribute("aria-labelledby", (await tab.getAttribute("id")) ?? "");
  }
  expect(await bread.getAttribute("aria-controls")).not.toBe(await drinks.getAttribute("aria-controls"));
});
