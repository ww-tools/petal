// The fonts may arrive long after the first paint. The stand-ins have their measures, so nothing moves then.
import { expect, test } from "@playwright/test";

const slow = 1500;
const wide = { width: 1440, height: 900 };
const middle = { width: 1024, height: 768 };
const narrow = { width: 390, height: 844 };
const pages = [
  ...["/", "/parts/button", "/parts/list"].flatMap((address) => [wide, narrow].map((size) => ({ address, size }))),
  // Where words in an unsized font would take other lines, and move much below them.
  { address: "/parts/when", size: narrow },
  { address: "/parts/opening?trip=long", size: middle },
];

test("A browser test with slow fonts measures no movement of text when they arrive (layout shift below 0.01).", async ({
  browser,
  baseURL,
}) => {
  for (const { address, size: viewport } of pages) {
    // A context of its own, so that no font is still at hand from the page before.
    const context = await browser.newContext({ baseURL, viewport });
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
    const { shift, painted, arrived } = await page.evaluate(async () => {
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
    const where = `${address} at ${viewport.width}`;
    // Or nothing was tried: the words were painted first, and the real fonts came later.
    expect(arrived.length, where).toBeGreaterThan(0);
    expect(Math.min(...arrived), where).toBeGreaterThan(painted as number);
    expect.soft(shift, where).toBeLessThan(0.01);
    await context.close();
  }
});
