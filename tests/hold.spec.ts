// What a held button says, and that saying it never changes its size.
import { expect, type Locator, test } from "@playwright/test";

/** Takes the button through every state and tries its words and width in each. */
async function says(button: Locator, verb: string) {
  const shown = button.locator('[data-shown="true"]');
  const status = button.locator("..").getByRole("status");
  await expect(button).toHaveAccessibleDescription(`Hold for one second to ${verb}.`);
  const width = async () => (await button.boundingBox())?.width;
  const before = await width();

  await button.hover();
  await button.page().mouse.down();
  await expect(shown).toHaveText("Keep holding");
  await expect(status).toHaveText("Keep holding");
  expect(await width()).toBe(before);
  await button.page().mouse.up();

  await button.click();
  await expect(shown).toHaveText(`Hold to ${verb}`);
  await expect(status).toHaveText(`Hold to ${verb}`);
  expect(await width()).toBe(before);

  // As a screen reader presses: a click with nothing held, detail 0.
  await button.dispatchEvent("click");
  await expect(shown).toHaveText(`Press again to ${verb}`);
  await expect(status).toHaveText(`Press again to ${verb}`);
  expect(await width()).toBe(before);
}

test("a held button says what it does, and delete when it is not told", async ({ page }) => {
  await page.goto("/parts/confirm");
  const start = page.locator(".hold").filter({ hasText: "Start game" });
  await says(start, "start");
  await says(page.locator(".hold").filter({ hasText: /^Delete group(?! the)/ }), "delete");

  await start.hover();
  await page.mouse.down();
  await expect(page.getByText("Game started")).toBeVisible();
  await page.mouse.up();
});
