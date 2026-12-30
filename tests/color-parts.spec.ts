import { expect, type Page, test } from "@playwright/test";

const SETS = ["pink-and-cream", "gold-and-rose", "strawberries", "sage", "plum", "linen"];
const LIGHTS = ["day", "lamplight"];
const FOUR = ["--ground", "--ink", "--btn", "--line"];

/** Every value of the colors, as the style sheets and the browser have them on the first element that matches. */
const colors = (page: Page, selector: string, names?: string[]) =>
  page.evaluate(
    ([at, wanted]) => {
      const style = getComputedStyle(document.querySelector(at as string) as Element);
      const all =
        (wanted as string[] | undefined) ??
        [...getComputedStyle(document.documentElement)].filter(
          (name) =>
            name.startsWith("--") &&
            /#|rgb|color-mix/.test(getComputedStyle(document.documentElement).getPropertyValue(name)),
        );
      return Object.fromEntries(["color-scheme", ...all].map((name) => [name, style.getPropertyValue(name)] as const));
    },
    [selector, names] as const,
  );

/** Sets the page's set and light, and a part's; a part has no attribute that is not given. */
const put = (page: Page, of: { colors?: string; light?: string }, part: { colors?: string; light?: string }) =>
  page.evaluate(
    ([root, given]) => {
      let element = document.getElementById("part");
      if (!element) {
        element = document.createElement("div");
        element.id = "part";
        document.body.append(element);
      }
      for (const [target, values] of [
        [document.documentElement, root],
        [element, given],
      ] as const)
        for (const name of ["colors", "light"] as const) {
          const value = values[name];
          if (value) target.dataset[name] = value;
          else delete target.dataset[name];
        }
    },
    [of, part] as const,
  );

test("the usual colors can be put on a part of a page, by day and by lamplight", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/parts/look");
  await expect(page.locator("html")).toHaveAttribute("data-light", "day");
  const usual: Record<string, Record<string, string>> = { day: await colors(page, "html", FOUR) };
  await page.goto("/parts/look?light=lamplight");
  usual.lamplight = await colors(page, "html", FOUR);
  expect(usual.lamplight).not.toEqual(usual.day);

  await page.goto("/parts/look?colors=plum&light=lamplight");
  for (const light of LIGHTS) {
    await put(page, { colors: "plum", light: "lamplight" }, { colors: "pink-and-cream", light });
    expect(await colors(page, "#part", FOUR), `by ${light}`).toEqual(usual[light]);
  }

  // What each set is on the whole page.
  const whole = new Map<string, Record<string, string>>();
  for (const set of SETS)
    for (const light of LIGHTS) {
      await put(page, { colors: set, light }, {});
      whole.set(`${set} ${light}`, await colors(page, "html"));
    }
  expect(Object.keys(whole.get("sage day") ?? {}).length).toBeGreaterThan(20);

  // Each on a part equals that, on pages of every other look, with the part's own light or the page's.
  for (const outer of SETS)
    for (const around of LIGHTS)
      for (const set of SETS) {
        for (const light of LIGHTS) {
          await put(page, { colors: outer, light: around }, { colors: set, light });
          expect(await colors(page, "#part"), `${set} ${light} on ${outer} ${around}`).toEqual(
            whole.get(`${set} ${light}`),
          );
        }
        await put(page, { colors: outer, light: around }, { colors: set });
        expect(await colors(page, "#part"), `${set} on ${outer} ${around}`).toEqual(whole.get(`${set} ${around}`));
      }

  // The page itself keeps its set, although it has data-colors too.
  await put(page, { colors: "sage", light: "day" }, {});
  expect((await colors(page, "html", FOUR))["--btn"]).not.toBe(usual.day?.["--btn"]);
});

test("the Look page shows all six sets by day and by lamplight, whatever the page is set to", async ({ page }) => {
  await page.goto("/parts/look?colors=pink-and-cream&light=day");
  const samples = page.locator(".sample");
  await expect(samples).toHaveCount(12);
  const painted = () =>
    samples.evaluateAll((all) =>
      all.map((sample) => `${getComputedStyle(sample).backgroundColor} ${getComputedStyle(sample).color}`),
    );
  const before = await painted();
  expect(new Set(before).size).toBe(12);
  await page.getByRole("radio", { name: "Plum", exact: true }).check();
  await page.getByRole("radio", { name: "Lamplight", exact: true }).check();
  await expect(page.locator("html")).toHaveAttribute("data-light", "lamplight");
  await expect(page.locator("html")).toHaveAttribute("data-colors", "plum");
  expect(await painted()).toEqual(before);
});
