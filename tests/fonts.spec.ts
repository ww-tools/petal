// The fonts may arrive long after the first paint. Nothing may move then, on any part at any width.
import { type Browser, expect, test } from "@playwright/test";
import { entries } from "../src/catalogue";

const slow = 1000;
const sizes = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];
const addresses = ["/", ...entries.map((entry) => `/parts/${entry.slug}`), "/parts/opening?trip=long"];
const pages = sizes.flatMap((size) => addresses.map((address) => ({ address, size })));

/** Opens a page whose fonts are late and adds up what moved. */
async function shifted(browser: Browser, baseURL: string | undefined, { address, size }: (typeof pages)[number]) {
  // A context of its own, so that no font is still at hand from the page before.
  const context = await browser.newContext({ baseURL, viewport: size });
  const page = await context.newPage();
  await page.route("**/*.woff2", async (route) => {
    await new Promise((done) => setTimeout(done, slow));
    await route.continue();
  });
  await page.addInitScript(() => {
    const seen = { shift: 0 };
    Object.assign(window, { seen });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!entry.hadRecentInput) seen.shift += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(address);
  await expect(page.locator("h1").first()).toBeVisible();
  const found = await page.evaluate(async () => {
    await document.fonts.ready;
    // A shift is told of after the frame it is in.
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 100)));
    return {
      shift: (window as unknown as { seen: { shift: number } }).seen.shift,
      painted: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
      arrived: performance
        .getEntriesByType("resource")
        .filter((entry) => /averia-.*\.woff2$/.test(entry.name))
        .map((entry) => (entry as PerformanceResourceTiming).responseEnd),
    };
  });
  await context.close();
  return { ...found, where: `${address} at ${size.width}` };
}

test("A browser test with slow fonts measures no movement of text when they arrive (layout shift below 0.01).", async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(300_000);
  // A few at a time: each waits for its fonts.
  for (let from = 0; from < pages.length; from += 4) {
    const some = pages.slice(from, from + 4).map((one) => shifted(browser, baseURL, one));
    for (const { where, shift, painted, arrived } of await Promise.all(some)) {
      // Or nothing was tried: the words were painted first, and the real fonts came later.
      expect(arrived.length, where).toBeGreaterThan(0);
      expect(Math.min(...arrived), where).toBeGreaterThan(painted as number);
      expect.soft(shift, where).toBeLessThan(0.01);
    }
  }
});
