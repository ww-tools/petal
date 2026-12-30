// Writing with files: added by the button, dropped and pasted; and the words that a reload keeps.
import { expect, type Locator, type Page, test } from "@playwright/test";

const working = (page: Page) => page.locator("#state-working");
const box = (page: Page) => working(page).getByRole("textbox", { name: "Reply" });
const names = (page: Page) => working(page).getByRole("list", { name: "Files" }).getByRole("listitem");
const file = (name: string) => ({ name, mimeType: "text/plain", buffer: Buffer.from("Bread") });

/** A drag or paste as the browser would hand it over, and whether the box took it from the browser. */
function hand(to: Locator, type: string, files: string[], words: Record<string, string> = {}): Promise<boolean> {
  return to.evaluate(
    (element, { type, files, words }) => {
      const data = new DataTransfer();
      for (const name of files) data.items.add(new File(["x"], name, { type: "image/png" }));
      for (const [kind, text] of Object.entries(words)) data.setData(kind, text);
      const init = { bubbles: true, cancelable: true };
      const event =
        type === "paste"
          ? new ClipboardEvent(type, { ...init, clipboardData: data })
          : new DragEvent(type, { ...init, dataTransfer: data });
      return !element.dispatchEvent(event);
    },
    { type, files, words },
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto("/parts/writing-box");
});

test("files are added by the button and removed, and the same one can come again", async ({ page }) => {
  const add = working(page).getByRole("button", { name: "Add files" });
  const pick = async (...picked: string[]) => {
    const chooser = page.waitForEvent("filechooser");
    await add.click();
    await (await chooser).setFiles(picked.map(file));
  };
  await pick("a.txt", "b.txt");
  await expect(names(page)).toHaveText([/a\.txt 5\sB/, /b\.txt 5\sB/]);
  await working(page).getByRole("button", { name: "Remove a.txt" }).click();
  await expect(working(page).getByRole("button", { name: "Remove b.txt" })).toBeFocused();
  await pick("a.txt");
  await expect(names(page)).toHaveText([/b\.txt/, /a\.txt/]);
  await working(page).getByRole("button", { name: "Remove a.txt" }).click();
  await working(page).getByRole("button", { name: "Remove b.txt" }).click();
  await expect(add).toBeFocused();
});

test("dropped and pasted files are added, and words are left to the box", async ({ page }) => {
  expect(await hand(box(page), "dragover", ["a.png"])).toBe(true);
  await expect(working(page).locator(".writing")).toHaveAttribute("data-over", "true");
  expect(await hand(box(page), "drop", ["a.png"])).toBe(true);
  await expect(working(page).locator(".writing")).not.toHaveAttribute("data-over");
  expect(await hand(box(page), "paste", ["b.png"], { "text/plain": "b.png" })).toBe(true);
  await expect(names(page)).toHaveText([/a\.png/, /b\.png/]);
  // Words alone, and words from a document that bring a picture of themselves, are pasted as words.
  expect(await hand(box(page), "paste", [], { "text/plain": "Bread" })).toBe(false);
  expect(await hand(box(page), "paste", ["c.png"], { "text/plain": "Bread", "text/html": "<b>Bread</b>" })).toBe(false);
  expect(await hand(box(page), "dragover", [], { "text/plain": "Bread" })).toBe(false);
  expect(await hand(box(page), "drop", [], { "text/plain": "Bread" })).toBe(false);
  await expect(names(page)).toHaveCount(2);
});

test("a disabled box takes no file, and does not leave it to the browser", async ({ page }) => {
  const disabled = page.locator("#state-disabled");
  expect(await hand(disabled.getByRole("textbox"), "drop", ["a.png"])).toBe(true);
  await expect(disabled.getByRole("listitem")).toHaveCount(2);
  await expect(disabled.getByRole("button", { name: "Add files" })).toBeDisabled();
});

test("a reload keeps the words until they are sent", async ({ page }) => {
  await box(page).fill("The boat is booked.");
  await page.reload();
  await expect(box(page)).toHaveValue("The boat is booked.");
  await box(page).press("Control+Enter");
  await expect(page.getByText("Reply sent")).toBeVisible();
  await page.reload();
  await expect(box(page)).toHaveValue("");
});
