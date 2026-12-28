// What PageHead promises about its note.
import { expect, type Locator, test } from "@playwright/test";

/** Where the first line of words in an element stands. */
const line = (part: Locator) =>
  part.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const { top, bottom, left, right } = range.getClientRects()[0] as DOMRect;
    return { top, bottom, left, right };
  });

test("a page head shows a note beside its title", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto("/parts/page-head");
  const state = page.locator("#state-with-a-note");
  const title = state.getByRole("heading", { level: 1, name: "Cards", exact: true });
  const note = state.getByText("214 cards");
  const head = state.locator("header");
  const action = state.getByRole("button", { name: "Add card" });

  let [name, beside] = [await line(title), await line(note)];
  expect(beside.left).toBeGreaterThan(name.right);
  expect(beside.top).toBeLessThan(name.bottom);
  const [box, button] = [await head.boundingBox(), await action.boundingBox()];
  expect((button?.x ?? 0) + (button?.width ?? 0)).toBeCloseTo((box?.x ?? 0) + (box?.width ?? 0), 0);

  // The long one has no room on a phone: under the title, then the action, and nothing sideways.
  await page.setViewportSize({ width: 390, height: 800 });
  const long = page.locator("#state-long-title-and-note");
  const heading = long.getByRole("heading", {
    level: 1,
    name: "Everything we learned on the trip along the Donau",
    exact: true,
  });
  const words = long.locator("header p");
  await expect.poll(async () => (await words.boundingBox())?.width).toBeLessThan(390);
  const under = await words.boundingBox();
  const above = await heading.boundingBox();
  const after = await long.getByRole("button", { name: "Practise" }).boundingBox();
  expect(under?.y).toBeGreaterThanOrEqual((above?.y ?? 0) + (above?.height ?? 0));
  expect(after?.y).toBeGreaterThanOrEqual((under?.y ?? 0) + (under?.height ?? 0));
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

  // A short title with a note too long to stand beside it: the action stays at the far side, above the note's end.
  await words.evaluate((element) => {
    (element.previousElementSibling as HTMLElement).textContent = "Cards";
    element.textContent = "Last practised on Saturday evening at the lake";
  });
  [name, beside] = [await line(long.locator("h1")), await line(words)];
  const stays = await long.getByRole("button", { name: "Practise" }).boundingBox();
  expect(beside.top).toBeGreaterThanOrEqual(name.bottom - 1);
  expect(stays?.x).toBeGreaterThan(name.right);
  expect(stays?.y).toBeLessThan(beside.top);
});
