// The rules of DESIGN.md on every screen of a product: at each width by day and by lamplight, by day at the largest
// text size, and by day on a touch phone and a touch tablet. A product's own browser test calls designTests with its
// list of addresses; DESIGN.md shows how.
import { lookChoices } from "../ui/look";
import { type BrowserPage, type Expect, problems } from "./rules";

interface Page extends BrowserPage {
  setViewportSize(size: { width: number; height: number }): Promise<void>;
  emulateMedia(options: { reducedMotion?: "reduce"; colorScheme?: "light" | "dark" }): Promise<void>;
  goto(address: string): Promise<unknown>;
  addInitScript(script: (look: string) => void, look: string): Promise<unknown>;
}

/** An iPhone, as far as a browser can be one: the height is what Safari leaves of it. */
const phone = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true };
/** A tablet on its side: products show their wide layout there, and a side column leaves the least room. */
const tablet = { viewport: { width: 1024, height: 698 }, isMobile: true, hasTouch: true };
const touched = [
  ["phone", phone],
  ["tablet", tablet],
] as const;

/** Playwright's `test` and `expect`, handed in by the caller. */
export interface Runner {
  test: {
    (title: string, body: (fixtures: { page: Page }) => Promise<void>): void;
    describe: { (group: () => void): void; configure(options: { mode: "parallel" }): void };
    use(options: typeof phone): void;
  };
  expect: Expect;
}

const lights = [
  ["by day", "light"],
  ["by lamplight", "dark"],
] as const;

// Larger text and other fonts, by day. Narrow is where long words no longer fit; at 1024 a side column leaves the
// least room. Every font at every width and light would take too long.
const types = Object.keys(lookChoices.type) as (keyof typeof lookChoices.type)[];
const largest = [...types.map((type) => ({ width: 390, type })), { width: 1024, type: "averia" }];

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
    for (const { width, type } of largest) {
      const name = `${address} at ${width} in ${type}, largest`;
      test(`design: ${name}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.emulateMedia({ colorScheme: "light" });
        // Remembered before the page's own scripts run, as if chosen on an earlier visit. ?type= and ?size= in
        // the address still go over it.
        await page.addInitScript(
          (look) => {
            try {
              localStorage.setItem("look", look);
            } catch {
              // A page without an address of its own has no storage.
            }
          },
          JSON.stringify({ type, size: "largest" }),
        );
        const found = await problems(expect, page, () => page.goto(address));
        expect(found.join("\n"), `${name} breaks DESIGN.md`).toBe("");
      });
    }
  }

  // Once for each address and device, not for every font and light. Only a context made so has a finger and no mouse.
  for (const [device, context] of touched) {
    test.describe(() => {
      test.use(context);
      for (const address of addresses) {
        test(`design: ${address} on a touch ${device}`, async ({ page }) => {
          await page.emulateMedia({ colorScheme: "light" });
          const found = await problems(expect, page, () => page.goto(address));
          expect(found.join("\n"), `${address} on a touch ${device} breaks DESIGN.md`).toBe("");
        });
      }
    });
  }
}
