// The Menu opened at an element instead of under a button of its own.
import { expect, type Page, test } from "@playwright/test";

const card = (page: Page) => page.getByRole("button", { name: "Water the plants" });
const menu = (page: Page) => page.getByRole("menu", { name: "What to do with the chore" });
const item = (page: Page, name: string) => page.getByRole("menuitem", { name, exact: true });

test("Petal: a Menu that can open at any element", async ({ page }) => {
  await page.goto("/parts/menu");
  // The release of the right button must not close it again.
  await card(page).click({ button: "right" });
  await expect(item(page, "Start")).toBeFocused();
  await expect(menu(page)).toBeVisible();
  const at = await card(page).boundingBox();
  const box = await menu(page).boundingBox();
  expect(Math.abs((box?.y ?? 0) - (at?.y ?? 0) - (at?.height ?? 0))).toBeLessThan(12);

  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await expect(card(page)).toBeFocused();

  // The same card again, by keyboard, and through the submenu.
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await expect(item(page, "Done")).toBeFocused();
  // Escape in the submenu closes only that.
  await page.keyboard.press("Escape");
  await expect(item(page, "Move to")).toBeFocused();
  await expect(menu(page)).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Moved to Done")).toBeVisible();
  await expect(menu(page)).toBeHidden();
  await expect(card(page)).toBeFocused();

  // A press elsewhere closes it, with its submenu.
  await card(page).click();
  await item(page, "Move to").hover();
  await expect(item(page, "Done")).toBeVisible();
  await page.mouse.click(5, 300);
  await expect(menu(page)).toBeHidden();
  await expect(item(page, "Done")).toBeHidden();
  await card(page).click();
  await expect(menu(page)).toBeVisible();
  await expect(item(page, "Done")).toBeHidden();
});

test.describe("on a touch phone", () => {
  test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });

  test("a menu opened while the finger is down stays when it lifts", async ({ page }) => {
    await page.goto("/parts/menu");
    await card(page).evaluate((element) => element.scrollIntoView({ block: "center" }));
    const box = await card(page).boundingBox();
    if (!box) throw new Error("not on the page");
    const cdp = await page.context().newCDPSession(page);
    const touchPoints = [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints });
    // As a long press does: this browser sends no such event of its own for a finger that only the test holds.
    await card(page).dispatchEvent("contextmenu");
    await expect(menu(page)).toBeVisible();
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(300);
    await expect(menu(page)).toBeVisible();
    await item(page, "Start").tap();
    await expect(page.getByText("Started")).toBeVisible();
    await expect(menu(page)).toBeHidden();
  });
});
