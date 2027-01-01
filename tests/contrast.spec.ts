import { expect, test } from "@playwright/test";
import { lookChoices } from "../petal/ui/look";

/**
 * The words, the grounds they stand on, and what lies under the ground, which shows through a see-through one. Names
 * of variables without "--". --warn-text on the usual grounds is in warning.spec.ts.
 */
const pairs: [words: string, grounds: string[], under: string][] = [
  ["ink", ["ground", "aside", "field", "need", "tab", "tab-hover", "btn-2"], "ground"],
  ["ink", ["btn-2"], "aside"],
  // A button in a lifted row of a List, or in a popover.
  ["ink", ["btn-2"], "field"],
  ["ink", ["need-btn", "need-hover"], "need"],
  ["soft", ["ground", "aside", "field", "tab", "tab-hover"], "ground"],
  ["on-btn", ["btn", "btn-hover"], "ground"],
  ["accent-text", ["ground", "need", "tab-hover", "btn-2"], "ground"],
  // A Toast's problem and a wrong entry on --aside or --field; "Recommended" in a chosen answer of Choices on --tab.
  ["accent-text", ["aside", "field", "tab"], "ground"],
  ["accent-text", ["need-btn"], "need"],
  ["cold", ["ground", "aside", "tab", "tab-hover"], "ground"],
  ["leaf-text", ["ground", "tab-hover"], "ground"],
];

test("all words can be read in every color set, by day and by lamplight", async ({ page }) => {
  await page.goto("/");
  const weak = await page.evaluate(
    ({ pairs, sets }) => {
      const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
      if (!pen) throw new Error("no canvas");
      const html = document.documentElement;
      /** A canvas keeps its color when given one it cannot read: two different ones before it then stay two. */
      const paint = (name: string): void => {
        const value = getComputedStyle(html).getPropertyValue(`--${name}`).trim();
        const taken = ["#000000", "#ffffff"].map((before) => {
          pen.fillStyle = before;
          pen.fillStyle = value;
          return pen.fillStyle;
        });
        if (taken[0] !== taken[1])
          throw new Error(`--${name} is "${value}", no color, ${html.dataset.colors} by ${html.dataset.light}`);
        pen.fillRect(0, 0, 1, 1);
      };
      const luminance = (): number => {
        const [r = 0, g = 0, b = 0] = [...pen.getImageData(0, 0, 1, 1).data].map((value) => {
          const c = value / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const found: string[] = [];
      for (const colors of sets)
        for (const light of ["day", "lamplight"]) {
          html.dataset.colors = colors;
          html.dataset.light = light;
          for (const [words, grounds, under] of pairs)
            for (const ground of grounds) {
              paint(under);
              paint(ground);
              const behind = luminance();
              paint(words);
              const front = luminance();
              const ratio = (Math.max(front, behind) + 0.05) / (Math.min(front, behind) + 0.05);
              if (ratio < 4.5) found.push(`${words} on ${ground}, ${colors} by ${light}: ${ratio.toFixed(2)}`);
            }
        }
      return found;
    },
    { pairs, sets: Object.keys(lookChoices.colors) },
  );
  expect(weak).toEqual([]);
});
