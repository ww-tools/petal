// Each moving effect is stopped partway and measured: that a rule or an animation exists proves nothing.
// tests/parts.spec.ts has "Keep everything still" on Count, and tests/fold.spec.ts has Fold.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { build } from "vite";

const repo = resolve(import.meta.dirname, "..");
const origin = "http://effects.invalid";

// One view for each ?show=.
const views = `import { useState } from "react";
import { createRoot } from "react-dom/client";
import "../../petal/base.css";
import "../../petal/ui/ui.css";
import { Avatars } from "../../petal/ui/Avatars";
import { Band } from "../../petal/ui/Band";
import { Carousel } from "../../petal/ui/Carousel";
import { Count } from "../../petal/ui/Count";
import { Entrance } from "../../petal/ui/Entrance";
import { followLight, shine } from "../../petal/ui/light";
import { Opening } from "../../petal/ui/Opening";
import { Reveal } from "../../petal/ui/Reveal";

Object.assign(window, { shine });
followLight();

const dishes = ["Bread", "Soup", "Cake"];
const same = (word: string) => word;
const upTo = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

function Numbers() {
  const [value, setValue] = useState(5);
  return (
    <>
      <button type="button" onClick={() => setValue(value + 1)}>More</button>
      <button type="button" onClick={() => setValue(value - 1)}>Fewer</button>
      <p><Count value={value} label="loaves" /></p>
    </>
  );
}

function Answer() {
  const [result, setResult] = useState<string>();
  return (
    <>
      <button type="button" onClick={() => setResult("Right, well done")}>Check</button>
      <Reveal result={result} checking="Checking your answer" />
    </>
  );
}

const views = {
  light: () => null,
  numbers: Numbers,
  nest: () => (
    <div className="nest buttons">
      <button type="button" className="button">Bake</button>
    </div>
  ),
  reveal: Answer,
  opening: () => (
    <Opening
      name="recipe"
      label="Recipes"
      items={dishes}
      id={same}
      title={same}
      card={() => <span>8 steps</span>}
      page={(dish) => <ol>{upTo(8).map((n) => <li key={n}>Step {n} of {dish}</li>)}</ol>}
    />
  ),
  entrance: () => (
    <Entrance view="kitchen">{upTo(7).map((n) => <p key={n}>Part {n}</p>)}</Entrance>
  ),
  avatars: () => (
    <Avatars label="Bakers" people={["Ada Byron", "Ben Okri", "Cleo Lane", "Dan Moss"].map((name) => ({ id: name, name }))} />
  ),
  carousel: () => (
    <Carousel label="Dishes" items={dishes} id={same} name={same}>{(dish) => <p>{dish}</p>}</Carousel>
  ),
  band: () => (
    <Band label="Loaves">{upTo(200).map((n) => <p key={n}><Count value={n} label="loaves" /></p>)}</Band>
  ),
};

const View = views[new URLSearchParams(location.search).get("show") as keyof typeof views];
createRoot(document.getElementById("root") as HTMLElement).render(<main className="page"><View /></main>);
`;

// A page with no shared part: the wipe needs none.
const plain = `import "../../petal/base.css";
import { followLight } from "../../petal/ui/light";
followLight();
`;

const html = (script: string): string =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8" /><script>document.documentElement.dataset.light = matchMedia("(prefers-color-scheme: dark)").matches ? "lamplight" : "day";</script></head><body><div id="root"></div><script type="module" src="./${script}"></script></body></html>`;

let folder: string;

test.beforeAll(async () => {
  // Inside node_modules, so that react is found from there.
  mkdirSync(join(repo, "node_modules/.effects"), { recursive: true });
  folder = mkdtempSync(join(repo, "node_modules/.effects/page-"));
  const write = (file: string, text: string) =>
    writeFileSync(join(folder, file), text.replaceAll("../../petal", join(repo, "petal")));
  write("index.html", html("main.tsx"));
  write("main.tsx", views);
  write("plain.html", html("plain.ts"));
  write("plain.ts", plain);
  await build({
    configFile: false,
    root: folder,
    logLevel: "silent",
    publicDir: false,
    build: { rolldownOptions: { input: [join(folder, "index.html"), join(folder, "plain.html")] } },
  });
});

test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

// Band leaves the spring to the system on Mac, iPhone, iPad and Android.
test.use({
  userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
});

/** The selector of an animation's element, or the name of its pseudo element. */
type Wanted = string;

interface Helpers {
  stop: (wanted: Wanted, ms: number) => Promise<void>;
  stopped: Promise<void>;
  twoFrames: () => Promise<void>;
  shine: (light: "day" | "lamplight") => void;
}

const errors: Error[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on("pageerror", (error) => errors.push(error));
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await page.route(`${origin}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    return route.fulfill({ path: join(folder, "dist", pathname === "/" ? "index.html" : pathname) });
  });
  await page.addInitScript(() => {
    const helpers = window as unknown as Helpers;
    // Looks between any two tasks of the page, so that a busy computer cannot let a movement pass by. Neither this
    // nor its limit is held up by page.clock: the timer is taken before a test can replace it.
    const later = window.setTimeout.bind(window);
    helpers.stop = (wanted, ms) =>
      new Promise((done, fail) => {
        let late = false;
        later(() => {
          late = true;
        }, 5000);
        const channel = new MessageChannel();
        channel.port1.onmessage = () => {
          const all = document.getAnimations();
          const there = all.some((animation) => {
            const { target, pseudoElement } = animation.effect as KeyframeEffect;
            return wanted.startsWith("::") ? pseudoElement === wanted : !pseudoElement && target?.matches(wanted);
          });
          if (there) {
            for (const animation of all) {
              animation.pause();
              animation.currentTime = ms;
            }
            done();
          } else if (late) fail(new Error(`Nothing moved: ${wanted}`));
          else channel.port2.postMessage(0);
        };
        channel.port2.postMessage(0);
      });
    helpers.twoFrames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
  });
});

test.afterEach(() => expect(errors).toEqual([]));

const show = (page: Page, view: string) => page.goto(`${origin}/?show=${view}`);

/** Does `action`, and stops all movement at `ms` as soon as the wanted one is there. */
async function stopAt(page: Page, wanted: Wanted, ms: number, action: () => Promise<unknown>): Promise<void> {
  await page.evaluate(
    ([wanted, ms]) => {
      const helpers = window as unknown as Helpers;
      helpers.stopped = helpers.stop(wanted, ms);
      // Awaited below; without this a failure before that would count as an error of the page.
      helpers.stopped.catch(() => undefined);
    },
    [wanted, ms] as const,
  );
  await action();
  await page.evaluate(() => (window as unknown as Helpers).stopped);
}

const twoFrames = (page: Page) => page.evaluate(() => (window as unknown as Helpers).twoFrames());

async function letGo(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const animation of document.getAnimations()) animation.finish();
  });
  await twoFrames(page);
}

/** Holds the page's timers, not its animations, until `page.clock.resume()`. Needs `page.clock.install()` first. */
const holdTimers = async (page: Page) => page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);

/** The colors 12 px from the left and the right, 60 px above the bottom. */
async function edges(page: Page): Promise<{ left: string; right: string }> {
  const picture = (await page.screenshot({ scale: "css" })).toString("base64");
  return page.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
    const image = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d");
    if (!context) throw new Error("No canvas.");
    context.drawImage(image, 0, 0);
    const at = (x: number) =>
      context
        .getImageData(x, image.height - 60, 1, 1)
        .data.slice(0, 3)
        .join(" ");
    return { left: at(12), right: at(image.width - 12) };
  }, picture);
}

const both = (color: string) => ({ left: color, right: color });
const light = (page: Page) => page.locator("html").getAttribute("data-light");
const shine = (page: Page, ...lights: ("day" | "lamplight")[]) =>
  page.evaluate((lights) => {
    for (const next of lights) (window as unknown as Helpers).shine(next);
  }, lights);

/** translateY in px, as it is drawn now. */
const shift = (part: Locator) => part.evaluate((element) => new DOMMatrix(getComputedStyle(element).transform).m42);
const scale = (part: Locator) => part.evaluate((element) => getComputedStyle(element).scale);
const opacities = (parts: Locator) =>
  parts.evaluateAll((all) => all.map((element) => Number(getComputedStyle(element).opacity)));
const lefts = (parts: Locator) =>
  parts.evaluateAll((all) =>
    all.map(
      (element) => element.getBoundingClientRect().left - (element.closest("ul")?.getBoundingClientRect().left ?? 0),
    ),
  );
const sizes = (slides: Locator) =>
  slides.evaluateAll((all) =>
    all.map((element) => Math.round(new DOMMatrix(getComputedStyle(element).transform).a * 1000) / 1000),
  );
const size = async (part: Locator) => {
  const box = await part.boundingBox();
  if (!box) throw new Error("Not on the page.");
  return { width: box.width, height: box.height };
};
const scrollToEnd = (band: Locator) =>
  band.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });

test("the light wipes across the page", async ({ page }) => {
  for (const [address, change] of [
    ["/plain.html", () => page.emulateMedia({ colorScheme: "dark" })],
    ["/?show=light", () => shine(page, "lamplight")],
  ] as const) {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(`${origin}${address}`);
    const day = await edges(page);
    expect(day.right).toBe(day.left);

    await stopAt(page, "::view-transition-new(root)", 80, change);
    const partway = await edges(page);
    await letGo(page);
    const after = await edges(page);

    expect(after.left).not.toBe(day.left);
    expect(after).toEqual(both(after.left));
    expect(partway).toEqual({ left: after.left, right: day.right });
    expect(await light(page)).toBe("lamplight");
  }

  // Switched back before the page had changed, and several times over.
  for (const lights of [
    ["day", "lamplight"],
    ["day", "lamplight", "day"],
    ["lamplight", "day", "lamplight"],
  ] as const) {
    await stopAt(page, "::view-transition-new(root)", 80, () => shine(page, ...lights));
    // Still drawn across, not faded: the change that was skipped leaves the next one its wipe.
    expect(
      await page.evaluate(() => document.getAnimations().map((animation) => (animation as CSSAnimation).animationName)),
    ).toContain("wipe");
    await letGo(page);
    expect(await light(page), lights.join(", ")).toBe(lights.at(-1));
  }
});

test("digits roll and a count pulses", async ({ page }) => {
  await show(page, "numbers");
  const fresh = page.locator("[data-new]");
  const old = page.locator("[data-old]");
  const count = page.locator(".count");

  await stopAt(page, ".count", 60, () => page.getByRole("button", { name: "More" }).click());
  expect(await shift(fresh)).toBeGreaterThan(2);
  expect(await shift(old)).toBeLessThan(-2);
  await expect(old).toBeVisible();
  expect(Number(await scale(count))).toBeGreaterThan(1.05);
  await letGo(page);
  expect(await shift(fresh)).toBe(0);
  await expect(fresh).toHaveText("6");
  await expect(old).toBeHidden();

  await stopAt(page, "[data-new]", 60, () => page.getByRole("button", { name: "Fewer" }).click());
  expect(await shift(fresh)).toBeLessThan(-2);
  expect(await shift(old)).toBeGreaterThan(2);
  await expect(old).toBeVisible();
  expect(await scale(count)).toBe("none");
});

test("a nest keeps its corners concentric", async ({ page }) => {
  await show(page, "nest");
  const radius = (part: Locator) =>
    part.evaluate((element) => Number.parseFloat(getComputedStyle(element).borderTopLeftRadius));
  const nest = page.locator(".nest");
  const padding = await nest.evaluate((element) => Number.parseFloat(getComputedStyle(element).paddingTop));
  const inner = await radius(page.getByRole("button", { name: "Bake" }));

  expect(padding).toBeGreaterThan(0);
  expect(inner).toBeGreaterThan(0);
  expect(await radius(nest)).toBe(inner + padding);
});

test("a result appears letter by letter", async ({ page }) => {
  // The part turns back into plain text by a timer, which must not run out while the letters are measured.
  await page.clock.install();
  await show(page, "reveal");
  const letters = page.locator("[data-letter]");
  await holdTimers(page);

  await stopAt(page, "[data-letter]", 60, () => page.getByRole("button", { name: "Check" }).click());
  const shown = await opacities(letters);
  expect(shown).toHaveLength(14);
  expect(shown[0]).toBeGreaterThan(0.5);
  expect(shown.at(-1)).toBe(0);
  expect(shown).toEqual([...shown].sort((a, b) => b - a));

  await page.clock.resume();
  await letGo(page);
  await expect(letters).toHaveCount(0);
  await expect(page.locator(".reveal")).toHaveText("Right, well done");
});

test("a card grows into its page and back", async ({ page }) => {
  await show(page, "opening");
  const card = page.getByRole("button", { name: /Soup/ });
  const opened = page.locator(".opened");
  const small = await size(card);
  const group = () =>
    page.evaluate(() => {
      const style = getComputedStyle(document.documentElement, "::view-transition-group(grows)");
      return { width: Number.parseFloat(style.width), height: Number.parseFloat(style.height) };
    });
  const between = (now: { width: number; height: number }, big: { width: number; height: number }) => {
    for (const side of ["width", "height"] as const) {
      expect(now[side] - small[side], side).toBeGreaterThan(10);
      expect(big[side] - now[side], side).toBeGreaterThan(10);
    }
  };

  await stopAt(page, "::view-transition-group(grows)", 110, () => card.click());
  const opening = await group();
  const big = await size(opened);
  between(opening, big);
  await letGo(page);
  await expect(page.getByRole("heading", { name: "Soup" })).toBeFocused();
  expect(new URL(page.url()).searchParams.get("recipe")).toBe("Soup");

  await stopAt(page, "::view-transition-group(grows)", 110, () =>
    page.getByRole("button", { name: "Back to recipes" }).click(),
  );
  between(await group(), big);
  await letGo(page);
  await expect(card).toBeFocused();
  expect(await size(card)).toEqual(small);
});

test("an entrance plays once", async ({ page }) => {
  // It starts with the page, so the wait for it does too, and again after the reload.
  await page.addInitScript(() => {
    const helpers = window as unknown as Helpers;
    helpers.stopped = helpers.stop("p", 60);
    helpers.stopped.catch(() => undefined);
  });
  await show(page, "entrance");
  await page.evaluate(() => (window as unknown as Helpers).stopped);
  const parts = page.locator("p");
  await expect(parts).toHaveCount(7);
  const partway = await opacities(parts);
  expect(partway[0]).toBeGreaterThan(0.3);
  expect(partway[0]).toBeLessThan(1);
  expect(partway[5]).toBe(0);
  await letGo(page);
  expect(await opacities(parts)).toEqual(Array(7).fill(1));

  await page.reload();
  await expect(parts).toHaveCount(7);
  await twoFrames(page);
  // A movement would have been stopped at 60 ms by the wait above, and would still be there.
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(await opacities(parts)).toEqual(Array(7).fill(1));
});

test("avatars fan out", async ({ page }) => {
  await show(page, "avatars");
  const circles = page.locator(".avatars li");
  await expect(circles).toHaveCount(4);
  const closed = (await lefts(circles))[3] ?? 0;
  const fanned = closed + 3 * 14;

  await stopAt(page, ".avatars li", 90, () => page.getByRole("list", { name: "Bakers" }).hover());
  const partway = (await lefts(circles))[3] ?? 0;
  expect(partway).toBeGreaterThan(closed + 2);
  expect(partway).toBeLessThan(fanned - 2);
  await expect(page.locator(".avatars-names")).toContainText(/Ada Byron|Ben Okri|Cleo Lane|Dan Moss/);
  await letGo(page);
  expect((await lefts(circles))[3]).toBeCloseTo(fanned, 1);
});

test("the carousel moves to the next slide", async ({ page }) => {
  await show(page, "carousel");
  const slides = page.locator(".slide");
  await expect(slides).toHaveCount(3);
  expect((await sizes(slides)).slice(0, 2)).toEqual([1, 0.84]);

  await stopAt(page, ".slide", 100, () => page.getByRole("button", { name: "Next" }).click());
  for (const partway of (await sizes(slides)).slice(0, 2)) {
    expect(partway).toBeGreaterThan(0.86);
    expect(partway).toBeLessThan(0.98);
  }
  await letGo(page);
  expect(await sizes(slides)).toEqual([0.84, 1, 0.84]);
  await expect(page.locator(".slide.middle")).toHaveText("Soup");
  await expect(page.locator(".carousel-controls p")).toContainText("2 of 3");
});

test("the end of a band gives and springs back", async ({ page }) => {
  // The band lets go after a rest of the wheel, by a timer: held, so that the pull can be measured first.
  await page.clock.install();
  await show(page, "band");
  const band = page.getByRole("region", { name: "Loaves" });
  const content = page.locator(".band-hold > div");
  await scrollToEnd(band);
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  await band.hover();
  await holdTimers(page);

  await page.mouse.wheel(0, 240);
  await expect.poll(() => shift(content)).toBeLessThan(-20);
  const pulled = await shift(content);
  expect(pulled).toBeGreaterThan(-48);

  await stopAt(page, ".band-hold > div", 100, () => page.clock.runFor(150));
  const returning = await shift(content);
  expect(returning).toBeGreaterThan(pulled + 2);
  expect(returning).toBeLessThan(-2);
  await page.clock.resume();
  await letGo(page);
  expect(await shift(content)).toBe(0);
});

test("with less motion every effect shows its result at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  /** Two frames after what was just done. */
  const nothingMoves = async () => {
    await twoFrames(page);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  };
  const press = async (name: string | RegExp) => {
    await page.getByRole("button", { name }).click();
    await nothingMoves();
  };

  for (const [address, change] of [
    ["/plain.html", () => page.emulateMedia({ colorScheme: "dark" })],
    ["/?show=light", () => shine(page, "lamplight")],
  ] as const) {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(`${origin}${address}`);
    const day = await edges(page);
    await change();
    await nothingMoves();
    const after = await edges(page);
    expect(after.left).not.toBe(day.left);
    expect(after).toEqual(both(after.left));
  }

  await show(page, "numbers");
  for (const [name, value] of [
    ["More", "6"],
    ["More", "7"],
    ["Fewer", "6"],
  ] as const) {
    await press(name);
    await expect(page.locator("[data-new]")).toHaveText(value);
    expect(await shift(page.locator("[data-new]"))).toBe(0);
    await expect(page.locator("[data-old]")).toBeHidden();
    expect(await scale(page.locator(".count"))).toBe("none");
  }

  await show(page, "reveal");
  // Read once, in the same turn: waiting would also pass after the letters had come one by one.
  const result = await page.getByRole("button", { name: "Check" }).evaluate(async (button) => {
    (button as HTMLElement).click();
    await (window as unknown as Helpers).twoFrames();
    return {
      animations: document.getAnimations().length,
      letters: document.querySelectorAll("[data-letter]").length,
      text: document.querySelector(".reveal")?.textContent,
    };
  });
  expect(result).toEqual({ animations: 0, letters: 0, text: "Right, well done" });

  await show(page, "opening");
  await press(/Soup/);
  await expect(page.getByRole("heading", { name: "Soup" })).toBeFocused();
  await expect(page.getByText("Step 8 of Soup")).toBeVisible();
  await page.getByRole("button", { name: "Back to recipes" }).click();
  // Going back in the browser takes a moment of its own: the two frames are counted from the cards' return.
  await expect(page.getByRole("button", { name: /Soup/ })).toBeFocused();
  await nothingMoves();
  await expect(page.locator(".card")).toHaveCount(3);

  await show(page, "entrance");
  await expect(page.locator("p")).toHaveCount(7);
  await nothingMoves();
  expect(await opacities(page.locator("p"))).toEqual(Array(7).fill(1));
  expect(
    await page.locator("p").evaluateAll((all) => all.map((element) => getComputedStyle(element).translate)),
  ).toEqual(Array(7).fill("none"));

  await show(page, "avatars");
  await page.getByRole("list", { name: "Bakers" }).hover();
  await nothingMoves();
  await expect(page.locator(".avatars")).toHaveClass(/fanned/);
  expect(await lefts(page.locator(".avatars li"))).toEqual([0, 44, 88, 132]);

  await show(page, "carousel");
  await press("Next");
  expect(await sizes(page.locator(".slide"))).toEqual([0.84, 1, 0.84]);
  await expect(page.locator(".carousel-controls p")).toContainText("2 of 3");

  await show(page, "band");
  const band = page.getByRole("region", { name: "Loaves" });
  await band.hover();
  await page.mouse.wheel(0, 240);
  await expect.poll(() => band.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
  await nothingMoves();
  await scrollToEnd(band);
  await band.evaluate((element) => {
    const seen = { styles: 0 };
    new MutationObserver((changes) => {
      seen.styles += changes.length;
    }).observe(element, { subtree: true, attributes: true, attributeFilter: ["style"] });
    Object.assign(window, { seen });
  });
  await page.mouse.wheel(0, 240);
  // Nothing is to happen, so there is nothing to wait for but time.
  await page.waitForTimeout(200);
  await nothingMoves();
  expect(await page.evaluate(() => (window as unknown as { seen: { styles: number } }).seen.styles)).toBe(0);
  expect(await shift(page.locator(".band-hold > div"))).toBe(0);
});
