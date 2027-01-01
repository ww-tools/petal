// What the parts promise that the design rules cannot see.
import { expect, type Locator, type Page, test } from "@playwright/test";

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

/** The page Button's form, and how often it has been sent. */
async function sendingForm(page: Page) {
  await page.goto("/parts/button");
  const state = page.locator("#state-sends-a-form");
  const button = state.getByRole("button", { name: "Send message" });
  await expect(button).toHaveAttribute("type", "submit");
  await page.evaluate(() => {
    document.addEventListener("submit", () => {
      document.body.dataset.sent = String(Number(document.body.dataset.sent ?? 0) + 1);
    });
  });
  const sent = async () => Number((await page.locator("body").getAttribute("data-sent")) ?? 0);
  return { button, field: state.getByLabel("Message to the group"), sent };
}

test("a submit button sends its form", async ({ page }) => {
  const { button, field, sent } = await sendingForm(page);
  const messages = page.locator(".toast").getByText("Message sent");
  await button.click();
  expect(await sent()).toBe(1);
  await expect(messages).toHaveCount(1);
  await expect(button).toBeEnabled();
  await field.press("Enter");
  expect(await sent()).toBe(2);
  await expect(messages).toHaveCount(2);
});

test("a busy submit button does not send again", async ({ page }) => {
  const { button, field, sent } = await sendingForm(page);
  // Not where it is on the screen: the presses may scroll the page.
  const size = async () => {
    const { width, height } = (await button.boundingBox()) ?? {};
    return { width, height };
  };
  const before = await size();
  await button.click();
  await expect(button).toBeDisabled();
  await expect(button).toHaveAttribute("aria-busy", "true");
  await button.click({ force: true });
  await button.press("Enter");
  await button.press("Space");
  await field.press("Enter");
  await button.focus();
  await expect(button).toContainText("1 s");
  expect(await size()).toEqual(before);
  await expect(button).toBeFocused();
  expect(await sent()).toBe(1);
  await expect(button).toBeEnabled();
  await expect(page.locator(".toast").getByText("Message sent")).toHaveCount(1);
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

test("disabled fields cannot be changed", async ({ page }) => {
  const stays = async (path: string, names: string[]) => {
    await page.goto(path);
    const state = page.locator("#state-disabled");
    for (const name of names) {
      const control = state.getByLabel(name, { exact: true });
      await expect(control).toBeDisabled();
      const read = () =>
        control.evaluate((e) => {
          const c = e as HTMLInputElement;
          return `${c.value} ${c.checked}`;
        });
      const before = await read();
      await control.click({ force: true });
      await control.focus();
      await expect(control).not.toBeFocused();
      for (const key of ["x", "ArrowDown", "Space"]) await page.keyboard.press(key);
      expect(await read()).toBe(before);
    }
    // From the last control before the state, Tab goes past everything in it.
    await page.evaluate(() => {
      const state = document.querySelector("#state-disabled") as HTMLElement;
      const before = [...document.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea")].filter(
        (e) => e.compareDocumentPosition(state) === Node.DOCUMENT_POSITION_FOLLOWING && e.checkVisibility(),
      );
      before.at(-1)?.focus();
    });
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest("#state-disabled")))).toBe(false);
  };
  await stays("/parts/field", ["Paid by", "What was agreed"]);
  await stays("/parts/select", ["Currency", "Language"]);
  await stays("/parts/check", ["Settled", "Ask for a receipt"]);
});

test("disabled menu items are skipped and do nothing", async ({ page }) => {
  await page.goto("/parts/menu");
  const trigger = page.getByRole("button", { name: "What to do with the album" });
  await trigger.click();
  const menu = page.getByRole("menu", { name: "What to do with the album" });
  const item = (name: string) => menu.getByRole("menuitem", { name, exact: true });
  // "Print" is first and disabled: the focus starts after it.
  await expect(item("Rename")).toBeFocused();
  for (const name of ["Share", "Leave", "Rename"]) {
    await page.keyboard.press("ArrowDown");
    await expect(item(name)).toBeFocused();
  }
  await page.keyboard.press("ArrowUp");
  await expect(item("Leave")).toBeFocused();

  for (const name of ["Print", "Move to", "Delete"]) {
    await expect(item(name)).toBeDisabled();
    await item(name).hover({ force: true });
    await item(name).click({ force: true, delay: 1200 });
    await expect(item(name)).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  }
  await expect(menu).toBeVisible();
  await expect(page.getByRole("menu", { name: "Move to" })).toBeHidden();
  await expect(page.locator(".toast")).toHaveCount(0);
  // Pressing there has not taken the focus away: the arrow keys still work.
  await expect(item("Leave")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(item("Rename")).toBeFocused();

  // From inside an open submenu, pointing at a disabled item closes it and keeps the keyboard in the menu.
  await item("Share").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("menuitem", { name: "Copy link" }).last()).toBeFocused();
  await item("Move to").hover({ force: true });
  await expect(page.getByRole("menu", { name: "Share" }).last()).toBeHidden();
  await expect(item("Share")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
});

test("in forced colors the menu item with the keyboard is underlined", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/parts/menu");
  await page.getByRole("button", { name: "What to do with the photo" }).press("Enter");
  const menu = page.getByRole("menu", { name: "What to do with the photo" });
  const lines = () =>
    menu
      .locator(":scope > button, :scope > .hold-box > button")
      .evaluateAll((items) => items.map((item) => getComputedStyle(item).textDecorationLine));
  await expect.poll(lines).toEqual(["underline", "none", "none"]);
  await page.keyboard.press("ArrowDown");
  await expect.poll(lines).toEqual(["none", "underline", "none"]);
  // Into the submenu: the item that opened it stays marked.
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("menuitem", { name: "Copy link" })).toHaveCSS("text-decoration-line", "underline");
  await expect.poll(lines).toEqual(["none", "underline", "none"]);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await expect.poll(lines).toEqual(["none", "none", "underline"]);
});

test("a disabled row action is disabled in both places", async ({ page }) => {
  await page.goto("/parts/list");
  await page.getByRole("button", { name: "More for Flour" }).click();
  for (const name of ["Mark as bought", "Delete"]) await expect(page.getByRole("menuitem", { name })).toBeDisabled();
  await page.keyboard.press("Escape");
  const swiped = page.locator('li[data-id="Flour"] .row-actions button');
  await expect(swiped).toHaveCount(2);
  for (const button of await swiped.all()) await expect(button).toBeDisabled();
});

test("pressing a button or choosing a tab changes no width", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const box = async (locator: Locator) => {
    const found = await locator.boundingBox();
    if (!found) throw new Error("not in sight");
    return found;
  };
  // Where the pressed one is and how wide, and where what stands beside it is.
  const stays = async (pressed: Locator, beside: Locator, state: "aria-pressed" | "aria-selected") => {
    await expect(pressed).toHaveAttribute(state, "false");
    const before = [await box(pressed), await box(beside)];
    await pressed.click();
    await expect(pressed).toHaveAttribute(state, "true");
    expect([await box(pressed), await box(beside)]).toEqual(before);
  };
  await page.goto("/parts/button");
  await page.evaluate(() => document.fonts.ready);
  const like = page.getByRole("button", { name: "Like", exact: true });
  await like.scrollIntoViewIfNeeded();
  await stays(like, page.getByRole("button", { name: "Like without a connection" }), "aria-pressed");

  const light = page.getByRole("group", { name: "Light" });
  const day = light.getByRole("button", { name: "Day" });
  const lamplight = light.getByRole("button", { name: "Lamplight" });
  const colors = page.getByRole("combobox", { name: "Colors" }).first();
  await stays(lamplight, colors, "aria-pressed");
  await stays(day, lamplight, "aria-pressed");

  await page.goto("/parts/tabs");
  await page.evaluate(() => document.fonts.ready);
  const strip = page.getByRole("tablist").first();
  const paid = strip.getByRole("tab", { name: "Paid" });
  await paid.scrollIntoViewIfNeeded();
  await stays(paid, strip.getByRole("tab", { name: "All" }), "aria-selected");
  // The highlight ends up exactly under its tab.
  await expect.poll(() => box(strip.locator(".tab-mark"))).toEqual(await box(paid));
});

test("a held dialog stays open on Escape and closes once it is let go", async ({ page }) => {
  await page.goto("/parts/dialog");
  const opener = page.getByRole("button", { name: "Add expense" });
  const dialog = page.getByRole("dialog", { name: "New expense" });
  await opener.click();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Escape");
  // Also when the focus has dropped out of the dialog.
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  // Not `toBeVisible`: a dialog that was closed stays in sight while it leaves.
  await expect(page.locator("dialog[open]")).toHaveCount(1);
  await expect(page.getByText("Expense saved")).toBeVisible();
  await expect(dialog).toBeHidden();

  // Let go: the next opening closes on Escape.
  await opener.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("a dialog gives the first focus to the control it is told", async ({ page }) => {
  await page.goto("/parts/dialog");
  const opener = page.getByRole("button", { name: "Add expense" });
  const dialog = page.getByRole("dialog", { name: "New expense" });
  for (let i = 0; i < 2; i++) {
    await opener.click();
    await expect(dialog.getByRole("spinbutton", { name: "Amount" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  }
});

/** How many pixels of pure red show: the color the test below gives a line, which nothing else has. */
async function red(part: Locator) {
  const png = (await part.screenshot()).toString("base64");
  return part.page().evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height).getContext("2d");
    if (!canvas) throw new Error("no canvas");
    canvas.drawImage(image, 0, 0);
    const pixels = canvas.getImageData(0, 0, image.width, image.height).data;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const [r = 0, g = 0, b = 0] = pixels.subarray(i, i + 3);
      if (r > 200 && g < 60 && b < 60) count++;
    }
    return count;
  }, png);
}

test("a button shows an underline given through its class", async ({ page }) => {
  await page.goto("/parts/button");
  const line = (words: Locator) => words.evaluate((element) => getComputedStyle(element).textDecorationLine);
  const own = page.getByRole("button", { name: "Read the house rules" });
  const plain = page.getByRole("button", { name: "Copy link" });
  expect(await line(own.locator(".busy-words"))).toBe("underline");
  expect(await line(plain.locator(".busy-words"))).toBe("none");

  // What is really drawn. A button shown as a block is the one whose line its inner box would stop.
  const style = () =>
    page.addStyleTag({
      content: ".lined { display: block; text-decoration: underline 3px rgb(255, 0, 0); text-underline-offset: 4px }",
    });
  await style();
  const add = (button: Locator) => button.evaluate((element) => element.classList.add("lined"));
  expect(await red(plain)).toBe(0);
  await add(plain);
  expect(await red(plain)).toBeGreaterThan(20);

  const pictured = page.getByRole("button", { name: "Sign as Anna Berg" });
  await add(pictured);
  expect(await line(pictured.locator(".button-words"))).toBe("underline");
  expect(await red(pictured.locator(".button-words"))).toBeGreaterThan(20);
  expect(await red(pictured.locator(".button-picture"))).toBe(0);

  // Late, the words are unseen and so is their line.
  const slow = page.getByRole("button", { name: "Save slowly" });
  await add(slow);
  expect(await red(slow)).toBeGreaterThan(20);
  await slow.click();
  await expect(slow).toContainText("1 s");
  expect(await red(slow)).toBe(0);

  await page.goto("/parts/confirm");
  await style();
  const hold = page.locator("button.hold:enabled").first();
  await add(hold);
  expect(await line(hold.locator(".hold-words"))).toBe("underline");
  expect(await red(hold)).toBeGreaterThan(20);

  await page.goto("/parts/choices");
  await style();
  const choice = page.locator("button.choice:not([aria-disabled])").first();
  await add(choice);
  expect(await line(choice.locator(".choice-words"))).toBe("underline");
  expect(await red(choice)).toBeGreaterThan(20);
});

test("radios can have a single choice switched off", async ({ page }) => {
  await page.goto("/parts/radios");
  const group = page.getByRole("group", { name: "How you pay back" });
  const cash = group.getByRole("radio", { name: "Cash" });
  const transfer = group.getByRole("radio", { name: "Bank transfer" });
  const card = group.getByRole("radio", { name: "Card" });
  await expect(transfer).toBeDisabled();
  // Forced: Playwright waits for a label's control to be enabled, a person presses all the same.
  await group.getByText("Bank transfer").click({ force: true });
  await expect(transfer).not.toBeChecked();
  await expect(cash).toBeChecked();
  await cash.press("ArrowRight");
  await expect(card).toBeChecked();
  await expect(card).toBeFocused();
  await cash.check();
  await expect(cash).toBeChecked();

  const settled = page.getByRole("group", { name: "Split, already settled" });
  await expect(settled).toHaveAttribute("disabled");
  for (const radio of await settled.getByRole("radio").all()) await expect(radio).toBeDisabled();
});

const oneSign = ["One less", "One more", "Move up", "Move down", "Add a dot"];

/** How far the middle of a button's content is from the middle of the button, sideways. */
const offMiddle = (button: Locator) =>
  button.evaluate((e) => {
    const box = e.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(e.querySelector(".button-words") ?? e.querySelector(".busy-words") ?? e);
    const words = range.getBoundingClientRect();
    return Math.abs(words.left + words.right - box.left - box.right) / 2;
  });

test("a button with one sign is 44 px wide on a touch phone", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  await page.goto("/parts/button");
  const state = page.locator("#state-one-sign");
  for (const name of oneSign) {
    const button = state.getByRole("button", { name });
    const box = await button.boundingBox();
    expect(box?.width, name).toBeGreaterThanOrEqual(44);
    expect(box?.height, name).toBeGreaterThanOrEqual(44);
    expect(await offMiddle(button), name).toBeLessThanOrEqual(1);
  }
  // A link that looks like a button.
  const link = await state.evaluate((e) => {
    const a = e.appendChild(document.createElement("a"));
    a.href = "#";
    a.className = "button";
    a.textContent = "x";
    return a.getBoundingClientRect().width;
  });
  expect(link).toBeGreaterThanOrEqual(44);
  const busy = state.getByRole("button", { name: "Add a dot" });
  await busy.tap();
  await expect(busy.locator(".busy-time")).toBeVisible();
  expect((await busy.boundingBox())?.width).toBeGreaterThanOrEqual(44);
  expect(await offMiddle(busy)).toBeLessThanOrEqual(1);
  await context.close();
});

const touchPhone = { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true };

/** A row 328 px wide that does not wrap, at the end of the Button page at the largest text size. */
async function narrowRow(page: Page, html: string) {
  await page.goto("/parts/button?size=largest");
  await expect(page.locator("html")).toHaveAttribute("data-size", "largest");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate((inside) => {
    const row = document.body.appendChild(document.createElement("div"));
    row.id = "row";
    row.style.cssText = "display: flex; gap: 8px; width: 328px";
    row.innerHTML = inside;
  }, html);
  return page.locator("#row");
}

/** How far the words reach into the side padding or beyond, in px. */
const intoPadding = (button: Locator) =>
  button.evaluate((e) => {
    const box = e.getBoundingClientRect();
    const style = getComputedStyle(e);
    const range = document.createRange();
    range.selectNodeContents(e.querySelector(".busy-words") ?? e);
    const words = range.getBoundingClientRect();
    return Math.max(
      box.left + Number.parseFloat(style.paddingLeft) - words.left,
      words.right - box.right + Number.parseFloat(style.paddingRight),
    );
  });

const beside = "The changes are kept on this phone until they are saved for everyone who lives in the house.";

test("a button beside long text keeps its words inside on a touch phone", async ({ browser }) => {
  const context = await browser.newContext(touchPhone);
  const page = await context.newPage();
  // As Button writes it, and a link with the class.
  for (const button of [
    '<button type="button" class="button"><span class="busy-words">Save changes</span></button>',
    '<a href="#" class="button">Close</a>',
  ]) {
    const row = await narrowRow(page, `<p>${beside}</p>${button}`);
    expect(await intoPadding(row.locator(".button")), button).toBeLessThanOrEqual(0.5);
    expect(await row.evaluate((e) => e.scrollWidth - e.clientWidth), button).toBeLessThanOrEqual(0);
  }
  await page.goto("/parts/button?size=largest");
  const real = page.locator("#state-beside-long-text").getByRole("button", { name: "Save changes" });
  expect(await intoPadding(real)).toBeLessThanOrEqual(0.5);
  await context.close();
});

test("a row of three buttons does not overflow on a touch phone", async ({ browser }) => {
  const context = await browser.newContext(touchPhone);
  const page = await context.newPage();
  const words = ["Save all changes", "Send to everyone", "Keep as a draft"];
  for (const buttons of [
    words.map((w) => `<button type="button" class="button"><span class="busy-words">${w}</span></button>`),
    words.map((w) => `<a href="#" class="button">${w}</a>`),
  ]) {
    const row = await narrowRow(page, buttons.join(""));
    expect(await row.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    for (const button of await row.locator(".button").all()) expect(await intoPadding(button)).toBeLessThanOrEqual(0.5);
  }
  await context.close();
});

test("a button with one sign keeps its width with a mouse", async ({ page }) => {
  await page.goto("/parts/button");
  for (const name of oneSign) {
    const button = page.locator("#state-one-sign").getByRole("button", { name });
    // As wide as its sign and padding ask, which is under the 44 px of a touch screen.
    const [width, asked] = await button.evaluate((e) => {
      const width = e.getBoundingClientRect().width;
      (e as HTMLElement).style.minWidth = "0";
      return [width, e.getBoundingClientRect().width];
    });
    expect(width, name).toBe(asked);
    expect(width, name).toBeLessThan(44);
  }
});
