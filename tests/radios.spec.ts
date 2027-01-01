import { expect, type Locator, type Page, test } from "@playwright/test";
import { lookChoices } from "../petal/ui/look";

const state = (page: Page, name: string) => page.locator(`section[data-name="${name}"]`);
const narrow = (page: Page) => state(page, "Compact in a narrow column");
const off = (page: Page) => state(page, "Compact, one switched off");

/** Where the row, its choices and the words in them are, and how many lines the words take. */
const measure = (group: Locator) =>
  group.locator(".radios").evaluate((radios) => {
    const row = radios.querySelector(".across") as HTMLElement;
    const around = radios.parentElement as HTMLElement;
    return {
      box: around.getBoundingClientRect().width,
      row: row.getBoundingClientRect().width,
      spills: row.scrollWidth - row.clientWidth,
      choices: [...row.children].map((choice) => {
        const words = choice.querySelector("span") as HTMLElement;
        const range = document.createRange();
        range.selectNodeContents(words);
        const lines = [...range.getClientRects()];
        const { top, left, right, width, height } = choice.getBoundingClientRect();
        return {
          top,
          width,
          height,
          lines: new Set(lines.map((line) => Math.round(line.top))).size,
          inside: lines.every((line) => line.left >= left - 0.5 && line.right <= right + 0.5),
          cut: choice.scrollHeight - choice.clientHeight,
        };
      }),
    };
  });

test("compact radios keep two short choices on one line in 240 px", async ({ page }) => {
  await page.goto("/parts/radios");
  await page.evaluate(() => document.fonts.ready);
  const { box, row, spills, choices } = await measure(narrow(page));
  expect(box).toBe(240);
  expect(row).toBeLessThanOrEqual(240);
  expect(spills).toBe(0);
  expect(choices).toHaveLength(2);
  const [play, edit] = choices;
  expect(play?.top).toBe(edit?.top);
  for (const choice of choices) {
    expect(choice.lines).toBe(1);
    expect(choice.inside).toBe(true);
    expect(choice.height).toBeGreaterThanOrEqual(44);
    expect(choice.width).toBeGreaterThanOrEqual(44);
  }
  await expect(narrow(page).locator("input").first()).toHaveCSS("opacity", "0");
  // A press anywhere on the other choice moves the mark to it.
  await narrow(page)
    .locator(".radio")
    .last()
    .click({ position: { x: 4, y: 4 } });
  await expect(narrow(page).getByRole("radio", { name: "Edit position" })).toBeChecked();
  // The choice with longer words is the wider one.
  await narrow(page)
    .locator(".radio > span")
    .first()
    .evaluate((span) => {
      span.textContent = "Yes";
    });
  const [short, long] = (await measure(narrow(page))).choices;
  expect(long?.width).toBeGreaterThan(short?.width ?? 0);
});

test("compact radios wrap long words inside their own choice", async ({ page }) => {
  await page.goto("/parts/radios?size=largest&type=round");
  await page.evaluate(() => document.fonts.ready);
  for (const words of [
    ["Play through", "Edit position"],
    ["No", "Everyone who has not yet paid their share of the bill"],
    ["Donaudampfschifffahrtsgesellschaft", "Kapitänswitwenversorgungsanstalt"],
    ["Yes", "Donaudampfschifffahrtsgesellschaft"],
  ]) {
    await narrow(page)
      .locator(".radio > span")
      .evaluateAll((spans, words) => {
        for (const [at, span] of spans.entries()) span.textContent = words[at] ?? "";
      }, words);
    const { box, row, spills, choices } = await measure(narrow(page));
    const said = words.join(" / ");
    expect(row, said).toBeLessThanOrEqual(box);
    expect(spills, said).toBe(0);
    expect(new Set(choices.map((c) => c.top)).size, said).toBe(1);
    expect(new Set(choices.map((c) => c.height)).size, said).toBe(1);
    expect(Math.max(...choices.map((c) => c.lines)), said).toBeGreaterThan(1);
    for (const choice of choices) {
      expect(choice.inside, said).toBe(true);
      expect(choice.cut, said).toBeLessThanOrEqual(0);
      expect(choice.width, said).toBeGreaterThanOrEqual(44);
    }
    // A very short word stays whole beside a long one.
    if ((words[0]?.length ?? 0) <= 3) expect(choices[0]?.lines, said).toBe(1);
  }
});

test("compact radios work with the keyboard and keep their names", async ({ page }) => {
  await page.goto("/parts/radios");
  const group = off(page).getByRole("group", { name: "How the share is paid" });
  const cash = group.getByRole("radio", { name: "Cash" });
  const card = group.getByRole("radio", { name: "Card" });
  await expect(group.getByRole("radio", { name: "Bank transfer" })).toBeDisabled();
  // From the chosen one of the group before, Tab reaches the chosen one of this group.
  await narrow(page).getByRole("radio", { name: "Play through" }).focus();
  await page.keyboard.press("Tab");
  await expect(cash).toBeFocused();
  const choice = group.locator(".radio").first();
  await expect(choice).toHaveCSS("outline-style", "solid");
  await expect(choice).toHaveCSS("z-index", "1");
  await page.keyboard.press("ArrowRight");
  await expect(card).toBeChecked();
  await expect(card).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(cash).toBeChecked();
  // No circle is drawn, for the one that is off either.
  for (const input of await group.getByRole("radio").all()) await expect(input).toHaveCSS("opacity", "0");
});

test("the chosen compact radio stands out in every color set", async ({ page }) => {
  for (const colors of Object.keys(lookChoices.colors))
    for (const light of ["day", "lamplight"]) {
      await page.goto(`/parts/radios?colors=${colors}&light=${light}`);
      await expect(off(page).locator(".radio")).toHaveCount(3);
      const ratios = await off(page).evaluate((section) => {
        const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        if (!pen) throw new Error("no canvas");
        const light = (color: string) => {
          pen.fillStyle = color;
          pen.fillRect(0, 0, 1, 1);
          const [r = 0, g = 0, b = 0] = [...pen.getImageData(0, 0, 1, 1).data].map((x) =>
            x <= 10 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4,
          );
          return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
        };
        const ratio = (a: string, b: string) => Math.max(light(a) / light(b), light(b) / light(a));
        const [chosen, away, other] = [...section.querySelectorAll(".radio")].map((e) => getComputedStyle(e));
        if (!chosen || !away || !other) throw new Error("not three choices");
        const hover = getComputedStyle(document.documentElement).getPropertyValue("--tab-hover");
        const edge = [away.backgroundColor, other.backgroundColor, hover].map((g) => ratio(chosen.borderTopColor, g));
        // The words of one that is off, as it is and as it would be if chosen.
        const words = [away.backgroundColor, chosen.backgroundColor].map((g) => ratio(away.color, g));
        return { edge: Math.min(...edge), words: Math.min(...words) };
      });
      expect(ratios.edge, `edge, ${colors} by ${light}`).toBeGreaterThanOrEqual(3);
      expect(ratios.words, `words, ${colors} by ${light}`).toBeGreaterThanOrEqual(4.5);
    }
});

test("the chosen compact radio is underlined in forced colors", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/parts/radios");
  const words = narrow(page).locator(".radio > span");
  await expect(words.first()).toHaveCSS("text-decoration-line", "underline");
  await expect(words.last()).toHaveCSS("text-decoration-line", "none");
  await narrow(page).locator(".radio").last().click();
  await expect(words.first()).toHaveCSS("text-decoration-line", "none");
  await expect(words.last()).toHaveCSS("text-decoration-line", "underline");
});
