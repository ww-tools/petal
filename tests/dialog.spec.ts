// Messages can be read and closed while a dialog covers the page, and stay their time after it has closed.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { build } from "vite";

const repo = resolve(import.meta.dirname, "..");
const origin = "http://dialog.invalid";

// A short form in a dialog, and `say` for a message that arrives while the dialog covers the page.
const owner = `import { useState } from "react";
import { createRoot } from "react-dom/client";
import "../../petal/base.css";
import "../../petal/ui/ui.css";
import { Dialog } from "../../petal/ui/Dialog";
import { Field } from "../../petal/ui/Field";
import { Toasts, toast } from "../../petal/ui/Toast";

Object.assign(window, { say: toast });

function App() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const save = () => {
    toast("Saved");
    setOpen(false);
  };
  return (
    <main className="page">
      <button type="button" className="button" onClick={() => setOpen(true)}>Add</button>
      <Dialog title="New entry" open={open} onClose={() => setOpen(false)}>
        <Field label="Name" value={name} onChange={setName} />
        <button type="button" className="button main" onClick={save}>Save</button>
      </Dialog>
      <Toasts />
    </main>
  );
}

createRoot(document.getElementById("root") as HTMLElement).render(<App />);
`;

let folder: string;

test.beforeAll(async () => {
  // Inside node_modules, so that react is found from there.
  mkdirSync(join(repo, "node_modules/.dialog"), { recursive: true });
  folder = mkdtempSync(join(repo, "node_modules/.dialog/page-"));
  writeFileSync(
    join(folder, "index.html"),
    '<!doctype html><html lang="en"><body><div id="root"></div><script type="module" src="./main.tsx"></script></body></html>',
  );
  writeFileSync(join(folder, "main.tsx"), owner.replaceAll("../../petal", join(repo, "petal")));
  await build({ configFile: false, root: folder, logLevel: "silent", publicDir: false });
});

test.afterAll(() => rmSync(folder, { recursive: true, force: true }));

async function openOwner(page: Page): Promise<void> {
  await page.route(`${origin}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    return route.fulfill({ path: join(folder, "dist", pathname === "/" ? "index.html" : pathname) });
  });
  await page.goto(`${origin}/`);
}

const problem = (page: Page, text: string) =>
  page.evaluate(
    (words) => (window as unknown as { say: (text: string, kind: "problem") => void }).say(words, "problem"),
    text,
  );
const messages = (page: Page) => page.locator(".toast");
const message = (page: Page, text: string) => messages(page).filter({ hasText: text });
const closeOf = (page: Page, text: string) => message(page, text).getByRole("button", { name: "Close" });
const add = (page: Page) => page.getByRole("button", { name: "Add" }).click();
const save = (page: Page) => page.getByRole("button", { name: "Save" }).click();
// Not toBeVisible: a closed dialog stays in sight while it leaves.
const openDialog = (page: Page) => page.locator("dialog[open]");

test("messages can be closed while a dialog is open", async ({ page }) => {
  await openOwner(page);
  await problem(page, "Before one");
  await problem(page, "Before two");
  await expect(messages(page)).toHaveCount(2);

  await add(page);
  const name = page.getByRole("textbox", { name: "Name" });
  await expect(name).toBeFocused();
  await name.pressSequentially("Rhubarb");
  await problem(page, "After one");
  await problem(page, "After two");
  await expect(messages(page)).toHaveCount(4);

  // By mouse.
  const pile = page.locator(".toasts");
  await message(page, "After two").hover();
  await expect(pile).toHaveAttribute("data-open", "true");
  await closeOf(page, "Before one").click();
  await closeOf(page, "After one").click();
  await expect(messages(page)).toHaveCount(2);

  // By keyboard, with the pointer away, so that only the focus can hold the pile open.
  await page.mouse.move(10, 10);
  await expect(pile).toHaveAttribute("data-open", "false");
  await name.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(closeOf(page, "After two")).toBeFocused();
  await expect(pile).toHaveAttribute("data-open", "true");
  await page.keyboard.press("Enter");
  await expect(closeOf(page, "Before two")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(messages(page)).toHaveCount(0);

  await expect(openDialog(page).locator(":focus")).toHaveCount(1);
  await expect(name).toHaveValue("Rhubarb");

  await page.keyboard.press("Escape");
  await expect(openDialog(page)).toHaveCount(0);
});

test("a message outlives the dialog it was shown over", async ({ page }) => {
  await page.clock.install({ time: new Date("2027-01-01T12:00:00") });
  await openOwner(page);
  // Held, so that only runFor moves it: else a wait for "gone" would sit out a timer that had started anew.
  await page.clock.pauseAt(new Date("2027-01-01T12:01:00"));

  await add(page);
  await expect(openDialog(page)).toHaveCount(1);
  await problem(page, "Not sent");
  await page.clock.runFor(200);
  await closeOf(page, "Not sent").focus();
  await page.keyboard.press("Escape");
  await expect(openDialog(page)).toHaveCount(0);
  await expect(message(page, "Not sent")).toBeVisible();

  // News goes on with its five seconds although the dialog opens again.
  await add(page);
  await save(page);
  await page.clock.runFor(200);
  await expect(message(page, "Saved")).toBeVisible();
  await page.clock.runFor(2500);
  await add(page);
  await expect(openDialog(page)).toHaveCount(1);
  await page.clock.runFor(1500);
  await expect(message(page, "Saved")).toBeVisible();
  await page.clock.runFor(1500);
  await expect(message(page, "Saved")).toHaveCount(0);

  // A problem stays until it is closed.
  await save(page);
  await expect(openDialog(page)).toHaveCount(0);
  await page.clock.runFor(6000);
  await expect(message(page, "Saved")).toHaveCount(0);
  await expect(message(page, "Not sent").locator(".needs")).toBeVisible();
  await closeOf(page, "Not sent").click();
  await expect(messages(page)).toHaveCount(0);
});
