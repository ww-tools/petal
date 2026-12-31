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

async function ending(page: Page) {
  await page.clock.install();
  await page.goto("/parts/slider");
  const here = state(page, "When a change ends");
  const input = here.getByRole("slider", { name: "Move" });
  await input.scrollIntoViewIfNeeded();
  const box = await input.boundingBox();
  if (!box) throw new Error("no slider");
  const says = async (count: number, last?: number) => {
    await expect(here.getByText(`Finished changes: ${count}`, { exact: true })).toBeVisible();
    const words = last === undefined ? "none yet" : `Move ${last} of 40`;
    await expect(here.getByText(`Last: ${words}`, { exact: true })).toBeVisible();
  };
  /** A point on the track, `part` of the way along. */
  const at = (part: number) => [box.x + box.width * part, box.y + box.height / 2] as const;
  await page.clock.pauseAt(Date.now() + 60_000);
  return { here, input, says, at, box };
}

test("a slider says once that a drag has ended", async ({ page }) => {
  const { input, says, at, box } = await ending(page);
  await page.mouse.move(...at(0.25));
  await page.mouse.down();
  await page.mouse.move(...at(0.75), { steps: 5 });
  await page.mouse.move(...at(0.5), { steps: 5 });
  await says(0);
  await page.mouse.up();
  await says(1, Number(await input.inputValue()));
  // Let go outside the slider.
  await page.mouse.move(...at(0.5));
  await page.mouse.down();
  await page.mouse.move(box.x + box.width + 100, box.y + 200, { steps: 5 });
  await says(1, 20);
  await page.mouse.up();
  await says(2, 40);
  await page.clock.runFor(2000);
  await says(2, 40);
  // Moved by neither pointer nor key, as by a screen reader's gesture.
  await input.fill("7");
  await page.clock.runFor(1);
  await says(3, 7);

  // A finger's drag while another finger already rests elsewhere: that one is the screen's first, not the slider's.
  const touch = await page.context().newCDPSession(page);
  const rests = { x: 2, y: 2, id: 0 };
  const finger = (part: number, id = 1) => ({ x: at(part)[0], y: at(part)[1], id });
  const touches = (type: "touchStart" | "touchMove" | "touchEnd", ...touchPoints: (typeof rests)[]) =>
    touch.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touches("touchStart", rests);
  await touches("touchStart", rests, finger(0.25));
  for (const part of [0.4, 0.55, 0.75]) await touches("touchMove", rests, finger(part));
  await expect(input).not.toHaveValue("7");
  await page.clock.runFor(2000);
  await says(3, 7);
  // A second finger on the same slider is no new press.
  await touches("touchStart", rests, finger(0.75), finger(0.5, 2));
  await touches("touchMove", rests, finger(0.6), finger(0.5, 2));
  await page.clock.runFor(2000);
  await says(3, 7);
  await touches("touchEnd", finger(0.5, 2));
  await touches("touchMove", rests, finger(0.65));
  await page.clock.runFor(2000);
  await says(3, 7);
  await touches("touchEnd", finger(0.65));
  await says(4, Number(await input.inputValue()));
  await touches("touchEnd");
  await page.clock.runFor(2000);
  await says(4, Number(await input.inputValue()));
});

test("a slider says once that a run of key presses has ended", async ({ page }) => {
  const { input, says, at } = await ending(page);
  await input.press("ArrowRight");
  await page.clock.runFor(900);
  await input.press("ArrowUp");
  await input.press("PageUp");
  await page.clock.runFor(900);
  await says(0);
  await page.clock.runFor(200);
  const first = Number(await input.inputValue());
  await says(1, first);

  // A held key is still being pressed, however long.
  await page.keyboard.down("ArrowLeft");
  await page.keyboard.down("ArrowLeft");
  await page.clock.runFor(5000);
  await says(1, first);
  await page.keyboard.up("ArrowLeft");
  await page.clock.runFor(1100);
  await says(2, first - 2);

  // At once: another key, the focus leaving, a press on it.
  await input.press("Home");
  await page.keyboard.down("Control");
  await says(3, 0);
  await page.keyboard.up("Control");
  await input.press("End");
  await input.blur();
  await says(4, 40);
  await input.press("ArrowDown");
  await page.mouse.move(...at(0.25));
  await page.mouse.down();
  await says(5, 39);
  await page.mouse.up();
  await says(6, Number(await input.inputValue()));
  await page.clock.runFor(2000);
  await says(6, Number(await input.inputValue()));
});

test("a slider says nothing when its value did not change", async ({ page }) => {
  const { input, says, at } = await ending(page);
  // Where the thumb already is: 12 of 40, between the thumb's own half widths at the ends.
  const box = await input.boundingBox();
  if (!box) throw new Error("no slider");
  await page.mouse.click(box.x + 8 + (box.width - 16) * 0.3, at(0)[1]);
  await expect(input).toHaveValue("12");
  await says(0);
  await input.press("Home");
  await page.clock.runFor(1100);
  await says(1, 0);
  await input.press("ArrowLeft");
  await input.press("Home");
  await page.clock.runFor(1100);
  await input.press("Tab");
  await says(1, 0);
});
