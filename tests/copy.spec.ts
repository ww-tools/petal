// Copying where the browser gives no navigator.clipboard, as over plain http from another computer.
import { expect, type Locator, type Page, test } from "@playwright/test";

/** The test address counts as secure, so the clipboard is taken away before the page loads. */
async function open(page: Page, address: string): Promise<void> {
  await page.addInitScript(() => {
    Reflect.deleteProperty(Navigator.prototype, "clipboard");
  });
  await page.goto(address);
  expect(await page.evaluate(() => "clipboard" in navigator)).toBe(false);
}

/** What pasting gives, into a field made for it where the person could type: on the page, or in the open dialog. */
async function pasted(page: Page): Promise<string> {
  await page.evaluate(() => {
    const field = document.createElement("textarea");
    field.setAttribute("aria-label", "Pasted");
    (document.querySelector("dialog[open]") ?? document.body).append(field);
  });
  const field = page.getByRole("textbox", { name: "Pasted" });
  await field.press("Control+V");
  return field.inputValue();
}

/** Presses "Copy" and expects the code beside it to be what is pasted, with the focus still on the button. */
async function copies(page: Page, button: Locator, code: string): Promise<void> {
  await button.click();
  await expect(page.locator(".toast").getByText("Copied")).toBeVisible();
  await expect(button).toBeFocused();
  expect(await pasted(page)).toBe(code);
}

const form = '<Form send="Save" onSend={save}>\n  <Field label="Name" value={name} />\n</Form>';
const invitation = "Group: The house by the lake\nInvitation code: LAKE-4821";

test("copying works where the browser has no clipboard", async ({ page }) => {
  await open(page, "/parts/snippet");
  await copies(page, page.getByRole("button", { name: "Copy the form" }), form);
});

test("copying without a clipboard works inside a dialog", async ({ page }) => {
  await open(page, "/parts/dialog?open=copy");
  const dialog = page.getByRole("dialog", { name: "Invite someone" });
  await copies(page, dialog.getByRole("button", { name: "Copy the invitation" }), invitation);
  // Nothing of the copying stays behind: only the field that was pasted into.
  await expect(dialog.locator("textarea")).toHaveCount(1);
});

// As in Safari, which leaves the focus where it was, or nowhere, when a button is clicked.
test("copying works in a dialog when the pressed button does not take the focus", async ({ page }) => {
  await open(page, "/parts/dialog?open=copy");
  const button = page.getByRole("button", { name: "Copy the invitation" });
  await expect(button).toBeVisible();
  await page.evaluate(() => {
    (document.activeElement as HTMLElement).blur();
    document.addEventListener("mousedown", (event) => event.preventDefault(), true);
  });
  await button.click();
  await expect(page.locator(".toast").getByText("Copied")).toBeVisible();
  expect(await pasted(page)).toBe(invitation);
});

test("copying leaves what the person had selected, also when selected backwards", async ({ page }) => {
  await open(page, "/parts/snippet");
  const button = page.getByRole("button", { name: "Copy the form" });
  await button.focus();
  const selected = () =>
    page.evaluate(() => {
      const s = document.getSelection();
      return [String(s), s?.anchorOffset, s?.focusOffset];
    });
  await page.evaluate(() => {
    const words = document.querySelector("h1")?.firstChild as Text;
    document.getSelection()?.setBaseAndExtent(words, 4, words, 1);
  });
  const before = await selected();
  await page.keyboard.press("Enter");
  await expect(page.locator(".toast").getByText("Copied")).toBeVisible();
  expect(await selected()).toEqual(before);
});

test("copying takes the old way when the clipboard refuses, and says so when both fail", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("no"));
  });
  await page.goto("/parts/snippet");
  const button = page.getByRole("button", { name: "Copy the form" });
  await button.click();
  await expect(page.locator(".toast").getByText("Copied")).toBeVisible();

  await page.evaluate(() => {
    document.execCommand = () => false;
  });
  await button.click();
  await expect(
    page.locator(".toast").getByText("That could not be copied. Select the code and copy it yourself."),
  ).toBeVisible();
});
