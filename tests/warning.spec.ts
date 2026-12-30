import { expect, type Page, test } from "@playwright/test";

const state = (page: Page, name: string) => page.locator(`section[data-name="${name}"]`);

test("a warning is readable in every color set, by day and by lamplight", async ({ page }) => {
  await page.goto("/parts/warning");
  const words = state(page, "Working").locator(".warning-words");
  await expect(words).toBeVisible();
  const measured = await words.evaluate((element) => {
    const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!pen) throw new Error("no canvas");
    const luminance = (color: string): number => {
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = [...pen.getImageData(0, 0, 1, 1).data].map((value) => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const html = document.documentElement;
    const found: { where: string; ratio: number }[] = [];
    for (const colors of ["pink-and-cream", "gold-and-rose", "strawberries", "sage", "plum", "linen"]) {
      for (const light of ["day", "lamplight"]) {
        html.dataset.colors = colors;
        html.dataset.light = light;
        const front = luminance(getComputedStyle(element).color);
        for (const ground of ["--ground", "--aside", "--field"]) {
          const behind = luminance(getComputedStyle(html).getPropertyValue(ground));
          const ratio = (Math.max(front, behind) + 0.05) / (Math.min(front, behind) + 0.05);
          found.push({ where: `${colors} by ${light} on ${ground}`, ratio });
        }
      }
    }
    return found;
  });
  expect(measured).toHaveLength(36);
  for (const { where, ratio } of measured) expect(ratio, where).toBeGreaterThanOrEqual(4.5);
});

test("a warning has a gold dot, seen in forced colors, and long words stay beside it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/parts/warning");
  const long = state(page, "Long words").locator(".warning");
  const dot = long.locator(".warning-dot");
  await expect(dot).toHaveAttribute("aria-hidden", "true");
  const beside = await long.evaluate((warning) => {
    const [mark, words] = warning.children as unknown as HTMLElement[];
    const range = document.createRange();
    range.selectNodeContents(words as HTMLElement);
    const lines = [...range.getClientRects()];
    const edge = (mark as HTMLElement).getBoundingClientRect().right;
    return { lines: lines.length, under: lines.filter((line) => line.left < edge).length };
  });
  expect(beside.lines).toBeGreaterThan(1);
  expect(beside.under).toBe(0);

  const drawn = () =>
    dot.evaluate((mark) => {
      const style = getComputedStyle(mark, "::before");
      return {
        width: style.borderTopWidth,
        color: style.borderTopColor,
        ground: getComputedStyle(document.body).color,
      };
    });
  expect((await drawn()).color).toBe("rgb(224, 178, 74)");
  await page.emulateMedia({ forcedColors: "active" });
  const forced = await drawn();
  expect(forced.width).toBe("4px");
  expect(forced.color).toBe(forced.ground);
});

test("a warning after an action is a status; one that was there is not", async ({ page }) => {
  await page.goto("/parts/warning");
  await expect(state(page, "Working").getByRole("status")).toHaveCount(0);
  await page.getByRole("button", { name: "Save the list" }).click();
  await expect(state(page, "After an action").getByRole("status")).toHaveText(
    "Saved, but 1 photo was too large to keep.",
  );
});
