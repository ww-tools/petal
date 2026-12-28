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
