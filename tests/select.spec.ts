import { expect, type Page, test } from "@playwright/test";
import { problems } from "../petal/design/rules";

const long = "When the old bakery at the corner of the market square opens in the morning";

/** The words drawn over a select: whether all of them are in the box, and how high the box is. */
const drawn = (page: Page, label: string) =>
  page.getByLabel(label, { exact: true }).evaluate((select) => {
    const face = select.nextElementSibling as HTMLElement;
    return {
      words: face.dataset.words,
      seen: getComputedStyle(face, "::before").content !== "none",
      cut: face.scrollWidth > face.clientWidth + 1 || face.scrollHeight > face.clientHeight + 1,
      height: select.getBoundingClientRect().height,
      face: face.getBoundingClientRect().height,
    };
  });

test("Select shows a long chosen value whole in a narrow column", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/parts/select?size=largest");
  const select = page.getByLabel("Where it was");
  const short = await drawn(page, "Where it was");

  // Pressed where the words are, it is the select that is pressed.
  await select.click();
  await page.keyboard.press("Escape");
  await select.selectOption({ label: long });
  const wrapped = await drawn(page, "Where it was");
  expect(wrapped).toMatchObject({ words: long, seen: true, cut: false });
  expect(wrapped.height).toBeGreaterThan(short.height + 10);
  expect(wrapped.height).toBeCloseTo(wrapped.face, 0);
  expect(await problems(expect, page, async () => {})).toEqual([]);

  await select.selectOption("none");
  expect((await drawn(page, "Where it was")).height).toBeCloseTo(short.height, 0);
});

test("Select shows the name of none, and of what is chosen from a list of things", async ({ page }) => {
  await page.goto("/parts/select");
  expect((await drawn(page, "Paid by")).words).toBe("Nobody yet");
  await page.getByLabel("Paid by").selectOption("carla");
  expect((await drawn(page, "Paid by")).words).toBe("Carla Nyström");
});

test("design rule clipped-text looks at the words shown over a select", async ({ page }) => {
  const over = (style: string, words = "Every second week", ink = "transparent") =>
    `<div style="width: 90px"><select aria-label="Repeats" style="width: 100%; height: 44px; color: ${ink}"><option>Every second week</option></select><span data-words="${words}" style="display: block; ${style}">${words}</span></div>`;
  const found = async (html: string) => {
    await page.setContent(`<!doctype html><html lang="en"><body>${html}</body></html>`);
    return (await problems(expect, page, async () => {})).join("\n");
  };
  expect(await found(over(""))).not.toContain("clipped-text");
  expect(await found(over("white-space: nowrap; overflow: hidden"))).toContain("clipped-text");
  // Other words, or the select's own still to be seen: the select is measured as ever.
  expect(await found(over("", "Weekly"))).toContain("clipped-text");
  expect(await found(over("", "Every second week", "black"))).toContain("clipped-text");
  expect(await found(over("color: #ddd"))).toContain("rule contrast:");
});
