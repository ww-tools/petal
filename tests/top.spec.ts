// What stays in sight: the top bar, the way back to the top, and lists that scroll side by side.
import { expect, type Locator, type Page, test } from "@playwright/test";

const bar = (page: Page) => page.locator("body .top-bar").first();
/** The window's own button, which is the last on the page. */
const toTop = (page: Page) => page.getByRole("button", { name: "Back to top" }).last();
const toEnd = (page: Page) => page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
const box = async (locator: Locator) => {
  const found = await locator.boundingBox();
  if (!found) throw new Error("not in sight");
  return found;
};
/** The controls that the button lies over. */
const covered = (button: Locator) =>
  button.evaluate((self) => {
    const a = self.getBoundingClientRect();
    return [...document.querySelectorAll('a[href], button, input, select, label, [role="tab"]')]
      .filter((e) => e !== self && e.checkVisibility({ visibilityProperty: true }))
      .filter((e) => {
        const b = e.getBoundingClientRect();
        return b.width > 1 && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      })
      .map((e) => e.outerHTML.slice(0, 80));
  });

test("the bar is in sight at the end of a long page, a link to a place in the page is not hidden under it, and the button comes, works, moves the keyboard and goes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 500 });
  await page.goto("/");
  await expect(toTop(page)).toBeHidden();
  await toEnd(page);
  await expect(bar(page)).toBeInViewport({ ratio: 1 });
  expect((await box(bar(page))).y).toBe(0);
  await expect(bar(page)).toHaveAttribute("data-moved", "");
  expect((await box(bar(page))).height).toBeLessThan(60);

  // A link to a place in the page: what it leads to starts below the bar.
  await page.evaluate(() => {
    scrollTo(0, 0);
    const link = document.createElement("a");
    link.href = "#messages";
    link.textContent = "To the messages";
    document.querySelector("main")?.prepend(link);
  });
  await page.getByRole("link", { name: "To the messages" }).click();
  const under = await box(bar(page));
  const heading = await box(page.locator("main").getByRole("heading", { name: "Messages" }));
  expect(heading.y).toBeGreaterThanOrEqual(under.y + under.height - 0.5);
  expect(heading.y).toBeLessThan(under.height + 20);

  // More than one window height down, the button comes, at the lower right.
  await page.evaluate(() => scrollTo(0, innerHeight - 10));
  await expect(toTop(page)).toBeHidden();
  await page.evaluate(() => scrollTo(0, innerHeight + 10));
  await expect(toTop(page)).toBeVisible();
  const at = await box(toTop(page));
  expect(at.x).toBeGreaterThan(1024 / 2);
  expect(at.y).toBeGreaterThan(500 / 2);

  await toTop(page).click();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect(toTop(page)).toBeHidden();
  await page.keyboard.press("Tab");
  await expect(bar(page).getByRole("link", { name: "Petal" })).toBeFocused();
});

for (const width of [390, 1280]) {
  test(`the button lies over no control and not over the last row, at ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 600 });
    // Rows of controls from edge to edge, and fields.
    for (const address of ["/", "/parts/look"]) {
      await page.goto(address);
      const high = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 650; y < high; y += 170) {
        await page.evaluate((to) => scrollTo(0, to), y);
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        if (await toTop(page).isVisible()) expect(await covered(toTop(page)), `${address} at ${y}`).toEqual([]);
      }
    }
    await page.goto("/");
    await toEnd(page);
    await expect(toTop(page)).toBeVisible();
    const last = await box(page.locator("main li").last());
    expect((await box(toTop(page))).y).toBeGreaterThanOrEqual(last.y + last.height);
  });
}

test("the keyboard never goes to something hidden under the bar", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 500 });
  await page.goto("/");
  await toEnd(page);
  const links = page.locator("main a");
  await links.last().focus();
  for (let n = (await links.count()) - 1; n > 0; n--) {
    await page.keyboard.press("Shift+Tab");
    const under = await box(bar(page));
    expect((await box(page.locator(":focus"))).y).toBeGreaterThanOrEqual(under.height - 0.5);
  }
  // Going to something in the bar leaves the page where it is.
  await toEnd(page);
  const before = await page.evaluate(() => scrollY);
  await bar(page).getByRole("link", { name: "Petal" }).focus();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => scrollY)).toBe(before);
});

test("for less movement the page is at the top at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1024, height: 500 });
  await page.goto("/");
  await toEnd(page);
  await expect(toTop(page)).toBeVisible();
  const after = await toTop(page).evaluate((button: HTMLButtonElement) => {
    button.click();
    return scrollY;
  });
  expect(after).toBe(0);
});

test("a box that scrolls has its own bar and its own way back", async ({ page }) => {
  await page.goto("/parts/back-to-top");
  const band = page.getByRole("region", { name: "The days of June" });
  const button = band.getByRole("button", { name: "Back to top" });
  await expect(button).toBeHidden();
  await band.evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await expect(button).toBeVisible();
  const [outer, inner] = [await box(band), await box(button)];
  expect(inner.x + inner.width).toBeLessThanOrEqual(outer.x + outer.width);
  expect(inner.y + inner.height).toBeLessThanOrEqual(outer.y + outer.height);
  await button.click();
  await expect.poll(() => band.evaluate((e) => e.scrollTop)).toBe(0);
  await expect(band).toBeFocused();
  await expect(button).toBeHidden();

  await page.goto("/parts/top-bar");
  const window = page.getByRole("region", { name: "A page with a top bar" });
  await window.evaluate((e) => e.scrollTo(0, e.scrollHeight));
  const top = window.locator(".top-bar");
  expect((await box(top)).y).toBeCloseTo((await box(window)).y, -1);
  await expect(window.getByRole("button", { name: "June" })).toBeInViewport();
  // In a narrow window the line under the bar scrolls away, and only the bar stays.
  await page.setViewportSize({ width: 390, height: 800 });
  await window.evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await expect(top).toBeInViewport();
  await expect(window.getByRole("button", { name: "June" })).not.toBeInViewport();
  await expect(top.getByRole("button", { name: "Pages of Home, now Expenses" })).toBeVisible();
});

test("lists side by side scroll each by themselves, with their names in sight", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/parts/scroll-columns");
  const todo = page.getByRole("region", { name: "To do" });
  const done = page.getByRole("region", { name: "Done" });
  const name = page.getByRole("heading", { name: "To do" });
  const before = await box(name);
  await todo.evaluate((e) => e.scrollTo(0, e.scrollHeight));
  expect(await todo.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  expect(await done.evaluate((e) => e.scrollTop)).toBe(0);
  expect((await box(name)).y).toBe(before.y);

  // At the end of a list the wheel moves on to the page: the names stay under the bar.
  for (const [width, height] of [
    [1024, 768],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/parts/scroll-columns");
    await page.locator(".column-body").first().hover();
    for (let n = 0; n < 14; n++) await page.mouse.wheel(0, 200);
    // To the end of the board; on a narrower window the part's code follows below it.
    await page.locator(".columns").evaluate((e) => e.scrollIntoView({ block: "end" }));
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
    const top = await box(bar(page));
    for (const heading of await page.locator(".column > h3").all())
      expect((await box(heading)).y).toBeGreaterThanOrEqual(top.height - 0.5);
  }

  // In a lower window the list has its own way back, which shows its first row, not under the bar or the name.
  await page.setViewportSize({ width: 1024, height: 500 });
  await page.goto("/parts/scroll-columns");
  await todo.evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await toEnd(page);
  await page.locator(".column").first().getByRole("button", { name: "Back to top" }).click();
  await expect.poll(() => todo.evaluate((e) => e.scrollTop)).toBe(0);
  const first = page.getByText("To do: chore 1", { exact: true });
  await expect
    .poll(async () => {
      const under = await box(name);
      return (await box(first)).y - under.y - under.height;
    })
    .toBeGreaterThanOrEqual(-0.5);

  // Narrow: one after another, the page scrolls, and the name stays under the bar.
  await page.setViewportSize({ width: 390, height: 600 });
  await expect(page.getByRole("button", { name: "All parts" })).toBeVisible();
  await page.getByText("To do: chore 20", { exact: true }).evaluate((e) => e.scrollIntoView());
  const under = await box(bar(page));
  expect((await box(name)).y).toBeCloseTo(under.height, 0);
});

test("in a narrow window the list of all parts opens in sight from the bar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/");
  await toEnd(page);
  await expect(toTop(page)).toBeVisible();
  const all = page.getByRole("button", { name: "All parts" });
  await all.click();
  await expect(page.getByRole("navigation", { name: "Parts" }).getByRole("link", { name: "Button" })).toBeInViewport();
  // The button belongs to the page under the list: it lies over none of the list, and comes back with the page.
  await expect(toTop(page)).toBeHidden();
  await all.click();
  await expect(toTop(page)).toBeVisible();
});
