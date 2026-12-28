import { expect, type Page, test } from "@playwright/test";

const state = (page: Page, name: string) => page.locator(`section[data-name="${name}"]`);

/** Where each line in a state begins and ends, as drawn. */
const lines = (page: Page, name: string) =>
  state(page, name)
    .locator(".meter > .working-line")
    .evaluateAll((all) =>
      all.map((line) => {
        const { left, right } = line.getBoundingClientRect();
        return `${left} ${right}`;
      }),
    );

for (const light of ["day", "lamplight"]) {
  test(`lines under each other begin and end together, by ${light}`, async ({ page }) => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/parts/meter?light=${light}`);
      for (const [name, count] of [
        ["Working", 3],
        ["None and all", 4],
        ["Long words", 2],
      ] as const) {
        const drawn = await lines(page, name);
        expect(drawn).toHaveLength(count);
        expect(new Set(drawn).size, `${name} at ${width}`).toBe(1);
      }
    }
  });
}

test("a meter moves to a new value, not with less movement, and is seen in forced colors", async ({ page }) => {
  await page.goto("/parts/meter");
  const meter = state(page, "Changes").getByRole("meter", { name: "Games won this week" });
  const fill = meter.locator(".working-fill");
  await expect(fill).toHaveCSS("transition-duration", "0.2s");
  await page.getByRole("button", { name: "Play another week" }).click();
  await expect(meter).toHaveAttribute("aria-valuetext", "31\u00a0%");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(fill).toHaveCSS("transition-duration", "0s");

  await page.emulateMedia({ forcedColors: "active" });
  await expect(fill).toHaveCSS("border-top-width", "3px");
});

test("a meter shrinks to 6rem, and takes room in a table cell", async ({ page }) => {
  await page.goto("/parts/meter");
  const widths = await state(page, "Working")
    .locator(".meter")
    .first()
    .evaluate((meter) => {
      const measure = (html: string) => {
        const box = document.createElement("div");
        box.innerHTML = html;
        meter.parentElement?.append(box);
        const at = box.querySelector(".at") as HTMLElement;
        at.append(meter.cloneNode(true));
        const drawn = at.querySelector(".meter") as HTMLElement;
        const line = drawn.querySelector(".working-line") as HTMLElement;
        const found = { over: at.scrollWidth - at.clientWidth, line: line.offsetWidth };
        box.remove();
        return found;
      };
      return {
        small: measure('<div class="at" style="width: 6rem"></div>'),
        // A table sizes its columns by what is in them.
        cell: measure('<table style="width: 30rem"><tr><td>Red deck</td><td class="at"></td></tr></table>'),
      };
    });
  expect(widths.small.over).toBeLessThanOrEqual(0);
  expect(widths.small.line).toBeGreaterThan(0);
  expect(widths.cell.line).toBeGreaterThan(100);
});
