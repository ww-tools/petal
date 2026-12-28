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

test("a table with columns is never wider than its box", async ({ page }) => {
  await page.goto("/parts/table");
  const table = page.locator('section[data-name="Working"]').getByRole("table");
  const long = "Donaudampfschifffahrtsgesellschaftskapitänsmützenversicherung";
  // Each changes the drawn table into one that asks for more than its room.
  const cases: Record<string, { head?: string; number?: string; caption?: string; add?: number }> = {
    "a long column name": { head: long },
    "a long number": { number: "DE8937040044053201300089370400440532013000893704" },
    "a long caption": { caption: long },
    "six months of money": { add: 3, number: "1,234,567.00" },
    "eight columns": { add: 4 },
  };
  for (const width of [640, 700, 900]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [what, change] of Object.entries(cases)) {
      await page.reload();
      await expect(table).toBeVisible();
      const over = await table.evaluate((at: HTMLElement, change) => {
        const box = at.parentElement as HTMLElement;
        for (const row of at.querySelectorAll("tr")) {
          const last = row.lastElementChild as HTMLElement;
          const value = last.querySelector(".table-value");
          if (value && change.number) value.textContent = change.number;
          for (let n = 0; n < (change.add ?? 0); n++) row.append(last.cloneNode(true));
        }
        at.style.setProperty("--columns", String(4 + (change.add ?? 0)));
        const head = at.querySelectorAll("thead th")[2];
        if (head && change.head) head.textContent = change.head;
        const caption = at.querySelector("caption");
        if (caption && change.caption) caption.textContent = change.caption;
        const page = document.documentElement;
        return { box: box.scrollWidth - box.clientWidth, page: page.scrollWidth - page.clientWidth };
      }, change);
      expect(over, `${what} at ${width}`).toEqual({ box: 0, page: 0 });
    }
  }
});

test("short numbers stay on one line beside a long column", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.goto("/parts/table");
  const table = page.locator('section[data-name="Working"]').getByRole("table");
  const lines = await table.evaluate((at) => {
    const [first, second] = at.querySelectorAll<HTMLElement>("tbody tr");
    const what = first?.querySelector("th .table-value");
    const amount = second?.querySelector<HTMLElement>(".number .table-value");
    if (!what || !amount) return 0;
    what.textContent = "Two large sacks of firewood for the stove upstairs ".repeat(12);
    amount.textContent = "1,234,567.00";
    const range = document.createRange();
    range.selectNodeContents(amount);
    return range.getClientRects().length;
  });
  expect(lines).toBe(1);
});
