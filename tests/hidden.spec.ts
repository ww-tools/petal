// `hidden` hides an element, whatever display its classes give it.
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, test } from "@playwright/test";

const petal = resolve(import.meta.dirname, "../petal");

// Read from the folder, so that a sheet or a class added later is tried too. The base comes first, as in a product.
const sheets = ["base.css", ...readdirSync(join(petal, "ui")).flatMap((f) => (f.endsWith(".css") ? [`ui/${f}`] : []))];
const css = sheets.map((file) => readFileSync(join(petal, file), "utf8").replace(/^@import .*$/gm, "")).join("\n");

// A product's own, stronger than one class and one of them insisting.
const product = ".card.wide, main div.card { display: flex; } .insists { display: grid !important; }";

test("hidden hides an element whatever class it has", async ({ page }) => {
  await page.setContent(`<style>${css}${product}</style><main></main>`);
  for (const width of [1200, 400]) {
    await page.setViewportSize({ width, height: 800 });
    const { tried, shown, lost } = await page.evaluate(() => {
      const classes = new Set(["card wide", "insists"]);
      const collect = (rules: CSSRuleList) => {
        for (const rule of rules) {
          if (rule instanceof CSSStyleRule && rule.style.display)
            for (const [, name] of rule.selectorText.matchAll(/\.([a-z][\w-]*)/gi)) classes.add(name as string);
          if ("cssRules" in rule) collect(rule.cssRules as CSSRuleList);
        }
      };
      for (const sheet of document.styleSheets) collect(sheet.cssRules);

      const shown: string[] = [];
      const lost: string[] = [];
      for (const name of classes) {
        const element = document.createElement("div");
        element.className = name;
        element.textContent = "Firewood";
        document.querySelector("main")?.append(element);
        // Some classes are not displayed at this width in any case.
        const displayed = getComputedStyle(element).display !== "none";
        element.setAttribute("hidden", "");
        if (element.getClientRects().length > 0) shown.push(name);
        element.setAttribute("hidden", "until-found");
        if (displayed && getComputedStyle(element).display === "none") lost.push(name);
        element.remove();
      }
      return { tried: [...classes], shown, lost };
    });
    expect(tried).toEqual(expect.arrayContaining(["button", "stack", "across", "busy-words", "column-top"]));
    expect(shown).toEqual([]);
    expect(lost).toEqual([]);
  }
});
