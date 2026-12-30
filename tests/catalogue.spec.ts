import { expect, type Page, test } from "@playwright/test";

const lights = (page: Page) => page.getByRole("group", { name: "Light", exact: true }).last();

test("a chosen light is kept over a reload and goes over the computer's own", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/parts/look");
  const html = page.locator("html");
  const light = lights(page);
  await light.getByRole("radio", { name: "Lamplight" }).check();
  await expect(html).toHaveAttribute("data-light", "lamplight");
  // Without the app's script: the line in the page's head alone, as at the first paint.
  await page.route("**/*.js", (route) => route.abort());
  await page.reload();
  await expect(html).toHaveAttribute("data-light", "lamplight");
  await page.unroute("**/*.js");
  await page.reload();
  await expect(light.getByRole("radio", { name: "Lamplight" })).toBeChecked();
  await page.emulateMedia({ colorScheme: "dark" });
  await page.emulateMedia({ colorScheme: "light" });
  await expect(html).toHaveAttribute("data-light", "lamplight");
  await light.getByRole("radio", { name: "As the computer" }).check();
  await expect(html).toHaveAttribute("data-light", "day");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html).toHaveAttribute("data-light", "lamplight");
  await light.getByRole("radio", { name: "Day" }).check();
  await expect(html).toHaveAttribute("data-light", "day");
  await page.reload();
  await expect(html).toHaveAttribute("data-light", "day");
});

test("another tab takes the chosen light, and a light in the address does not stop following", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/parts/look?light=lamplight");
  const other = await page.context().newPage();
  await other.emulateMedia({ colorScheme: "light" });
  await other.goto("/parts/look");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-light", "lamplight");
  await lights(other).getByRole("radio", { name: "Lamplight" }).check();
  await expect(lights(page).getByRole("radio", { name: "Lamplight" })).toBeChecked();
  await lights(other).getByRole("radio", { name: "Day" }).check();
  await expect(html).toHaveAttribute("data-light", "day");
  await lights(page).getByRole("radio", { name: "As the computer" }).check();
  await expect(lights(other).getByRole("radio", { name: "As the computer" })).toBeChecked();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(html).toHaveAttribute("data-light", "lamplight");
});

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
