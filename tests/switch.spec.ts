import { expect, type Page, test } from "@playwright/test";
import { lookChoices } from "../petal/ui/look";

const state = (page: Page, name: string) => page.locator(`section[data-name="${name}"]`);

test("a switch goes on and off by press, by its words and by keyboard", async ({ page }) => {
  await page.goto("/parts/switch");
  const working = state(page, "Working");
  const name = "Email me about new expenses";
  const input = working.getByRole("switch", { name });
  const knob = working.locator(".switch-knob").first();
  const at = async () => (await knob.boundingBox())?.x ?? 0;
  await expect(input).not.toBeChecked();
  const off = await at();
  await input.click();
  await expect(input).toBeChecked();
  // Where the knob stands tells on from off.
  await expect.poll(at).toBe(off + 16);
  await input.click();
  await expect(input).not.toBeChecked();
  await expect.poll(at).toBe(off);
  await working.getByText(name).click();
  await expect(input).toBeChecked();
  await input.press("Space");
  await expect(input).not.toBeChecked();
  await input.press("Space");
  await expect(input).toBeChecked();

  // With its name unseen, it is still named, and the switch is in the middle of what takes the press.
  const beside = state(page, "Name beside the switch");
  await expect(beside.getByRole("switch", { name: "Reminders" })).toBeChecked();
  const row = await beside.locator(".switch-row").boundingBox();
  expect(row?.width).toBeGreaterThanOrEqual(44);
  expect(row?.height).toBeGreaterThanOrEqual(44);
});

test("a disabled switch stays as it is and keeps its words readable", async ({ page }) => {
  await page.goto("/parts/switch");
  const disabled = state(page, "Disabled");
  for (const [name, on] of [
    ["Count me in", true],
    ["Let others add expenses", false],
  ] as const) {
    const input = disabled.getByRole("switch", { name });
    await expect(input).toBeDisabled();
    await input.click({ force: true });
    await disabled.getByText(name).click({ force: true });
    await expect(input).toBeChecked({ checked: on });
  }
  await expect(disabled.locator(".switch-box").first()).toHaveCSS("opacity", "0.55");
  await expect(disabled.locator(".switch-words").first()).toHaveCSS("opacity", "1");
  await expect(disabled.locator(".switch-row").first()).toHaveCSS("opacity", "1");
});

test("in forced colors a switch is the browser's own box", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/parts/switch");
  const working = state(page, "Working");
  await expect(working.getByRole("switch").first()).toHaveCSS("appearance", "auto");
  await expect(working.locator(".switch-knob").first()).toBeHidden();
});

test("a switch's edge and knob keep 3:1 in every color set, by day and by lamplight", async ({ page }) => {
  for (const colors of Object.keys(lookChoices.colors))
    for (const light of ["day", "lamplight"]) {
      await page.goto(`/parts/switch?colors=${colors}&light=${light}`);
      const working = state(page, "Working").getByRole("switch");
      await expect(working).toHaveCount(2);
      // One is off and one is on.
      const ratios = await working.evaluateAll((inputs) => {
        const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        if (!pen) throw new Error("no canvas");
        const light = (color: string) => {
          pen.fillStyle = color;
          pen.fillRect(0, 0, 1, 1);
          const [r = 0, g = 0, b = 0] = [...pen.getImageData(0, 0, 1, 1).data].map((x) =>
            x <= 10 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4,
          );
          return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
        };
        const ratio = (a: string, b: string) => Math.max(light(a) / light(b), light(b) / light(a));
        const root = getComputedStyle(document.documentElement);
        return inputs.flatMap((input) => {
          const track = getComputedStyle(input);
          const knob = getComputedStyle(input.nextElementSibling as Element);
          const behind = ["--ground", "--aside", "--field"].map((name) => root.getPropertyValue(name));
          return [
            ...behind.map((color) => ratio(track.borderTopColor, color)),
            ratio(knob.backgroundColor, track.backgroundColor),
          ];
        });
      });
      expect(Math.min(...ratios), `${colors} by ${light}`).toBeGreaterThanOrEqual(3);
    }
});
