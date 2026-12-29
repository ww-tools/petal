// Run in Chromium, Playwright's own. Its date box takes month, day and year in that order in en-US.
import { expect, test } from "@playwright/test";

test.use({ locale: "en-US" });

test("a date field saves only a whole date and keeps the old one when half typed", async ({ page, browserName }) => {
  expect(browserName).toBe("chromium");
  await page.goto("/parts/date-field");
  const state = page.locator("#state-working");
  const box = state.getByLabel("Leaving");
  const saved = state.getByRole("status");
  const line = state.locator("[aria-live]");
  // How often the saved words changed: once for each save.
  await saved.evaluate((element) => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    new MutationObserver(() => seen.push(element.textContent ?? "")).observe(element, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  const saves = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  const leave = () => page.getByRole("heading", { level: 1 }).click();
  /** Empties the box and types the month only. */
  const half = async () => {
    await box.fill("");
    await box.pressSequentially("03");
  };

  await half();
  await leave();
  await expect(box).toHaveValue("2027-05-03");
  await expect(line).toHaveText("Not a whole date. Kept May 3, 2027.");
  await expect(box).toHaveAccessibleDescription("Not a whole date. Kept May 3, 2027.");
  expect(await saves()).toEqual([]);

  // A whole date typed: nothing until Enter, then once. The line goes with the change.
  await box.focus();
  await box.pressSequentially("06092027");
  await expect(line).toHaveText("");
  await page.waitForTimeout(800);
  expect(await saves()).toEqual([]);
  await box.press("Enter");
  await expect(saved).toHaveText("Saved: June 9, 2027");
  await leave();

  // And on leaving.
  await box.focus();
  await box.pressSequentially("07102027");
  await leave();
  await expect(saved).toHaveText("Saved: July 10, 2027");

  // A day that arrives with no key pressed, as from the calendar, is saved without leaving.
  await box.fill("2027-08-11");
  await expect(saved).toHaveText("Saved: August 11, 2027");
  await expect(box).toBeFocused();
  await box.press("Enter");
  await leave();

  // Escape puts the old day back.
  await box.focus();
  await box.pressSequentially("01022027");
  await box.press("Escape");
  await expect(box).toHaveValue("2027-08-11");
  await leave();

  // Emptied and left: no date, once.
  await box.fill("");
  await page.waitForTimeout(800);
  await expect(saved).toHaveText("Saved: August 11, 2027");
  await leave();
  await expect(saved).toHaveText("Saved: no date");
  await box.focus();
  await leave();
  await page.waitForTimeout(800);
  expect(await saves()).toEqual([
    "Saved: June 9, 2027",
    "Saved: July 10, 2027",
    "Saved: August 11, 2027",
    "Saved: no date",
  ]);

  // With no day before, a half typed one is cleared away too.
  await box.pressSequentially("03");
  await leave();
  await expect(line).toHaveText("Not a whole date. Still no date.");
  expect(await box.evaluate((element: HTMLInputElement) => element.validity.badInput)).toBe(false);
});

test("a date outside its limits or not saved brings the old day back", async ({ page }) => {
  await page.goto("/parts/date-field");
  const limited = page.locator("#state-between-two-days");
  const box = limited.getByLabel("Day in May");
  await box.focus();
  await box.pressSequentially("06092027");
  await page.getByRole("heading", { level: 1 }).click();
  await expect(box).toHaveValue("2027-05-14");
  await expect(limited.locator("[aria-live]")).toHaveText("After May 31, 2027. Kept May 14, 2027.");

  const failed = page.locator("#state-cannot-be-saved").getByLabel("Without a connection");
  await failed.fill("2027-06-09");
  // Usable while it saves.
  await expect(failed).toBeEnabled();
  await expect(page.getByText("That was not saved. Check your connection and try again.")).toBeVisible();
  await expect(failed).toHaveValue("2027-05-03");
});
