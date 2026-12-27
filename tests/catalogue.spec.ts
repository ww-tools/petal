import { expect, test } from "@playwright/test";

test("the light and color set chosen stay over a reload and on the next part", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/parts/button");
  const html = page.locator("html");
  await page.getByRole("button", { name: "Lamplight" }).click();
  await page.getByLabel("Colors").selectOption("sage");
  await page.reload();
  await expect(html).toHaveAttribute("data-light", "lamplight");
  await expect(html).toHaveAttribute("data-colors", "sage");
  await page.getByRole("link", { name: "Field", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Field");
  await expect(html).toHaveAttribute("data-light", "lamplight");
  await expect(html).toHaveAttribute("data-colors", "sage");
});
