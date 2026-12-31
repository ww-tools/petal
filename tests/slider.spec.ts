import { expect, type Locator, type Page, test } from "@playwright/test";

const state = (page: Page, name: string) => page.locator(`section[data-name="${name}"]`);

/** The words in sight, without the room kept for longer ones. */
const words = (slider: Locator) => slider.locator(".slider-words > :first-child");

test("a slider moves by keyboard and by press, and says its value in words", async ({ page }) => {
  await page.goto("/parts/slider");
  const slider = state(page, "Working").locator(".slider");
  const input = slider.getByRole("slider", { name: "Move" });
  const says = async (value: number) => {
    await expect(input).toHaveValue(String(value));
    await expect(words(slider)).toHaveText(`Move ${value} of 40`);
    await expect(input).toHaveAttribute("aria-valuetext", `Move ${value} of 40`);
  };
  await says(12);
  await input.press("ArrowRight");
  await says(13);
  await input.press("ArrowLeft");
  await input.press("ArrowLeft");
  await says(11);
  await input.press("End");
  await says(40);
  await input.press("Home");
  await says(0);
  const box = await input.boundingBox();
  if (!box) throw new Error("no slider");
  await input.click({ position: { x: box.width * 0.75, y: box.height / 2 } });
  const value = Number(await input.inputValue());
  expect(value).toBeGreaterThan(27);
  expect(value).toBeLessThan(33);
  await says(value);
  // The copy in sight is not read a second time.
  await expect(slider.locator(".slider-words")).toHaveAttribute("aria-hidden", "true");

  const steps = state(page, "Steps").getByRole("slider");
  await steps.press("ArrowRight");
  await expect(steps).toHaveAttribute("aria-valuetext", "55 %");

  const disabled = state(page, "Disabled").getByRole("slider");
  await expect(disabled).toHaveCount(2);
  await disabled.first().click({ force: true, position: { x: 4, y: 22 } });
  await expect(disabled.first()).toHaveValue("12");
  await expect(disabled.first()).toHaveCSS("opacity", "0.55");
  await expect(state(page, "Disabled").locator(".slider-words").first()).toHaveCSS("opacity", "1");
});

test("a slider stays where it is while its words change", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/parts/slider");
    for (const name of ["Working", "Steps", "Name beside the slider", "Long words"]) {
      const slider = state(page, name).locator(".slider");
      const input = slider.getByRole("slider");
      // Against the whole part, as a press may scroll the page.
      const place = () =>
        input.evaluate((e) => {
          const box = e.getBoundingClientRect();
          const around = (e.parentElement as Element).getBoundingClientRect();
          return [box.left - around.left, box.top - around.top, box.width, box.height, around.height].join(" ");
        });
      await input.press("Home");
      const first = await place();
      const seen = new Set([await words(slider).innerText()]);
      for (const key of ["ArrowRight", "ArrowRight", "End"]) {
        await input.press(key);
        seen.add(await words(slider).innerText());
        expect(await place(), `${name} at ${width}`).toBe(first);
      }
      expect(seen.size).toBeGreaterThan(1);
    }
  }
});
