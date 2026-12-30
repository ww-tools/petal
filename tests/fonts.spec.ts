// The fonts may arrive long after the first paint. Nothing may move then, on any part at any width.
import { type Browser, expect, type Page, test } from "@playwright/test";
import { entries } from "../src/catalogue";

const slow = 1000;
const sizes = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
  { width: 390, height: 844 },
];
const addresses = ["/", ...entries.map((entry) => `/parts/${entry.slug}`), "/parts/opening?trip=long"];
const pages = sizes.flatMap((size) => addresses.map((address) => ({ address, size })));

/** How the files of each look begin. */
const files: Record<string, string> = {
  averia: "averia",
  alegreya: "alegreya",
  clear: "literata|atkinson",
  round: "fredoka|nunito",
};

/** Opens a page whose fonts are late and adds up what moved. */
async function shifted(
  browser: Browser,
  baseURL: string | undefined,
  { address, size }: (typeof pages)[number],
  look = "averia",
) {
  // A context of its own, so that no font is still at hand from the page before.
  const context = await browser.newContext({ baseURL, viewport: size });
  const page = await context.newPage();
  await page.route("**/*.woff2", async (route) => {
    // Late means after the words are on screen, which on a busy computer can take longer than any fixed wait.
    await page.waitForFunction(() => performance.getEntriesByName("first-contentful-paint").length > 0);
    await new Promise((done) => setTimeout(done, slow));
    await route.continue();
  });
  await page.addInitScript((type) => {
    if (type !== "averia") localStorage.setItem("look", JSON.stringify({ type }));
    const seen = { shift: 0 };
    Object.assign(window, { seen });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[])
        if (!entry.hadRecentInput) seen.shift += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  }, look);
  await page.goto(address);
  await expect(page.locator("h1").first()).toBeVisible();
  const found = await page.evaluate(async (files) => {
    await document.fonts.ready;
    // A shift is told of after the frame it is in.
    await new Promise((done) => requestAnimationFrame(() => setTimeout(done, 100)));
    return {
      shift: (window as unknown as { seen: { shift: number } }).seen.shift,
      painted: performance.getEntriesByName("first-contentful-paint")[0]?.startTime,
      arrived: performance
        .getEntriesByType("resource")
        .filter((entry) => new RegExp(`/(${files})-.*\\.woff2$`).test(entry.name))
        .map((entry) => (entry as PerformanceResourceTiming).responseEnd),
    };
  }, files[look]);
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

test("a remembered font that arrives late moves no text", async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const few = ["/", "/parts/look", "/parts/list", "/parts/opening?trip=long"];
  const some = ["alegreya", "clear", "round"].flatMap((look) =>
    sizes.flatMap((size) => few.map((address) => ({ look, one: { address, size } }))),
  );
  for (let from = 0; from < some.length; from += 4) {
    const found = some.slice(from, from + 4).map(async ({ look, one }) => ({
      look,
      ...(await shifted(browser, baseURL, one, look)),
    }));
    for (const { look, where, shift, painted, arrived } of await Promise.all(found)) {
      const what = `${look}: ${where}`;
      expect(arrived.length, what).toBeGreaterThan(0);
      expect(Math.min(...arrived), what).toBeGreaterThan(painted as number);
      expect.soft(shift, what).toBeLessThan(0.01);
    }
  }
});

/** The fonts the words of an element are really drawn in. */
async function drawn(page: Page, selector: string): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
  await cdp.detach();
  // A font of the computer under the same name would not do: only one the page brought.
  return fonts.filter((font) => font.isCustomFont).map((font) => font.familyName);
}

const picks = [
  { name: "Alegreya", value: "alegreya", heading: "Alegreya", text: "Alegreya Sans" },
  { name: "Clear", value: "clear", heading: "Literata", text: "Atkinson Hyperlegible" },
  { name: "Round", value: "round", heading: "Fredoka", text: "Nunito" },
  { name: "Averia", value: "averia", heading: "Averia Serif", text: "Averia Sans" },
];

/** Picks a font and finds that it shows, and that its files were there before <html> was told of it. */
async function pick(page: Page, { name, value, heading, text }: (typeof picks)[number]) {
  await page.evaluate(() => {
    const root = document.documentElement;
    new MutationObserver((_, watch) => {
      const loaded = [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family);
      Object.assign(window, { atTurn: loaded.map((family) => family.replaceAll('"', "")) });
      watch.disconnect();
    }).observe(root, { attributeFilter: ["data-type"] });
  });
  const radio = page.getByRole("radio", { name, exact: true });
  await radio.check();
  await expect(radio).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-type", value);
  const atTurn = await page.evaluate(() => (window as unknown as { atTurn: string[] }).atTurn);
  // The names of the files' own faces begin so: "Alegreya Sans", "Averia Serif Libre".
  for (const family of [heading, text])
    expect(
      atTurn.some((one) => one.startsWith(family)),
      `${family} was there before the turn`,
    ).toBe(true);
  await expect.poll(async () => (await drawn(page, "h1")).join()).toContain(heading);
  await expect.poll(async () => (await drawn(page, "p.figures")).join()).toContain(value === "averia" ? "Even" : text);
}

test("a font just picked on Look shows without a reload", async ({ page }) => {
  await page.route("**/*.woff2", async (route) => {
    await new Promise((done) => setTimeout(done, slow));
    await route.continue();
  });
  await page.goto("/parts/look");
  for (const one of picks) await pick(page, one);

  // Also one that was late for this page itself, which the page would not use of its own accord.
  await page.evaluate(() => localStorage.setItem("look", JSON.stringify({ type: "alegreya" })));
  await page.reload();
  await expect(page.locator("h1")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await drawn(page, "h1")).toEqual([]);
  await pick(page, picks[1] as (typeof picks)[number]);
  await pick(page, picks[0] as (typeof picks)[number]);

  // Two choices quickly after one another: the last one stays. Colors do not wait for a font.
  await page.reload();
  await page.getByRole("radio", { name: "Round", exact: true }).check();
  await page.getByRole("radio", { name: "Sage", exact: true }).check();
  await expect(page.locator("html")).toHaveAttribute("data-colors", "sage", { timeout: 200 });
  await expect(page.locator("html")).toHaveAttribute("data-type", "alegreya", { timeout: 200 });
  await page.getByRole("radio", { name: "Clear", exact: true }).check();
  await expect(page.locator("html")).toHaveAttribute("data-type", "clear");
  await page.waitForTimeout(slow + 500);
  await expect(page.locator("html")).toHaveAttribute("data-type", "clear");
});

test("a later visit is drawn in the chosen font, and asks for no other", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => request.url().endsWith(".woff2") && asked.push(request.url()));
  await page.addInitScript(() => localStorage.setItem("look", JSON.stringify({ type: "round" })));
  await page.goto("/parts/look");
  await page.evaluate(() => document.fonts.ready);
  expect((await drawn(page, "h1")).join()).toContain("Fredoka");
  expect((await drawn(page, "p.figures")).join()).toContain("Nunito");
  await expect(page.locator('link[rel="preload"][data-look]')).toHaveCount(4);
  expect(asked.filter((url) => !/fredoka|nunito|courier/.test(url))).toEqual([]);
});
