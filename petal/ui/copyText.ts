/**
 * Puts the text on the clipboard. Call it straight from a press, with nothing awaited before it. Rejects with words
 * for the person when it could not be copied.
 */
export async function copyText(text: string): Promise<void> {
  // Missing over plain http, except from the computer itself. Then nothing is awaited before the old way, which
  // browsers allow only during the press.
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Refused: the old way may still work.
    }
  }
  if (!copySelected(text)) throw new Error("That could not be copied. Select the text and copy it yourself.");
}

/** The old way: the browser copies what is selected, here in a textarea that is there only for this. */
function copySelected(text: string): boolean {
  const focused = document.activeElement;
  const selection = document.getSelection();
  const { anchorNode, anchorOffset, focusNode, focusOffset } = selection ?? {};
  const area = document.createElement("textarea");
  area.value = text;
  // No keyboard opens on a phone.
  area.readOnly = true;
  area.style.cssText = "position: fixed; top: 0; left: 0; opacity: 0";
  // Outside an open modal dialog everything is inert and cannot be selected. Some browsers do not focus a button
  // that is clicked, so the focus may not tell which dialog it is.
  const home = focused?.closest("dialog[open]") ?? document.querySelector("dialog:modal") ?? document.body;
  home.append(area);
  try {
    area.focus({ preventScroll: true });
    area.select();
    // Marked as outdated in the types, but the only way to copy where there is no navigator.clipboard.
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
    if (focused instanceof HTMLElement || focused instanceof SVGElement) focused.focus({ preventScroll: true });
    // A field keeps its own selection, and setting the page's selection beside it would move its cursor.
    if (!(focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement)) {
      // As it was, also when it was made from the end to the start.
      if (anchorNode && focusNode)
        selection?.setBaseAndExtent(anchorNode, anchorOffset ?? 0, focusNode, focusOffset ?? 0);
      else selection?.removeAllRanges();
    }
  }
}
