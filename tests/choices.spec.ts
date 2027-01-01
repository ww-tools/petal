import { expect, type Locator, test } from "@playwright/test";

const answers = (page: import("@playwright/test").Page) =>
  page.locator("#state-in-a-wide-box").getByRole("group", { name: "How often is the rent added?" });

/** Where each answer's name and effect begin and end. */
const places = (set: Locator) =>
  set.locator(".choice").evaluateAll((all) =>
    all.map((answer) => {
      const [name, effect] = ["strong", "strong + span"].map((part) =>
        (answer.querySelector(part) as Element).getBoundingClientRect(),
      );
      return { name, effect };
    }),
  );

test("answers show name and effect side by side in a wide box and stacked in a narrow one", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/parts/choices");
  const set = answers(page);
  const sized = (rem: number) =>
    set.evaluate((element, width) => {
      (element.parentElement as HTMLElement).style.width = `${width}rem`;
    }, rem);

  await sized(48);
  const wide = await places(set);
  expect(wide.length).toBe(2);
  expect(new Set(wide.map((at) => at.name?.left)).size).toBe(1);
  expect(new Set(wide.map((at) => at.effect?.left)).size).toBe(1);
  for (const { name, effect } of wide) {
    expect(effect?.left).toBeGreaterThan(name?.right ?? Number.NaN);
    expect(effect?.top).toBeLessThan(name?.bottom ?? Number.NaN);
  }

  await sized(20);
  for (const { name, effect } of await places(set)) {
    expect(effect?.left).toBe(name?.left);
    expect(effect?.top).toBeGreaterThanOrEqual(name?.bottom ?? Number.NaN);
  }

  // In a box sized by what is in it, the set does not shrink to nothing.
  await set.evaluate((element) => {
    (element.parentElement as HTMLElement).style.width = "max-content";
  });
  expect((await set.boundingBox())?.width).toBeGreaterThan(200);
});

test("a set in a small box is no wider than the box", async ({ page }) => {
  for (const [width, size] of [
    [390, "largest"],
    [320, "regular"],
  ] as const) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto(`/parts/choices?size=${size}`);
    await expect(answers(page)).toBeVisible();
    // Boxes that do not get narrower than what is in them asks for.
    for (const around of ["grid", "flex", "fieldset"]) {
      const measured = await answers(page).evaluate((set, kind) => {
        const box = set.parentElement as HTMLElement;
        const outer = document.createElement(kind === "fieldset" ? "fieldset" : "div");
        const item = document.createElement("div");
        outer.style.cssText = "margin: 0; padding: 0; border: 0";
        if (kind !== "fieldset") outer.style.display = kind;
        item.style.flex = "1";
        box.append(outer);
        outer.append(item);
        item.append(set);
        const found = {
          set: set.getBoundingClientRect().width,
          box: box.getBoundingClientRect().width,
          page: document.documentElement.scrollWidth,
        };
        // Back as it was, for the next kind.
        box.append(set);
        outer.remove();
        return found;
      }, around);
      expect(measured.set, `${around} at ${width}`).toBeLessThanOrEqual(measured.box);
      expect(measured.page, `${around} at ${width}`).toBe(width);
    }
  }
});

test("the recommended answer stands out and stays readable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const colors of ["pink-and-cream", "gold-and-rose", "strawberries", "sage", "plum", "linen"])
    for (const light of ["day", "lamplight"]) {
      await page.goto(`/parts/choices?colors=${colors}&light=${light}`);
      const answer = answers(page).locator(".choice").first();
      const mark = answer.getByText("Recommended", { exact: true });
      const seen = () =>
        mark.evaluate((element) => {
          // Painted on a canvas, so that any way a color is written gives its red, green and blue.
          const canvas = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
          const light = (color: string) => {
            canvas.fillStyle = color;
            canvas.fillRect(0, 0, 1, 1);
            const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((byte) => {
              const part = byte / 255;
              return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * (r as number) + 0.7152 * (g as number) + 0.0722 * (b as number) + 0.05;
          };
          const button = element.closest("button") as HTMLElement;
          const [words, ground] = [getComputedStyle(element).color, getComputedStyle(button).backgroundColor];
          const [a, b] = [light(words), light(ground)];
          return {
            ground,
            other: words !== getComputedStyle(button).color,
            contrast: Math.max(a, b) / Math.min(a, b),
          };
        });
      const check = async (state: string) => {
        const { ground, other, contrast } = await seen();
        expect(other, `${state}, ${colors} by ${light}`).toBe(true);
        expect(contrast, `${state}, ${colors} by ${light}`).toBeGreaterThanOrEqual(4.5);
        return ground;
      };
      // It starts chosen; the other two are tried on the same answer with the mark of that taken off.
      const chosen = await check("chosen");
      await answer.evaluate((element) => element.setAttribute("aria-pressed", "false"));
      await page.mouse.move(0, 0);
      const plain = await check("plain");
      await answer.hover();
      const pointed = await check("pointed at");
      expect(new Set([chosen, plain, pointed]).size).toBe(3);
    }
});

test("stacked answers keep each effect below its label in a wide box", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/parts/choices");
  const set = page.locator("#state-stacked-in-a-wide-box").getByRole("group");
  await set.evaluate((element) => {
    (element.parentElement as HTMLElement).style.width = "48rem";
  });
  const answers = await places(set);
  expect(answers.length).toBe(2);
  for (const { name, effect } of answers) {
    expect(effect?.left).toBe(name?.left);
    expect(effect?.top).toBeGreaterThanOrEqual(name?.bottom ?? Number.NaN);
  }
  // The first answer is both the recommended and the chosen one: the marks follow its effect, one under the other.
  const [effect, recommended, chosen] = await set
    .locator(".choice")
    .first()
    .locator(".choice-words > span")
    .evaluateAll((all) => all.map((part) => part.getBoundingClientRect()));
  expect(recommended?.left).toBe(effect?.left);
  expect(chosen?.left).toBe(effect?.left);
  expect(recommended?.top).toBeGreaterThanOrEqual(effect?.bottom ?? Number.NaN);
  expect(chosen?.top).toBeGreaterThanOrEqual(recommended?.bottom ?? Number.NaN);
});
