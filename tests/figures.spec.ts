// Digits have one width wherever petal/base.css promises it, so that a changing number does not jiggle.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { build } from "vite";

const repo = resolve(import.meta.dirname, "..");
const origin = "http://figures.invalid";

// One of each element that has, or can be given, digits of one width. The measured one is marked with its name.
const numbers = `import { createRoot } from "react-dom/client";
import "../../petal/base.css";

createRoot(document.getElementById("root") as HTMLElement).render(
  <main className="page">
    <output data-measured="output" />
    <time data-measured="time" />
    <table>
      <thead>
        <tr><th><span data-measured="a table heading's span" /></th></tr>
      </thead>
      <tbody>
        <tr><td><span data-measured="a table cell's span" /></td></tr>
      </tbody>
    </table>
    <span className="figures" data-measured="span.figures" />
    <b className="figures" data-measured="b.figures" />
    <h1><span className="figures" data-measured="h1 > span.figures" /></h1>
    <h3 className="figures" style={{ width: "max-content" }} data-measured="h3.figures" />
    <code><span className="figures" data-measured="code > span.figures" /></code>
  </main>,
);
`;

let folder: string;

test.beforeAll(async () => {
  // Inside node_modules, so that react is found from there.
  mkdirSync(join(repo, "node_modules/.figures"), { recursive: true });
  folder = mkdtempSync(join(repo, "node_modules/.figures/page-"));
  writeFileSync(
    join(folder, "index.html"),
    '<!doctype html><html lang="en"><body><div id="root"></div><script type="module" src="./main.tsx"></script></body></html>',
  );
  writeFileSync(join(folder, "main.tsx"), numbers.replaceAll("../../petal", join(repo, "petal")));
  // Small fonts stay files too, as a product serves them.
  await build({
    configFile: false,
    root: folder,
    logLevel: "silent",
    publicDir: false,
    build: { assetsInlineLimit: 0 },
  });
});

test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

async function openNumbers(page: Page): Promise<void> {
  await page.route(`${origin}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    return route.fulfill({ path: join(folder, "dist", pathname === "/" ? "index.html" : pathname) });
  });
  await page.goto(`${origin}/`);
}

test("digits have one width everywhere they are promised", async ({ page }) => {
  await openNumbers(page);
  const measured = page.locator("[data-measured]");
  await expect(measured).toHaveCount(9);

  // Every font that is measured, so that no stand-in is. The digits are named: the Even fonts hold nothing else.
  const faces = await page.evaluate(async () => {
    const fonts = ["Even Sans", "Even Serif", "Averia Sans Libre", "Averia Serif Libre"].flatMap((family) =>
      [400, 700].map((weight) => `${weight} 16px "${family}"`),
    );
    // The digits in code.
    fonts.push('400 16px "Courier Prime"');
    return Promise.all(fonts.map(async (font) => [font, (await document.fonts.load(font, "0123456789")).length]));
  });
  for (const [font, count] of faces) expect(count, `faces of ${font}`).toBe(1);

  const found = await measured.evaluateAll((all) =>
    (all as HTMLElement[]).map((element) => {
      element.style.whiteSpace = "nowrap";
      element.style.overflowWrap = "normal";
      const widths = [..."0123456789"].map((digit) => {
        element.textContent = digit.repeat(100);
        return element.getBoundingClientRect().width;
      });
      return { name: element.dataset.measured, widths };
    }),
  );

  for (const { name, widths } of found)
    for (const [digit, width] of widths.entries()) {
      expect(width, `100 times ${digit} in ${name}`).toBeGreaterThan(5 * 100);
      expect(width, `100 times ${digit} in ${name}, against 100 times 0`).toBe(widths[0]);
    }
});
