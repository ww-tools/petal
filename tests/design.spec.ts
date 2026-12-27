// The rules of design/DESIGN.md on every screen listed in design-pages.json. Add each new screen there.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { problems } from "./design-rules";

const addresses: string[] = JSON.parse(readFileSync(new URL("design-pages.json", import.meta.url), "utf8"));
const lights = [
  ["by day", "light"],
  ["by lamplight", "dark"],
] as const;

test.describe.configure({ mode: "parallel" });

test("design: there is a screen to look at", () => {
  expect(addresses.length).toBeGreaterThan(0);
});

for (const address of addresses) {
  for (const width of [390, 768, 1024, 1280, 1440]) {
    for (const [light, colorScheme] of lights) {
      test(`design: ${address} at ${width} ${light}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme });
        const found = await problems(page, () => page.goto(address));
        expect(found.join("\n"), `${address} at ${width} ${light} breaks design/DESIGN.md`).toBe("");
      });
    }
  }
}
