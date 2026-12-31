// What Button and Field pass on to the control itself.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { build } from "vite";

const repo = resolve(import.meta.dirname, "..");
const origin = "http://passed-on.invalid";

// A product that uses every new setting and notes what it is told.
const product = `import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "../../petal/base.css";
import { Button } from "../../petal/ui/Button";
import { Field } from "../../petal/ui/Field";
import { Labeled } from "../../petal/ui/Labeled";
import { Radios } from "../../petal/ui/Radios";
import { Select } from "../../petal/ui/Select";

const log: string[] = [];
Object.assign(window, { log });
const picture = <svg width="600" height="40" viewBox="0 0 600 40"><path d="M0 20h600" stroke="currentColor" /></svg>;
const font = { fontFamily: "monospace", fontSize: "32px", fontWeight: 700, fontStyle: "italic", lineHeight: 2, color: "red" };

function Box({ name, long }: { name: string; long?: boolean }) {
  const box = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const [value, setValue] = useState("abcdef");
  const [tries, setTries] = useState(0);
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); setTries(tries + 1); }}>
      <Field
        ref={box}
        label={name}
        long={long}
        value={value}
        onChange={setValue}
        error={tries ? "Write six letters." : undefined}
        placeholder="Such as abcdef"
        inputMode="decimal"
        dir="rtl"
        font={font}
        onKeyDown={(e) => log.push(name + " key " + e.key)}
        onBlur={() => log.push(name + " blur")}
        onSelect={(e) => log.push(name + " select " + e.currentTarget.selectionStart)}
      />
      <Button onPress={() => { box.current?.focus(); box.current?.setSelectionRange(2, 4); }}>Select in {name}</Button>
      <Button submit>Try {name}</Button>
    </form>
  );
}

function Limited({ name, long }: { name: string; long?: boolean }) {
  const [value, setValue] = useState("");
  return <Field label={name} long={long} maxLength={3} value={value} onChange={setValue} />;
}

function Unseen({ name, long }: { name: string; long?: boolean }) {
  const [error, setError] = useState<string>();
  return (
    <div>
      <Field label={name} labelUnseen long={long} placeholder="Such as ABC" value="ABCDEF" maxLength={3} error={error} onChange={() => {}} />
      <Button onPress={() => setError("Write three letters.")}>Refuse {name}</Button>
    </div>
  );
}

function App() {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [first, setFirst] = useState("");
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <main className="page stack">
      <div className="across">
        {[1, 2].map((n) => (
          <Button key={n} current={page === n && "page"} onPress={() => setPage(n)}>Page {n}</Button>
        ))}
        <Button kind="main" current onPress={() => {}}>Main and current</Button>
        <Button kind="main" pressed onPress={() => {}}>Main and pressed</Button>
        <Button kind="bare" current onPress={() => {}}>Bare and current</Button>
      </div>
      <Button
        ref={opener}
        expanded={open}
        controls="more"
        title="Who paid"
        className="mine"
        onKeyDown={(e) => log.push("button key " + e.key)}
        onBlur={() => log.push("button blur")}
        onFocus={() => log.push("button focus")}
        onPress={() => setOpen(!open)}
      >
        More
      </Button>
      <p id="more" hidden={!open}>Anna</p>
      <Button onPress={() => opener.current?.focus()}>Give back</Button>
      <Button onPress={() => {}}>Plain</Button>
      <Button tabIndex={-1} onPress={() => {}}>Passed by</Button>
      <div id="narrow" style={{ width: 200 }}>
        <Button picture={picture} onPress={() => new Promise((done) => setTimeout(done, 2000))}>Sign</Button>
      </div>
      <form onSubmit={(e) => e.preventDefault()}>
        <Button submit current="step" expanded={false} picture={picture}>Send</Button>
      </form>
      <Limited name="Short line" />
      <Limited name="Short lines" long />
      <Unseen name="Unseen line" />
      <Unseen name="Unseen lines" long />
      <Select label="Unseen words" labelUnseen words={{ a: "A" }} value="a" onChoose={() => {}} />
      <Select label="Unseen or none" labelUnseen words={{ a: "A" }} empty="None" value="" onChoose={() => {}} />
      <Select label="Unseen items" labelUnseen items={[{ id: "a", name: "A" }]} value="a" onChoose={() => {}} />
      <div className="across">
        <span>Beside</span>
        <Radios label="Unseen choices" labelUnseen words={{ a: "A", b: "B" }} value="a" onChoose={() => {}} />
      </div>
      <Labeled name="Unseen single" labelUnseen><input className="field" /></Labeled>
      <Labeled name="Unseen set" labelUnseen set><input className="field" aria-label="In the set" /></Labeled>
      <Box name="Line" />
      <Box name="Lines" long />
      <Field label="Bare" value="" onChange={() => {}} />
      <Button onPress={() => setFirst("Line")}>Add a line</Button>
      <Button onPress={() => setFirst("Lines")}>Add lines</Button>
      {first && <Field key={first} label={"New " + first} long={first === "Lines"} autoFocus value="" onChange={() => {}} />}
    </main>
  );
}

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
`;

let folder: string;

test.beforeAll(async () => {
  // Inside node_modules, so that react is found from there.
  mkdirSync(join(repo, "node_modules/.passed-on"), { recursive: true });
  folder = mkdtempSync(join(repo, "node_modules/.passed-on/page-"));
  writeFileSync(
    join(folder, "index.html"),
    '<!doctype html><html lang="en"><body><div id="root"></div><script type="module" src="./main.tsx"></script></body></html>',
  );
  writeFileSync(join(folder, "main.tsx"), product.replaceAll("../../petal", join(repo, "petal")));
  await build({ configFile: false, root: folder, logLevel: "silent", publicDir: false });
});

test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

async function open(page: Page): Promise<void> {
  await page.route(`${origin}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    return route.fulfill({ path: join(folder, "dist", pathname === "/" ? "index.html" : pathname) });
  });
  await page.goto(`${origin}/`);
}

const logged = (page: Page) => page.evaluate(() => (window as unknown as { log: string[] }).log);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("a button says that it is the current one or unfolds something", async ({ page }) => {
  await open(page);
  const one = button(page, "Page 1");
  const two = button(page, "Page 2");
  await expect(one).toHaveAttribute("aria-current", "page");
  await expect(two).not.toHaveAttribute("aria-current");
  await expect(button(page, "Main and current")).toHaveAttribute("aria-current", "true");
  // A current or pressed button of any kind keeps its own ground and words, also while pointed at.
  const colors = (name: string) =>
    button(page, name).evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]);
  // No fading, so that a color is read as it ends up.
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const light of ["day", "lamplight"]) {
    await page.evaluate((value) => document.documentElement.setAttribute("data-light", value), light);
    await page.mouse.move(0, 0);
    const marked = await colors("Page 1");
    for (const name of ["Page 1", "Main and current", "Main and pressed", "Bare and current"]) {
      expect(await colors(name), `${name}, ${light}`).toEqual(marked);
      await button(page, name).hover();
      expect(await colors(name), `${name} hovered, ${light}`).toEqual(marked);
      await page.mouse.move(0, 0);
    }
  }
  const widths = async () => [(await one.boundingBox())?.width, (await two.boundingBox())?.width];
  const before = await widths();
  await two.click();
  await expect(two).toHaveAttribute("aria-current", "page");
  await expect(one).not.toHaveAttribute("aria-current");
  expect(await widths()).toEqual(before);

  const more = button(page, "More");
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(more).toHaveAttribute("aria-controls", "more");
  await more.click();
  await expect(more).toHaveAttribute("aria-expanded", "true");
  await expect(more).toHaveAttribute("title", "Who paid");
  await expect(more).toHaveClass("button second mine");
  for (const name of ["aria-expanded", "aria-controls", "aria-current", "aria-pressed", "title"])
    await expect(button(page, "Plain")).not.toHaveAttribute(name);
  const send = button(page, "Send");
  await expect(send).toHaveAttribute("aria-current", "step");
  await expect(send).toHaveAttribute("aria-expanded", "false");
});

test("a button gives its ref and shows a picture above its name", async ({ page }) => {
  await open(page);
  const more = button(page, "More");
  await button(page, "Give back").click();
  await expect(more).toBeFocused();
  await more.press("a");
  await more.blur();
  expect(await logged(page)).toEqual(["button focus", "button key a", "button blur"]);

  const sign = button(page, "Sign");
  const picture = sign.locator(".button-picture");
  await expect(picture).toHaveAttribute("aria-hidden", "true");
  const box = async (of: ReturnType<Page["locator"]>) => {
    const found = await of.boundingBox();
    if (!found) throw new Error("not on screen");
    return found;
  };
  const words = await box(sign.locator(".button-words"));
  const drawn = await box(picture.locator("svg"));
  expect(drawn.y + drawn.height).toBeLessThanOrEqual(words.y);
  const before = await box(sign);
  expect(before.width).toBeLessThanOrEqual((await box(page.locator("#narrow"))).width);
  expect(drawn.width).toBeLessThanOrEqual(before.width);
  expect(before.height).toBeGreaterThanOrEqual(44);
  await sign.click();
  await expect(sign).toContainText("1 s");
  const busy = await box(sign);
  expect([busy.width, busy.height]).toEqual([before.width, before.height]);
  await expect(sign.locator(".busy-words")).toHaveCSS("opacity", "0");
  await expect(button(page, "Send").locator(".button-picture")).toBeVisible();
});

test("Button: pass on tabIndex and onFocus", async ({ page }) => {
  await open(page);
  await button(page, "Plain").focus();
  await expect(button(page, "Plain")).not.toHaveAttribute("tabindex");
  // Tab goes past the one with -1, which can still be given the focus.
  await page.keyboard.press("Tab");
  await expect(button(page, "Sign")).toBeFocused();
  await expect(button(page, "Passed by")).toHaveAttribute("tabindex", "-1");
  await button(page, "Passed by").focus();
  await expect(button(page, "Passed by")).toBeFocused();
  expect(await logged(page)).toEqual([]);
  await button(page, "More").focus();
  expect(await logged(page)).toEqual(["button focus"]);
});

test("a field passes on example, keyboard, keys, cursor, direction and font", async ({ page }) => {
  await open(page);
  for (const [name, tag] of [
    ["Line", "INPUT"],
    ["Lines", "TEXTAREA"],
  ] as const) {
    const box = page.getByLabel(name, { exact: true });
    expect(await box.evaluate((e) => e.tagName)).toBe(tag);
    await expect(box).toHaveAttribute("placeholder", "Such as abcdef");
    await expect(box).toHaveAttribute("inputmode", "decimal");
    await expect(box).toHaveAttribute("dir", "rtl");
    await expect(box).toHaveCSS("font-family", "monospace");
    await expect(box).toHaveCSS("font-size", "32px");
    await expect(box).toHaveCSS("font-weight", "700");
    await expect(box).toHaveCSS("font-style", "italic");
    await expect(box).toHaveCSS("line-height", "64px");
    expect(await box.getAttribute("style")).not.toContain("color");
    expect((await box.boundingBox())?.height).toBeGreaterThanOrEqual(64);

    await button(page, `Select in ${name}`).click();
    await expect(box).toBeFocused();
    expect(
      await box.evaluate((e) => [(e as HTMLInputElement).selectionStart, (e as HTMLInputElement).selectionEnd]),
    ).toEqual([2, 4]);
    await box.press("Shift");
    await box.blur();
    expect((await logged(page)).filter((line) => line.startsWith(`${name} `))).toEqual(
      expect.arrayContaining([`${name} select 2`, `${name} key Shift`, `${name} blur`]),
    );

    // Its own ref still shakes it.
    await button(page, `Try ${name}`).click();
    await expect(box).toHaveAttribute("aria-invalid", "true");
    await expect(box).toHaveAccessibleDescription("Write six letters.");
    await expect.poll(() => box.evaluate((e) => e.getAnimations().length)).toBeGreaterThan(0);
  }

  const bare = page.getByLabel("Bare");
  for (const name of ["placeholder", "inputmode", "dir", "autofocus", "style", "maxlength"])
    await expect(bare).not.toHaveAttribute(name);
  await button(page, "Add a line").click();
  await expect(page.getByLabel("New Line", { exact: true })).toBeFocused();
  await button(page, "Add lines").click();
  await expect(page.getByLabel("New Lines", { exact: true })).toBeFocused();
});

test("a field stops at its length limit and keeps an unseen name for screen readers", async ({ page }) => {
  await open(page);
  for (const name of ["Short line", "Short lines"]) {
    const box = page.getByRole("textbox", { name, exact: true });
    await box.pressSequentially("abcd");
    await expect(box).toHaveValue("abc");
  }
  for (const name of ["Unseen line", "Unseen lines"]) {
    const box = page.getByRole("textbox", { name, exact: true });
    // Longer than the limit, and still shown whole.
    await expect(box).toHaveValue("ABCDEF");
    const label = page.getByText(name, { exact: true });
    await expect(label).toHaveClass("unseen");
    expect(await label.boundingBox()).toMatchObject({ width: 1, height: 1 });
    const gap = () =>
      box.evaluate((e) => e.getBoundingClientRect().top - (e.parentElement as Element).getBoundingClientRect().top);
    expect(await gap()).toBe(0);
    await button(page, `Refuse ${name}`).click();
    await expect(page.getByText("Write three letters.").last()).toBeVisible();
    await expect(box).toHaveAccessibleDescription("Write three letters.");
    expect(await gap()).toBe(0);
  }
});

test("a select and radios keep an unseen name for screen readers", async ({ page }) => {
  await open(page);
  /** The name is in the page, one pixel big, and what it names starts at the very top of its box. */
  const unseen = async (name: string, control: Locator) => {
    const words = page.getByText(name, { exact: true });
    await expect(words).toHaveClass("unseen");
    expect(await words.boundingBox()).toMatchObject({ width: 1, height: 1 });
    const gap = await control.evaluate((e) => {
      const box = e.closest(".labeled, fieldset") as Element;
      return e.getBoundingClientRect().top - box.getBoundingClientRect().top;
    });
    expect(gap).toBe(0);
  };
  for (const name of ["Unseen words", "Unseen or none", "Unseen items"])
    await unseen(name, page.getByRole("combobox", { name, exact: true }));
  const radios = page.getByRole("group", { name: "Unseen choices", exact: true });
  await expect(radios.getByRole("radio")).toHaveCount(2);
  await unseen("Unseen choices", radios.locator(".radio").first());
  // The radios stand on the line of the words beside them.
  const middle = async (of: Locator) => {
    const box = await of.boundingBox();
    return box ? box.y + box.height / 2 : Number.NaN;
  };
  expect(await middle(radios.locator(".radio").first())).toBeCloseTo(await middle(page.getByText("Beside")), 0);
  await unseen("Unseen single", page.getByRole("textbox", { name: "Unseen single", exact: true }));
  const set = page.getByRole("group", { name: "Unseen set", exact: true });
  await unseen("Unseen set", set.getByRole("textbox"));
});

test("in the catalogue, the words stand beside what they name at every width", async ({ page }) => {
  for (const [part, state] of [
    ["select", "Name beside the box"],
    ["radios", "Name beside the choices"],
    ["labeled", "Name beside the control"],
  ]) {
    await page.goto(`/parts/${part}`);
    const row = page.getByRole("heading", { name: state, exact: true }).locator("..").locator(".across").first();
    // The column beside the states takes room from 1100 px up, so a wide window may have a narrow column.
    for (const width of [320, 390, 768, 1024, 1100, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      const beside = () =>
        row.evaluate((e) => {
          const words = (e.firstElementChild as Element).getBoundingClientRect();
          const control = (e.querySelector("select, .radio, button") as Element).getBoundingClientRect();
          return control.left >= words.right && control.top < words.bottom && control.bottom > words.top;
        });
      await expect.poll(beside, { message: `${part} at ${width}` }).toBe(true);
    }
  }
});

test("on the page of Button, what a button unfolds is out of sight until it is pressed", async ({ page }) => {
  await page.goto("/parts/button");
  for (const [name, words] of [
    ["Show who paid", "Anna paid for the firewood, Bo for the boat."],
    ["Show everything that was agreed about the house, the boat and the firewood", "We share the firewood equally."],
  ] as const) {
    const opener = button(page, name);
    const unfolded = page.locator(`[id="${await opener.getAttribute("aria-controls")}"]`);
    const text = page.getByText(words, { exact: true });
    // `hidden` is on the .stack itself, with no plain box around it.
    await expect(unfolded).toHaveClass("stack");
    const closed = async () => {
      await expect(opener).toHaveAttribute("aria-expanded", "false");
      await expect(unfolded).toBeHidden();
      await expect(text).toBeHidden();
    };
    const opened = async () => {
      await expect(opener).toHaveAttribute("aria-expanded", "true");
      await expect(unfolded).toContainText(words);
      await expect(text).toBeVisible();
    };
    await closed();
    await opener.click();
    await opened();
    await unfolded.getByRole("button", { name: "Close" }).click();
    await closed();
    await expect(opener).toBeFocused();
    // Its own button closes it too.
    await opener.click();
    await opened();
    await opener.click();
    await closed();
  }
});
