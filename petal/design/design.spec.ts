// The rules of DESIGN.md on every screen of a product, at each width, by day and by lamplight. A product's own
// browser test calls designTests with its list of addresses; DESIGN.md shows how.
import { type BrowserPage, type Expect, problems } from "./rules";

interface Page extends BrowserPage {
  setViewportSize(size: { width: number; height: number }): Promise<void>;
  emulateMedia(options: { reducedMotion?: "reduce"; colorScheme?: "light" | "dark" }): Promise<void>;
  goto(address: string): Promise<unknown>;
}

/** Playwright's `test` and `expect`, handed in by the caller. */
export interface Runner {
  test: {
    (title: string, body: (fixtures: { page: Page }) => Promise<void>): void;
    describe: { configure(options: { mode: "parallel" }): void };
  };
  expect: Expect;
}

const lights = [
  ["by day", "light"],
  ["by lamplight", "dark"],
] as const;

export function designTests({ test, expect }: Runner, addresses: readonly string[]): void {
  test.describe.configure({ mode: "parallel" });

  // biome-ignore lint/correctness/noEmptyPattern: Playwright wants a pattern here
  test("design: there is a screen to look at", async ({}) => {
    expect(addresses.length).toBeGreaterThan(0);
  });

  for (const address of addresses) {
    for (const width of [390, 768, 1024, 1280, 1440]) {
      for (const [light, colorScheme] of lights) {
        test(`design: ${address} at ${width} ${light}`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 });
          await page.emulateMedia({ colorScheme });
          const found = await problems(expect, page, () => page.goto(address));
          expect(found.join("\n"), `${address} at ${width} ${light} breaks DESIGN.md`).toBe("");
        });
      }
    }
  }
}
