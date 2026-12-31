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
/** The controls that the button lies over, as far as their scrolling boxes show them. */
const covered = (button: Locator) =>
  button.evaluate((self) => {
    const a = self.getBoundingClientRect();
    return [...document.querySelectorAll('a[href], button, input, select, label, [role="tab"]')]
      .filter((e) => e !== self && e.checkVisibility({ visibilityProperty: true }))
      .filter((e) => {
        const b = e.getBoundingClientRect();
        let [top, bottom] = [b.top, b.bottom];
        for (let box = e.parentElement; box && box !== document.body; box = box.parentElement) {
          if (getComputedStyle(box).overflowY === "visible") continue;
          const shown = box.getBoundingClientRect();
          [top, bottom] = [Math.max(top, shown.top), Math.min(bottom, shown.bottom)];
        }
        return b.width > 1 && bottom > top && a.left < b.right && a.right > b.left && a.top < bottom && a.bottom > top;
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
    // Links stretched over their rows are controls as wide as the rows, not as their words.
    await page.goto("/parts/back-to-top");
    const rows = page.locator(".link-row");
    for (const n of [12, 20, 28]) {
      await rows.nth(n).evaluate((e) => e.scrollIntoView({ block: "end" }));
      await drawn(page);
      if (!(await toTop(page).isVisible())) continue;
      const a = await box(toTop(page));
      const under = await rows.evaluateAll(
        (all, b) =>
          all.filter((row) => {
            const r = row.getBoundingClientRect();
            return b.x < r.right && b.x + b.width > r.left && b.y < r.bottom && b.y + b.height > r.top;
          }).length,
        a,
      );
      expect(under, `row ${n}`).toBe(0);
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
    // The board fills the window, so the page is moved on by hand: its code follows below it.
    await page.evaluate(() => scrollTo(0, 300));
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

const column = (page: Page, name: string) =>
  page.locator(".column").filter({ has: page.getByRole("region", { name, exact: true }) });
const names = ["To do", "Shopping", "Doing", "Waiting for an answer", "Ready to check", "Done"];

test("lists side by side take widths, a class and a count", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/parts/scroll-columns");
  await expect(page.locator("section.columns.chore-board")).toBeVisible();
  const boxes = [];
  for (const name of names) boxes.push(await box(column(page, name)));
  for (const [n, at] of boxes.entries()) {
    expect(at.y).toBe(boxes[0]?.y);
    if (n) expect(at.x).toBeGreaterThan((boxes[n - 1]?.x ?? 0) + (boxes[n - 1]?.width ?? 0));
    expect(at.x + at.width).toBeLessThanOrEqual(1280);
  }
  // Doing has a share of 1.5, Shopping of 1.
  expect((boxes[2]?.width ?? 0) / (boxes[1]?.width ?? 1)).toBeCloseTo(1.5, 1);

  // The count is read with the heading, not as part of the list's name, and keeps the last word company.
  await expect(page.getByRole("heading", { name: "Ready to check 2", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Ready to check", exact: true })).toBeVisible();
  for (const name of names) {
    const together = await column(page, name)
      .locator("h3")
      .evaluate((heading) => {
        const [words, count] = heading.querySelectorAll("span");
        const last = [...(words?.getClientRects() ?? [])].at(-1);
        const at = count?.getBoundingClientRect();
        return !!last && !!at && at.top < last.bottom && at.bottom > last.top;
      });
    expect(together, name).toBe(true);
  }

  // Where they do not fit at their narrowest, the strip scrolls sideways, and the page does not.
  await page.setViewportSize({ width: 1024, height: 800 });
  const strip = page.locator(".chore-board");
  await expect(strip).toHaveAttribute("data-over", "");
  await strip.evaluate((e) => e.scrollTo(e.scrollWidth, 0));
  expect(await strip.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0);
  expect((await box(column(page, "Done"))).y).toBe((await box(column(page, "To do"))).y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1024);
  const head = await box(column(page, "Done").locator("h3"));
  expect(head.y).toBeCloseTo((await box(column(page, "Done"))).y, 0);
});

test("a column is marked while something may be dropped on it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/parts/scroll-columns");
  const [from, to] = [column(page, "To do"), column(page, "Done")];
  const marked = page.locator(".column[data-drop]");
  const over = async (locator: Locator) => {
    const at = await box(locator);
    await page.mouse.move(at.x + at.width / 2, at.y + Math.min(at.height / 2, 200), { steps: 4 });
  };
  await over(page.getByRole("button", { name: "Move To do: chore 1", exact: true }));
  await page.mouse.down();
  // Its own list cannot take it.
  await over(from);
  await expect(marked).toHaveCount(0);
  await over(to.locator("h3"));
  await expect(to).toHaveAttribute("data-drop", "");
  expect(await to.evaluate((e) => getComputedStyle(e, "::after").outlineStyle)).toBe("solid");
  // Passing over the cards inside keeps the mark.
  for (const n of [1, 2, 3]) {
    await over(page.getByRole("button", { name: `Move Done: chore ${n}`, exact: true }));
    await expect(to).toHaveAttribute("data-drop", "");
  }
  await over(page.getByRole("heading", { name: "A board" }));
  await expect(marked).toHaveCount(0);
  await over(to);
  await expect(marked).toHaveCount(1);
  // Let go where nothing takes it: the mark is gone too.
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(marked).toHaveCount(0);

  await over(page.getByRole("button", { name: "Move To do: chore 1", exact: true }));
  await page.mouse.down();
  await over(to.locator("h3"));
  await over(to);
  await page.mouse.up();
  await expect(marked).toHaveCount(0);
  await expect(to.getByRole("button", { name: "Move To do: chore 1", exact: true })).toBeAttached();
  await expect(page.getByRole("heading", { name: "Done 17", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "To do 39", exact: true })).toBeVisible();

  // The other way: pressing a card names the lists it can go to.
  await page.getByRole("button", { name: "Move Shopping: chore 1", exact: true }).click();
  await page.getByRole("menuitem", { name: "Doing" }).click();
  await expect(page.getByRole("heading", { name: "Doing 4", exact: true })).toBeVisible();
});

test("among cards that fill a column the way back to the top always has a place", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/parts/scroll-columns");
  const list = page.getByRole("region", { name: "To do", exact: true });
  const up = page.getByRole("button", { name: "Back to top of To do" });
  // A list that is not long has no line, and no list has a button floating in it.
  await expect(page.locator(".column-top:not([hidden])")).toHaveCount(1);
  await expect(page.locator(".column-body .to-top")).toHaveCount(0);
  await expect(up).toBeHidden();
  const height = await list.evaluate((e) => e.clientHeight);
  await list.evaluate((e) => e.scrollTo(0, e.clientHeight - 1));
  await expect(up).toBeHidden();
  await list.evaluate((e) => e.scrollTo(0, e.clientHeight + 10));
  await expect(up).toBeVisible();
  // Its room was there all along, under the list.
  expect(await list.evaluate((e) => e.clientHeight)).toBe(height);
  await toEnd(page);
  await expect(up).toBeInViewport({ ratio: 1 });
  expect((await box(up)).y).toBeGreaterThanOrEqual((await box(list)).y + height);
  await up.click();
  await expect.poll(() => list.evaluate((e) => e.scrollTop)).toBe(0);
  await expect(list).toBeFocused();
  await expect(up).toBeHidden();

  await page.setViewportSize({ width: 390, height: 700 });
  await expect(page.getByRole("button", { name: "All parts" })).toBeVisible();
  await expect(page.locator(".column-top")).toHaveCount(0);
  // The lists follow one another, each as wide as the page.
  for (const name of names) expect((await box(column(page, name))).width, name).toBe(358);
  const button = page.getByRole("button", { name: "Back to top", exact: true });
  for (let y = 800; y < 2400; y += 130) {
    await page.evaluate((to) => scrollTo(0, to), y);
    await expect(button, `at ${y}`).toBeVisible();
    const under = await button.evaluate((self) => {
      const a = self.getBoundingClientRect();
      return [...document.querySelectorAll("[draggable] button")].filter((card) => {
        const b = card.getBoundingClientRect();
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      }).length;
    });
    expect(under, `at ${y}`).toBe(0);
  }

  // A product's own sticky line under the bar: the name stays below that too, and so does what the keyboard goes to.
  await page.locator(".chore-board").evaluate((e) => e.style.setProperty("--columns-under", "3rem"));
  const card = page.getByRole("button", { name: "Move To do: chore 20", exact: true });
  await card.evaluate((e) => e.scrollIntoView());
  const under = await box(bar(page));
  const name = await box(page.getByRole("heading", { name: "To do 40" }));
  expect(name.y).toBeCloseTo(under.height + 48, 0);
  expect((await box(card)).y).toBeGreaterThanOrEqual(name.y + name.height);
});

test("lists side by side fill the window and show where more is hidden", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/parts/scroll-columns");
  const ends = () =>
    page.locator(".column").evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().bottom)));
  await expect.poll(ends).toEqual(Array(6).fill(900));
  const line = (name: string) =>
    page.getByRole("region", { name, exact: true }).evaluate((e) => {
      const style = getComputedStyle(e);
      return [style.borderTopColor, style.borderBottomColor].map((color) => color !== "rgba(0, 0, 0, 0)");
    });
  await expect.poll(() => line("To do")).toEqual([false, true]);
  expect(await line("Shopping")).toEqual([false, false]);
  const list = page.getByRole("region", { name: "To do", exact: true });
  await list.evaluate((e) => e.scrollTo(0, 100));
  await expect.poll(() => line("To do")).toEqual([true, true]);
  await list.evaluate((e) => e.scrollTo(0, e.scrollHeight));
  await expect.poll(() => line("To do")).toEqual([true, false]);
  // Another height of window, and in a low one the floor shows a few rows.
  await page.setViewportSize({ width: 1440, height: 700 });
  await expect.poll(ends).toEqual(Array(6).fill(700));
  await page.setViewportSize({ width: 1440, height: 360 });
  await expect.poll(async () => (await box(column(page, "Shopping"))).height).toBe(240);
});

/** How far what sticks starts below the bar's lower edge, and whether something else shows in between. */
const under = (stuck: Locator) =>
  stuck.evaluate((part) => {
    const bar = (part.closest(".window") ?? document).querySelector(".top-bar") as HTMLElement;
    const edge = bar.getBoundingClientRect().bottom;
    const at = part.getBoundingClientRect();
    const x = at.left + at.width / 2;
    const between = [0.05, 0.5, 0.95].filter((below) => {
      const found = document.elementFromPoint(x, edge + below);
      return !(bar.contains(found) || part.contains(found));
    });
    return { gap: at.top - edge, between };
  });
/** Makes the bar wrap, onto a line that leaves it no whole number of pixels high. */
const wrap = (top: Locator, high: number) =>
  top.evaluate((bar, height) => {
    bar.querySelector("[data-filler]")?.remove();
    const filler = document.createElement("div");
    filler.dataset.filler = "";
    filler.style.cssText = `flex-basis: 100%; order: 2; height: ${height}px`;
    bar.append(filler);
  }, high);
const drawn = (page: Page) =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

test("nothing shows between the bar and what sticks under it", async ({ page }) => {
  test.setTimeout(120_000);
  const check = async (stuck: Locator, what: string) => {
    // It is in its place a moment after the bar or the page has changed.
    await expect.poll(async () => Math.abs((await under(stuck)).gap), { message: what }).toBeLessThan(1);
    const { gap, between } = await under(stuck);
    // It may go under the bar by a fraction, no more.
    expect(gap, what).toBeLessThanOrEqual(0);
    expect(between, what).toEqual([]);
  };
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    for (const type of ["averia", "alegreya", "clear", "round", "system"]) {
      await page.goto(`/parts/scroll-columns?type=${type}`);
      await expect(page.locator("html")).toHaveAttribute("data-type", type);
      for (const size of ["small", "regular", "large", "largest"]) {
        const what = `${width} ${type} ${size}`;
        await page.evaluate((to) => {
          scrollTo(0, 0);
          document.documentElement.dataset.size = to;
        }, size);
        for (const high of [0, 20.2, 20.7]) {
          await wrap(bar(page), high);
          await drawn(page);
          // The page is scrolled until the first list's name has to stick.
          await page.evaluate(() => {
            const first = document.querySelector(".column") as HTMLElement;
            scrollTo(0, first.getBoundingClientRect().top + scrollY - 20);
          });
          await check(page.locator(".column > h3").first(), `${what} ${high}: a list's name`);
          if (width > 700) await check(page.locator(".side-list"), `${what} ${high}: the side list`);
        }
      }
    }
  }
  // The line under the bar, and what sticks under both.
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto("/parts/top-bar");
  const box = page.getByRole("region", { name: "A page with a top bar" });
  for (const high of [20.2, 20.5, 20.7]) {
    await wrap(box.locator(".top-bar"), high);
    await drawn(page);
    await box.evaluate((e) => e.scrollTo(0, 200));
    await check(box.locator(".top-under"), `${high}: the line under the bar`);
  }
});

test("the bar takes a mark beside the product's name", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/parts/top-bar");
    const link = bar(page).getByRole("link", { name: "Petal", exact: true });
    const mark = link.locator(".top-mark img");
    await expect(mark).toBeVisible();
    await expect(link.locator(".top-mark")).toHaveAttribute("aria-hidden", "true");
    for (const size of ["small", "largest"]) {
      await page.evaluate((to) => {
        document.documentElement.dataset.size = to;
      }, size);
      await drawn(page);
      const line = await link.evaluate((e) => Number.parseFloat(getComputedStyle(e).lineHeight));
      expect((await box(mark)).height).toBeCloseTo(line, 0);
      const high = (await box(bar(page))).height;
      await link.locator(".top-mark").evaluate((e) => e.style.setProperty("display", "none"));
      expect((await box(bar(page))).height, `${width} ${size}`).toBe(high);
      await link.locator(".top-mark").evaluate((e) => e.style.removeProperty("display"));
    }
  }
  // An <svg> in the words' color, beside the first line of a long name.
  const own = page.getByRole("region", { name: "A top bar with a mark" });
  const name = own.getByRole("link", { name: "The house by the lake and everything in it", exact: true });
  const [drawing, words] = [await box(name.locator("svg")), name.locator(".top-lockup > span").last()];
  const text = await box(words);
  expect(text.height).toBeGreaterThan(drawing.height * 1.5);
  expect(drawing.y).toBeCloseTo(text.y, 0);
  expect(drawing.x + drawing.width).toBeLessThanOrEqual(text.x);
});

test("the page's bar stays over the bars of its demos", async ({ page }) => {
  for (const [width, height] of [
    [390, 844],
    [768, 900],
    [1024, 900],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/parts/top-bar");
    // With the second state the page is long enough for a demo to reach the page's bar.
    const state = page.getByRole("region", { name: "A top bar with a mark" });
    await expect(state).toBeAttached();
    const covered = await page.evaluate(() => {
      const top = document.querySelector(".top-bar") as HTMLElement;
      const found: number[] = [];
      for (let y = 0; y < document.documentElement.scrollHeight - innerHeight; y += 8) {
        scrollTo(0, y);
        const bar = top.getBoundingClientRect();
        const over = [0.1, 0.3, 0.5, 0.7, 0.9].some((across) =>
          [0.2, 0.5, 0.8].some((down) => {
            const at = document.elementFromPoint(bar.width * across, bar.top + bar.height * down);
            return !top.contains(at);
          }),
        );
        if (over) found.push(y);
      }
      return found;
    });
    expect(covered, `${width}`).toEqual([]);
  }
});

/** Whether a press at the middle of the button is the button's. */
const takesItsOwn = (button: Locator) =>
  button.evaluate((self) => {
    const r = self.getBoundingClientRect();
    return self.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  });

test("the way back to the top counts only what can be seen, also in a panel over cards", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 600 });
    await page.goto("/parts/back-to-top");
    const own = page.locator("main > .to-top-room .to-top, .part + .to-top-room .to-top");
    const panel = page.getByRole("complementary", { name: "Log" });
    const inPanel = panel.getByRole("button", { name: "Back to top" });
    for (const [name, atLeast] of [
      ["Open the panel", 300],
      ["Open a narrow panel", 100],
    ] as const) {
      // The cards lie where the panel will be.
      await page.getByRole("button", { name }).evaluate((e) => e.scrollIntoView());
      await page.getByRole("button", { name }).click();
      const side = await box(panel);
      expect(side.width).toBeGreaterThanOrEqual(atLeast);
      await panel.evaluate((e) => e.scrollTo(0, e.clientHeight + 100));
      await expect(inPanel).toBeVisible();
      const at = await box(inPanel);
      expect(side.x + side.width - at.x - at.width, `${width} ${name}`).toBeCloseTo(16, 0);
      expect(600 - at.y - at.height, `${width} ${name}`).toBeCloseTo(16, 0);
      await drawn(page);
      // The page's own is beside the panel, or not there at all.
      if (await own.isVisible()) {
        const beside = await box(own);
        expect(beside.x + beside.width, `${width} ${name}`).toBeLessThanOrEqual(side.x);
      }
      await panel.getByRole("button", { name: "Close" }).evaluate((e: HTMLButtonElement) => e.click());
      await expect(panel).toHaveCount(0);
    }
  }
  // Where the page has room beside a narrow panel, its button moves there.
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto("/");
  await toEnd(page);
  await expect(toTop(page)).toBeVisible();
  await page.evaluate(() => {
    const layer = document.createElement("div");
    layer.id = "layer";
    layer.style.cssText = "position: fixed; z-index: 11; inset: 0 0 0 auto; width: 9rem; background: var(--aside)";
    document.body.append(layer);
  });
  const side = await box(page.locator("#layer"));
  await expect.poll(async () => (await box(toTop(page))).x + 44).toBeLessThanOrEqual(side.x);
});

test("the button takes no press from a row that is a link as a whole", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto("/parts/back-to-top");
  const rows = page.locator(".link-row");
  const button = toTop(page);
  const first = await rows.first().evaluate((e) => e.getBoundingClientRect().top + scrollY);
  const last = await rows.last().evaluate((e) => e.getBoundingClientRect().bottom + scrollY);
  for (let y = first - 100; y < last - 300; y += 90) {
    await page.evaluate((to) => scrollTo(0, to), y);
    await drawn(page);
    // It has its strip, so it is there all the way.
    await expect(button, `at ${y}`).toBeVisible();
    expect(await takesItsOwn(button), `at ${y}`).toBe(true);
    const taken = await rows.evaluateAll((all) =>
      all.flatMap((row) => {
        const r = row.getBoundingClientRect();
        const link = row.querySelector("a");
        const middle = r.top + r.height / 2;
        if (middle < 100 || middle > innerHeight) return [];
        return document.elementFromPoint(r.right - 4, middle) === link ? [] : [link?.textContent];
      }),
    );
    expect(taken, `at ${y}`).toEqual([]);
    const under = await button.evaluate((self) => {
      const a = self.getBoundingClientRect();
      return [...document.querySelectorAll(".link-row")].filter((row) => {
        const b = row.getBoundingClientRect();
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      }).length;
    });
    expect(under, `at ${y}`).toBe(0);
  }
  await rows.nth(20).evaluate((e) => e.scrollIntoView({ block: "end" }));
  const row = await box(rows.nth(20));
  await page.mouse.click(row.x + row.width - 4, row.y + row.height / 2);
  await expect(page).toHaveURL(/#report-21$/);

  // Without the strip there is no place among such rows, and the button does not show.
  await page.goto("/parts/back-to-top");
  await page.locator(".to-top-strip").evaluate((e) => e.classList.remove("to-top-strip"));
  await rows.nth(20).evaluate((e) => e.scrollIntoView({ block: "end" }));
  await drawn(page);
  await expect(button).toBeHidden();
});

test("the button stays above a footer that sticks to the bottom", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 700 });
  await page.goto("/parts/back-to-top");
  const list = page.getByRole("region", { name: "A list with a footer" });
  const button = list.getByRole("button", { name: "Back to top" });
  const foot = list.locator(".demo-foot");
  await list.evaluate((e) => e.scrollIntoView({ block: "center" }));
  for (const to of [400, 600, 10_000]) {
    await list.evaluate((e, y) => e.scrollTo(0, y), to);
    await drawn(page);
    await expect(button).toBeVisible();
    const [at, under] = [await box(button), await box(foot)];
    expect(under.y - at.y - at.height, `at ${to}`).toBeGreaterThanOrEqual(15);
  }
  // The page's own footer, fixed or sticky, lifts the page's button the same way.
  for (const position of ["fixed", "sticky"]) {
    await page.goto("/");
    await page.evaluate((how) => {
      const line = document.createElement("footer");
      line.textContent = "All saved";
      line.style.cssText = `position: ${how}; bottom: 0; left: 0; right: 0; height: 40px; background: var(--aside)`;
      document.body.append(line);
      scrollTo(0, innerHeight + 200);
    }, position);
    await expect(toTop(page)).toBeVisible();
    await expect
      .poll(async () => (await box(toTop(page))).y, { message: position })
      .toBeLessThanOrEqual(700 - 40 - 16 - 44);
  }
});

test("in a wide window, too, the strip keeps a place among rows that are links", async ({ page }) => {
  for (const [width, height] of [
    [800, 600],
    [1440, 1080],
    [1920, 1080],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/parts/back-to-top");
    // As wide as the window, so that only the strip can leave a place, and longer, to scroll well past one window.
    await page.locator(".to-top-strip").evaluate((e: HTMLElement) => {
      e.style.marginLeft = `${-e.getBoundingClientRect().left}px`;
      e.style.width = `${document.documentElement.clientWidth}px`;
      const list = e.querySelector("ul");
      for (const row of [...(list?.children ?? [])]) list?.append(row.cloneNode(true), row.cloneNode(true));
    });
    const rows = page.locator(".link-row");
    await rows.nth(80).evaluate((e) => e.scrollIntoView({ block: "end" }));
    await drawn(page);
    await expect(toTop(page), `at ${width}`).toBeVisible();
    expect(await takesItsOwn(toTop(page)), `at ${width}`).toBe(true);
    const at = await box(toTop(page));
    expect(width - at.x - at.width, `at ${width}`).toBeLessThan(40);
    const row = await box(rows.nth(80));
    expect(at.x, `at ${width}`).toBeGreaterThanOrEqual(row.x + row.width - 60);
  }
});

test("in a box full of buttons the button takes a place over the names at the left", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/parts/back-to-top");
  const band = page.getByRole("region", { name: "The days of June" });
  // Made up: 80 names, each with 40 buttons, wider and much higher than the box.
  await band.evaluate((e) => {
    const grid = document.createElement("div");
    grid.style.cssText = "display: grid; grid-template-columns: 10rem repeat(40, 48px); grid-auto-rows: 24px";
    for (let row = 0; row < 80; row++) {
      const name = grid.appendChild(document.createElement("span"));
      name.textContent = `Name ${row + 1}`;
      name.style.cssText = "position: sticky; left: 0; background: var(--field)";
      for (let n = 0; n < 40; n++) grid.appendChild(document.createElement("button")).textContent = `${n + 1}`;
    }
    // As wide as the window, far more than the search from the right gets across.
    e.style.marginLeft = `${-e.getBoundingClientRect().left}px`;
    e.style.width = `${document.documentElement.clientWidth}px`;
    e.style.overflow = "auto";
    e.style.padding = "0";
    e.prepend(grid);
    e.scrollIntoView({ block: "center" });
  });
  const button = band.getByRole("button", { name: "Back to top" });
  for (const [left, top] of [
    [0, 700],
    [900, 900],
  ] as const) {
    await band.evaluate((e, to) => e.scrollTo(to[0], to[1]), [left, top] as const);
    await drawn(page);
    await expect(button, `at ${left}`).toBeVisible();
    expect((await box(button)).x - (await box(band)).x, `at ${left}`).toBeLessThan(40);
    // Buttons scrolled under the names are out of sight: ask what shows at its corners and middle.
    const under = await button.evaluate((self) => {
      const r = self.getBoundingClientRect();
      return [1, r.width / 2, r.width - 1].flatMap((dx) =>
        [1, r.height / 2, r.height - 1].flatMap((dy) => {
          const found = document.elementsFromPoint(r.x + dx, r.y + dy).find((hit) => !self.contains(hit));
          return found?.tagName === "BUTTON" ? [found.textContent] : [];
        }),
      );
    });
    expect(under, `at ${left}`).toEqual([]);
  }
  await button.click();
  await expect.poll(() => band.evaluate((e) => e.scrollTop)).toBe(0);
});

test("the bar puts status on a row of its own on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/parts/top-bar");
  const demo = page.getByRole("region", { name: "A top bar with a status" });
  const top = demo.locator(".top-bar");
  const name = top.getByRole("link", { name: "Home", exact: true });
  const menu = top.getByRole("button", { name: "Pages of Home, now Expenses" });
  const action = top.getByRole("button", { name: "Add expense" });
  const select = top.getByRole("combobox", { name: "Shown" });
  const middle = async (locator: Locator) => {
    const at = await box(locator);
    return at.y + at.height / 2;
  };
  // The bar's height is told to the box a moment after it changes.
  const told = () =>
    expect
      .poll(() =>
        demo.evaluate((e) => {
          const high = e.querySelector(".top-bar")?.getBoundingClientRect().height ?? 0;
          return e.style.getPropertyValue("--top-bar-height") === `${Math.floor(high)}px`;
        }),
      )
      .toBe(true);

  await expect(menu).toBeVisible();
  const first = await middle(name);
  for (const part of [menu, action]) expect(await middle(part)).toBeCloseTo(first, 0);
  const [link, list, end] = [await box(name), await box(select), await box(action)];
  expect(list.y).toBeGreaterThanOrEqual(link.y + link.height);
  // As wide as the row: from where the name starts to where the action ends.
  expect(list.x).toBeCloseTo(link.x, 0);
  expect(list.x + list.width).toBeCloseTo(end.x + end.width, 0);
  expect((await box(top)).height).toBeLessThanOrEqual(664 / 3);
  await expect(top.locator(".top-status label")).toHaveCSS("width", "1px");
  await told();

  // Also at 1024, where the demo's box is narrow: the status shrinks before it leaves the row.
  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(menu).toBeHidden();
    const [status, wide, after] = [await box(top.locator(".top-status")), await box(top), await box(action)];
    // One row: the name, the pages and the action lie within the height of the status, which is a list and a line.
    for (const part of [name, top.getByRole("link", { name: "People" }), action]) {
      expect(await middle(part)).toBeGreaterThan(status.y);
      expect(await middle(part)).toBeLessThan(status.y + status.height);
    }
    expect(status.x).toBeGreaterThanOrEqual(after.x + after.width);
    expect(wide.x + wide.width - status.x - status.width).toBeLessThan(40);
    await told();
  }
});

test("over 700 px nothing in the bar lies over where one is when it has a status too", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/parts/top-bar");
  const demo = page.getByRole("region", { name: "A top bar with a status" });
  await expect(demo.getByRole("combobox", { name: "Shown" })).toBeVisible();
  // No bar here has both, so the page's own Trail, or plain words, is put where TopBar draws `where`. The box is taken
  // out of its column, to be as wide as a window.
  const found = await demo.evaluate((e) => {
    const bar = e.querySelector(".top-bar") as HTMLElement;
    const pages = bar.querySelector(".top-pages") as HTMLElement;
    const trail = document.querySelector(".app > .top-bar .trail") as HTMLElement;
    const action = bar.querySelector(".top-actions") as HTMLElement;
    const status = bar.querySelector(".top-status") as HTMLElement;
    const where = document.createElement("div");
    where.className = "top-where";
    action.before(where);
    Object.assign(e.style, { position: "fixed", top: "0", left: "0", zIndex: "20" });
    const wrong: string[] = [];
    const rows: { about: string; paged: boolean; width: number; one: boolean; high: number }[] = [];
    for (const kind of ["trail", "words"])
      for (const paged of [false, true]) {
        where.replaceChildren(
          kind === "trail" ? trail.cloneNode(true) : "Everything we spent in the summer by the lake",
        );
        pages.style.display = paged ? "" : "none";
        for (let width = 701; width <= 1400; width += 9) {
          e.style.width = `${width}px`;
          const about = `${kind}${paged ? " and pages" : ""} at ${width}`;
          const words = document.createRange();
          words.selectNodeContents(where);
          for (const part of bar.children) {
            const b = part.getBoundingClientRect();
            if (part === where || !b.width) continue;
            for (const a of words.getClientRects())
              if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1)
                wrong.push(`${part.className} over ${about}`);
          }
          const [all, last, before] = [bar, status, action].map((part) => part.getBoundingClientRect()) as [
            DOMRect,
            DOMRect,
            DOMRect,
          ];
          if (bar.scrollWidth > bar.clientWidth) wrong.push(`wider than the bar: ${about}`);
          if (all.right - last.right > 40) wrong.push(`status not at the far right: ${about}`);
          const one = before.top < last.bottom && before.bottom > last.top;
          rows.push({ about, paged, width, one, high: all.height });
        }
      }
    return { wrong: [...new Set(wrong)], rows };
  });
  expect(found.wrong).toEqual([]);
  // A third of a phone's height at most, and one row wherever there is room: without pages at every such width.
  expect(found.rows.filter((row) => row.high > 664 / 3)).toEqual([]);
  expect(found.rows.filter((row) => !row.one && (!row.paged || row.width > 1000))).toEqual([]);
});
