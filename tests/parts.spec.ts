// What the parts promise that the design rules cannot see.
import { expect, type Page, test } from "@playwright/test";

const root = (page: Page, property: string) =>
  page.evaluate((name) => getComputedStyle(document.documentElement).getPropertyValue(name), property);

test("the chosen look is kept for the next visit", async ({ page }) => {
  const fonts: string[] = [];
  page.on("request", (request) => request.url().endsWith(".woff2") && fonts.push(request.url()));
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await page.goto("/parts/look");
  const html = page.locator("html");
  await page.evaluate(() => document.fonts.ready);
  expect(fonts.filter((url) => !/averia|courier|even/.test(url))).toEqual([]);

  const ground = await root(page, "--btn");
  const colors = [
    ["Gold and rose", "gold-and-rose"],
    ["Strawberries", "strawberries"],
    ["Sage", "sage"],
    ["Plum", "plum"],
    ["Linen", "linen"],
  ] as const;
  for (const [name, value] of colors) {
    await page.getByRole("radio", { name, exact: true }).check();
    await expect(html).toHaveAttribute("data-colors", value);
    expect(await root(page, "--btn")).not.toBe(ground);
  }
  await page.getByRole("radio", { name: "Pink and cream" }).check();
  expect(await root(page, "--btn")).toBe(ground);
  await page.getByRole("radio", { name: "Sage" }).check();

  const types = [
    ["Alegreya", "alegreya", "Alegreya Sans"],
    ["Round", "round", "Nunito"],
    ["System", "system", "system-ui"],
    ["Averia", "averia", "Averia Sans Libre"],
    ["Clear", "clear", "Atkinson Hyperlegible"],
  ] as const;
  for (const [name, value, family] of types) {
    await page.getByRole("radio", { name, exact: true }).check();
    await expect(html).toHaveAttribute("data-type", value);
    await expect(page.locator("body")).toHaveCSS("font-family", new RegExp(`^"?${family}`));
    // Digits of one width, also in this font.
    await page.evaluate(() => document.fonts.ready);
    const widths = await page.locator("p.figures").evaluateAll((all) =>
      all.map((p) => {
        const range = document.createRange();
        range.selectNodeContents(p);
        return Math.round(range.getBoundingClientRect().width);
      }),
    );
    expect(widths[0], `digits in ${name}`).toBe(widths[1]);
  }

  for (const [name, value, px] of [
    ["Small", "small", "15px"],
    ["Regular", "regular", "16px"],
    ["Large", "large", "18px"],
    ["Largest", "largest", "20px"],
  ] as const) {
    await page.getByRole("radio", { name, exact: true }).check();
    await expect(html).toHaveAttribute("data-size", value);
    await expect(html).toHaveCSS("font-size", px);
  }

  const button = page.getByRole("button", { name: "Day" });
  await expect(button).not.toHaveCSS("transition-duration", "0s");
  await page.getByRole("checkbox", { name: "Keep everything still" }).check();
  await expect(html).toHaveAttribute("data-still", "true");
  await expect(button).toHaveCSS("transition-duration", "0s");
  // Movement from script obeys it too: nothing is started for a count that goes up.
  await page.goto("/parts/count");
  await page.getByRole("button", { name: "Add a bill" }).click();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);

  // The next visit opens in it at once: it is on <html> before any script of the product has run.
  await page.route("**/assets/*.js", (route) => route.abort());
  await page.goto("/parts/look");
  await expect(html).toHaveAttribute("data-colors", "sage");
  await expect(html).toHaveAttribute("data-type", "clear");
  await expect(html).toHaveAttribute("data-size", "largest");
  await expect(html).toHaveAttribute("data-still", "true");
  await page.unroute("**/assets/*.js");
  await page.reload();
  await expect(page.getByRole("radio", { name: "Largest" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Keep everything still" })).toBeChecked();
  await page.getByRole("checkbox", { name: "Keep everything still" }).uncheck();
  await expect(html).not.toHaveAttribute("data-still");
});

test("a busy button keeps its size and is pressed once", async ({ page }) => {
  await page.goto("/parts/button");
  const button = page.getByRole("button", { name: "Save slowly" });
  const before = await button.boundingBox();
  await button.click();
  await expect(button).toBeDisabled();
  await button.click({ force: true });
  await button.press("Enter");
  await expect(button).toContainText("1 s");
  await expect(button.locator(".busy-line")).toBeVisible();
  expect(await button.boundingBox()).toEqual(before);
  await expect(button).toBeFocused();
  await expect(button).toBeEnabled();
  await expect(page.locator(".toast").getByText("Saved")).toHaveCount(1);
  await expect(button).not.toContainText("1 s");
});

test("words that were not saved stay", async ({ page }) => {
  await page.goto("/parts/editable-text");
  const words = page.getByRole("textbox", { name: "Name changed by someone else" });
  await words.fill("Autumn cleaning");
  await words.press("Enter");
  await expect(page.getByText("That was not saved. Your words are still here.")).toBeVisible();
  await words.blur();
  await expect(words).toHaveValue("Autumn cleaning");
  await words.focus();
  await words.press("Escape");
  await expect(words).toHaveValue("Spring cleaning");

  // The same when saving fails outright.
  const offline = page.getByRole("textbox", { name: "Name without a connection" });
  await offline.fill("Winter walk");
  await offline.blur();
  await expect(page.getByText("Your words are still here.")).toBeVisible();
  await expect(offline).toHaveValue("Winter walk");
});
