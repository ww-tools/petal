// Messages closed by hand, one after another. The pointer is left where it pressed: moving it to the next button
// would hide a pile that folds from under it.
import { expect, type Page, test } from "@playwright/test";

const pile = (page: Page) => page.locator(".toasts");
const room = (page: Page) => page.locator(".toast-pile");
const closes = (page: Page) => pile(page).getByRole("button", { name: "Close" });
const height = async (page: Page) => (await room(page).boundingBox())?.height ?? 0;
/** Longer than the 180 ms the height takes. */
const settle = (page: Page) => page.waitForTimeout(400);

/** How high the pile has to be for the messages in it. */
const needed = (page: Page) =>
  room(page).evaluate((box) => {
    const low = box.getBoundingClientRect().bottom;
    return Math.max(0, ...[...box.children].map((message) => low - message.getBoundingClientRect().top));
  });

async function problems(page: Page, count: number): Promise<void> {
  await page.goto("/parts/toast");
  for (let i = 0; i < count; i++) await page.getByRole("button", { name: "Show a problem" }).click();
  await expect(closes(page)).toHaveCount(count);
  await settle(page);
}

/** The middle of the Close of the oldest message, which is at the top. */
async function topClose(page: Page): Promise<{ x: number; y: number }> {
  const box = await closes(page).last().boundingBox();
  if (!box) throw new Error("No message to close.");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function spread(page: Page): Promise<void> {
  await closes(page).first().hover();
  await expect(pile(page)).toHaveAttribute("data-open", "true");
  await settle(page);
}

async function pressTop(page: Page): Promise<{ x: number; y: number }> {
  const at = await topClose(page);
  await page.mouse.click(at.x, at.y);
  await settle(page);
  return at;
}

test("messages stay spread out under a resting pointer after one is closed", async ({ page }) => {
  await problems(page, 4);
  await spread(page);
  const before = await height(page);

  await pressTop(page);
  await expect(closes(page)).toHaveCount(3);
  await expect(pile(page)).toHaveAttribute("data-open", "true");
  expect(await height(page)).toBe(before);

  // A second Close, and a new message, keep the room too.
  await pressTop(page);
  await expect(closes(page)).toHaveCount(2);
  await expect(pile(page)).toHaveAttribute("data-open", "true");
  expect(await height(page)).toBe(before);
  await page.getByRole("button", { name: "Show a problem" }).evaluate((button: HTMLElement) => button.click());
  await expect(closes(page)).toHaveCount(3);
  await settle(page);
  await expect(pile(page)).toHaveAttribute("data-open", "true");
  expect(await height(page)).toBe(before);
});

test("messages fold and give their room back when the pointer leaves", async ({ page }) => {
  await problems(page, 4);
  await spread(page);
  const at = await pressTop(page);
  await expect(pile(page)).toHaveAttribute("data-open", "true");

  await page.mouse.move(10, 10);
  await expect(pile(page)).toHaveAttribute("data-open", "false");
  await settle(page);
  // Three folded messages: the front one and two edges behind it.
  expect(await height(page)).toBe(await needed(page));

  await page.evaluate(({ x, y }) => {
    const beneath = document.createElement("button");
    beneath.textContent = "Beneath";
    beneath.style.cssText = `position: fixed; left: ${x - 20}px; top: ${y - 10}px; width: 40px; height: 20px`;
    beneath.onclick = () => {
      beneath.textContent = "Pressed";
    };
    document.body.append(beneath);
  }, at);
  await page.mouse.click(at.x, at.y);
  await expect(page.getByRole("button", { name: "Pressed" })).toBeVisible();
});

test("messages keep no room after a dialog opens or the last one is closed", async ({ page }) => {
  await problems(page, 3);
  await spread(page);
  const before = await height(page);
  await pressTop(page);
  expect(await height(page)).toBe(before);

  // To a dialog by keyboard, so that the pointer stays.
  await page.getByRole("link", { name: "Dialog", exact: true }).first().press("Enter");
  await page.getByRole("button", { name: "Add expense" }).first().press("Enter");
  await expect(page.locator("dialog[open] .toasts")).toBeVisible();
  await settle(page);
  expect(await height(page)).toBeLessThan(before);
  expect(await height(page)).toBe(await needed(page));

  await problems(page, 2);
  await spread(page);
  await pressTop(page);
  await pressTop(page);
  await expect(closes(page)).toHaveCount(0);
  expect(await height(page)).toBe(0);
});

test("closing a message by keyboard or touch keeps no room", async ({ page, browser }) => {
  await problems(page, 3);
  // The pointer rests on the pile, so only the way of pressing differs from a Close by mouse.
  await spread(page);
  const before = await height(page);
  await closes(page).nth(1).press("Enter");
  await expect(closes(page)).toHaveCount(2);
  await expect(closes(page).nth(1)).toBeFocused();
  await settle(page);
  expect(await height(page)).toBeLessThan(before);
  expect(await height(page)).toBe(await needed(page));

  // By mouse on the same pile the room is kept, so it is the way of pressing that tells.
  const atKeys = await height(page);
  await pressTop(page);
  await expect(closes(page)).toHaveCount(1);
  expect(await height(page)).toBe(atKeys);

  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 664 } });
  const phone = await context.newPage();
  await problems(phone, 3);
  // A tap on the words spreads the pile.
  await pile(phone).locator(".toast-in > span").first().tap();
  await expect(pile(phone)).toHaveAttribute("data-open", "true");
  await settle(phone);
  const spreadOut = await height(phone);
  await closes(phone).last().tap();
  await expect(closes(phone)).toHaveCount(2);
  await settle(phone);
  expect(await height(phone)).toBeLessThan(spreadOut);
  expect(await height(phone)).toBe(await needed(phone));
  await context.close();
});
