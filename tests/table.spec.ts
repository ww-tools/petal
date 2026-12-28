import { expect, type Locator, test } from "@playwright/test";

const names = ["Who", "What", "When", "Amount"];
const box = async (at: Locator) => {
  const found = await at.boundingBox();
  if (!found) throw new Error("not drawn");
  return found;
};

test("a table stacks in a narrow box and stays a table for screen readers", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/parts/table");
  const [wide, narrow] = ["Working", "In a narrow box"].map((state) =>
    page.locator(`section[data-name="${state}"]`).getByRole("table", { name: "Shared costs" }),
  ) as [Locator, Locator];

  for (const table of [wide, narrow]) {
    await expect(table.getByRole("row")).toHaveCount(4);
    await expect(table.getByRole("columnheader")).toHaveText(names);
    await expect(table.getByRole("rowheader")).toHaveText(["Firewood", "Boat for a day", "Salt and coffee"]);
    await expect(table.getByRole("cell")).toHaveCount(9);
  }
  // The names beside the values are for the eye only, so both are read the same.
  expect(await narrow.ariaSnapshot()).toBe(await wide.ariaSnapshot());

  // Columns: the heads stand side by side, and no cell names its column.
  const heads = await Promise.all(names.map((name) => box(wide.getByRole("columnheader", { name }))));
  expect(new Set(heads.map((head) => head.y)).size).toBe(1);
  await expect(wide.getByText("Amount", { exact: true }).filter({ visible: true })).toHaveCount(1);

  // Stacked: the main cell first, then a line for each other column with its name.
  const row = narrow.getByRole("row").nth(1);
  const main = await box(row.getByRole("rowheader"));
  let above = main.y + main.height;
  for (const [n, name] of ["Who", "When", "Amount"].entries()) {
    const cell = row.getByRole("cell").nth(n);
    await expect(cell.getByText(name, { exact: true })).toBeVisible();
    const line = await box(cell);
    expect(line.y).toBeGreaterThanOrEqual(above - 1);
    above = line.y + line.height;
  }
  // The heads are still there for a screen reader, clipped out of sight together.
  expect((await box(narrow.locator("thead"))).width).toBeLessThanOrEqual(1);
  expect(await narrow.evaluate((table) => table.scrollWidth - table.clientWidth)).toBeLessThanOrEqual(0);
});
