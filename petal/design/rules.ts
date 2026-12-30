// What DESIGN.md asks of a screen that only a browser can tell. Used by screens.ts.
// Nothing is imported: the caller hands in Playwright's own `expect` and page, so that Petal needs no package.
export interface BrowserPage {
  on(event: "console", listener: (message: { type(): string; text(): string }) => void): unknown;
  on(event: "pageerror", listener: (error: Error) => void): unknown;
  emulateMedia(options: { reducedMotion: "reduce" }): Promise<void>;
  waitForLoadState(state: "networkidle", options: { timeout: number }): Promise<void>;
  evaluate<Result>(run: () => Result): Promise<Awaited<Result>>;
  locator(selector: string): { first(): { waitFor(options: { state: "detached"; timeout: number }): Promise<void> } };
}

// biome-ignore lint/suspicious/noExplicitAny: Playwright's own types are not imported here
export type Expect = (actual: any, message?: string) => any;

/** Opens an address, or with no address takes the page as it is, and says what breaks a rule. */
export async function problems(expect: Expect, page: BrowserPage, open: () => Promise<unknown>): Promise<string[]> {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open();
  // A product that keeps asking its server is never idle, and is then looked at as it is.
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  await page
    .locator('[aria-label="Loading"]')
    .first()
    .waitFor({ state: "detached", timeout: 5000 })
    .catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  const found = await page.evaluate(look);
  for (const { at, what } of found.controls) {
    const control = page.locator(`[data-design-control="${at}"]`);
    await expect(control)
      .toHaveAccessibleName(/\S/, { timeout: 500 })
      .catch(() => found.problems.push(`rule accessible-name: ${what} has no name`));
  }
  return [...found.problems, ...errors.map((e) => `rule console-error: ${e}`)];
}

/** Runs inside the page, so it can use nothing from outside itself. */
function look(): { problems: string[]; controls: { at: number; what: string }[] } {
  const problems: string[] = [];
  const all = <E extends Element = HTMLElement>(selector: string, within: ParentNode = document): E[] => [
    ...within.querySelectorAll<E>(selector),
  ];
  const what = (e: Element): string => e.outerHTML.replace(/ data-design-control="\d+"/, "").slice(0, 90);
  const shown = (e: Element): boolean =>
    e.checkVisibility({ visibilityProperty: true }) && e.getClientRects().length > 0;
  /** Words only for screen readers. */
  const unseen = (e: Element): boolean => {
    for (let at: Element | null = e; at; at = at.parentElement) {
      const box = at.getBoundingClientRect();
      // A turned box of 1 px measures more on screen: its size as laid out tells then.
      const tiny =
        (box.width <= 1 && box.height <= 1) ||
        (at instanceof HTMLElement && at.offsetWidth <= 1 && at.offsetHeight <= 1);
      if (tiny && getComputedStyle(at).overflow !== "visible") return true;
    }
    return false;
  };
  const textNodes = (within: Node): Text[] => {
    const walk = document.createTreeWalker(within, NodeFilter.SHOW_TEXT);
    const found: Text[] = [];
    while (walk.nextNode()) {
      const node = walk.currentNode as Text;
      const parent = node.parentElement;
      if (!parent || !node.data.trim() || parent.closest("script, style, select, textarea, noscript")) continue;
      if (parent.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !unseen(parent))
        found.push(node);
    }
    return found;
  };
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!pen) return { problems: ["rule contrast: no canvas to measure with"], controls: [] };
  const wide = (text: string, style: CSSStyleDeclaration): number => {
    pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    return pen.measureText(text).width;
  };

  const chosen = (e: HTMLSelectElement): string => e.selectedOptions[0]?.text ?? "";
  /** What shows a select's words in its place, so that they can wrap: its own are see-through then. */
  const face = (e: HTMLSelectElement): HTMLElement | undefined => {
    const next = e.nextElementSibling;
    if (!(next instanceof HTMLElement) || next.dataset.words?.trim() !== chosen(e).trim()) return;
    // See-through: an alpha of 0.
    return /^rgba\(.*, 0\)$/.test(getComputedStyle(e).color) && shown(next) ? next : undefined;
  };

  /** The boxes with a mark that says what they hold. A mark that says nothing, or takes in the page, is a finding. */
  const marked = (mark: string, rule: string, unsaid: string, only: string): HTMLElement[] =>
    all(`[${mark}]`).filter((box) => {
      const heading = document.querySelector("h1");
      if (!box.getAttribute(mark)?.trim()) problems.push(`rule ${rule}-reason: ${what(box)} does not say ${unsaid}`);
      else if (box.matches("html, body, main") || box.contains(heading))
        problems.push(`rule ${rule}-place: ${what(box)} marks the page, not only ${only}`);
      else return true;
      return false;
    });
  // A box marked as holding a person's own document: its sizes and colors are not the product's to choose.
  const documents = marked("data-design-document", "document", "whose document it holds", "a person's document");
  // A frame that is meant to scroll sideways, such as around a wide grid. Only the scrolling of that box is left out.
  const frames = marked("data-design-sideways", "sideways", "what scrolls in it", "a frame");
  const theirs = (e: Element): boolean => documents.some((box) => box.contains(e));
  // A finger, as on a phone: more is asked of sizes then.
  const touch = matchMedia("(pointer: coarse)").matches;

  // No sideways scrolling, of the page or of a part of it. A row of tabs may scroll, and so may a board of ScrollColumns
  // that asks for it, and a marked frame.
  const root = document.documentElement;
  const widest = Math.max(root.scrollWidth, document.body.scrollWidth);
  if (widest > root.clientWidth)
    problems.push(`rule sideways-scroll: the page is ${widest} px wide in a window of ${root.clientWidth}`);
  // A phone lays out a page that does not ask for its width 980 px wide, and shows it small.
  if (touch && root.clientWidth > screen.width)
    problems.push(
      `rule sideways-scroll: the page is laid out ${root.clientWidth} px wide on a screen of ${screen.width}: give it <meta name="viewport" content="width=device-width, initial-scale=1">`,
    );
  for (const e of all(
    'body *:not(input, textarea, select, [role="tablist"], nav.tabs:has(> .tab-mark), .columns[data-over])',
  )) {
    if (theirs(e) || frames.includes(e)) continue;
    if (/auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1 && shown(e))
      problems.push(`rule sideways-scroll: ${what(e)} scrolls sideways`);
  }

  const controls = all(
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [contenteditable]:not([contenteditable="false"]), ' +
      ["button", "link", "tab", "menuitem", "menuitemcheckbox", "menuitemradio", "checkbox", "radio", "switch"]
        .concat(["combobox", "slider", "textbox", "searchbox", "spinbutton", "option"])
        .map((role) => `[role="${role}"]`)
        .join(", "),
  ).filter((e) => shown(e) && !e.closest('[aria-hidden="true"], [inert]') && !(e.matches("a") && unseen(e)));

  // Height and cut-off words are not asked of the controls of a person's document; a name is, below.
  for (const e of controls.filter((control) => !theirs(control))) {
    const style = getComputedStyle(e);
    const type = e instanceof HTMLInputElement ? e.type : "";
    const role = e.getAttribute("role");
    const tick = type === "checkbox" || type === "radio";
    // A checkbox is pressed by its label, so that is what has to be high enough.
    const target = tick ? ((e as HTMLInputElement).labels?.[0] ?? e) : e;
    const field = e.matches("input, select, textarea, [contenteditable]") && !tick;
    const button = role === "button" || (!role && e.matches("button"));
    const textboxes = ["textbox", "searchbox", "combobox", "spinbutton"];
    const least = touch || field || button || textboxes.includes(role ?? "") ? 44 : 36;
    const inSentence =
      e.matches("a") &&
      style.display === "inline" &&
      [...(e.parentElement?.childNodes ?? [])].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    const { height, width } = target.getBoundingClientRect();
    if (!inSentence && height < least - 0.5)
      problems.push(`rule control-height: ${what(e)} is ${Math.round(height)} px high, less than ${least}`);
    if (touch && !inSentence && width < least - 0.5)
      problems.push(`rule control-width: ${what(e)} is ${Math.round(width)} px wide, less than ${least}`);
    // Safari on an iPhone zooms in on a field with smaller text, and stays zoomed.
    const size = Number.parseFloat(style.fontSize);
    const typed = field && !["button", "submit", "reset", "image", "range", "color", "file"].includes(type);
    if (touch && typed && size < 16)
      problems.push(`rule field-text: the text in ${what(e)} is ${Math.round(size * 10) / 10} px, less than 16`);

    const cut = (): boolean => {
      if (e instanceof HTMLTextAreaElement) return false;
      const room = e.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
      if (e instanceof HTMLSelectElement) {
        const over = face(e);
        if (!over) return wide(chosen(e), style) > room + 1;
        return over.scrollWidth > over.clientWidth + 1 || over.scrollHeight > over.clientHeight + 1;
      }
      if (e instanceof HTMLInputElement) {
        const words = ["button", "submit", "reset"].includes(type) ? e.value : e.value ? "" : e.placeholder;
        return !tick && wide(words, style) > room + 1;
      }
      for (const part of [e, ...all("*", e)]) {
        const s = getComputedStyle(part);
        if (unseen(part) || theirs(part)) continue;
        if (/hidden|clip/.test(s.overflowX) && part.scrollWidth > part.clientWidth + 1) return true;
        if (/hidden|clip/.test(s.overflowY) && part.scrollHeight > part.clientHeight + 1) return true;
      }
      // Words that stick out of the control, or out of something around it that hides what sticks out.
      return textNodes(e).some((node) => {
        if (theirs(node.parentElement as Element)) return false;
        const range = document.createRange();
        range.selectNodeContents(node);
        const words = range.getBoundingClientRect();
        const past = (box: DOMRect): boolean => words.left < box.left - 1 || words.right > box.right + 1;
        if (style.display !== "inline" && past(e.getBoundingClientRect())) return true;
        for (let at = e.parentElement; at && at !== document.body; at = at.parentElement) {
          const overflow = getComputedStyle(at).overflowX;
          if (/auto|scroll/.test(overflow)) return false;
          if (/hidden|clip/.test(overflow) && past(at.getBoundingClientRect())) return true;
        }
        return false;
      });
    };
    if (cut()) problems.push(`rule clipped-text: the words in ${what(e)} are cut off`);
  }

  // A bar that stays on the screen leaves room for the page. A dialog, a popover and a layer that reaches from near the
  // top to the bottom edge lie over the page on purpose, and are no bars.
  for (const e of touch ? all("body *") : []) {
    const { position, top, bottom } = getComputedStyle(e);
    if (position !== "fixed" && (position !== "sticky" || (top === "auto" && bottom === "auto"))) continue;
    if (theirs(e) || !shown(e) || e.closest('dialog, [popover], [role="dialog"], [role="alertdialog"]')) continue;
    const box = e.getBoundingClientRect();
    const layer = position === "fixed" && box.top < innerHeight / 3 && box.bottom >= innerHeight - 1;
    if (!layer && box.width >= root.clientWidth / 2 && box.height > innerHeight / 3 + 0.5)
      problems.push(
        `rule bar-height: ${what(e)} stays on the screen and covers ${Math.round(box.height)} of its ${innerHeight} px, more than a third`,
      );
  }

  // Contrast: paint what lies behind the words, then the words, and read the two colors.
  const base = document.body.appendChild(document.createElement("div"));
  base.style.background = "Canvas";
  const canvas = getComputedStyle(base).backgroundColor;
  base.remove();
  const paint = (color: string, alpha: number): void => {
    pen.globalAlpha = alpha;
    pen.fillStyle = color;
    pen.fillRect(0, 0, 1, 1);
  };
  const light = (): number => {
    const [r = 0, g = 0, b = 0] = [...pen.getImageData(0, 0, 1, 1).data].map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (e: Element, color: string, style: CSSStyleDeclaration, words: string): void => {
    if (theirs(e) || e.closest(':disabled, [aria-disabled="true"]')) return;
    const chain: Element[] = [];
    for (let at: Element | null = e; at; at = at.parentElement) chain.unshift(at);
    paint(canvas, 1);
    let alpha = 1;
    for (const at of chain) {
      const s = getComputedStyle(at);
      alpha *= Number(s.opacity);
      paint(s.backgroundColor, alpha);
    }
    const behind = light();
    paint(color, alpha);
    const front = light();
    const ratio = (Math.max(front, behind) + 0.05) / (Math.min(front, behind) + 0.05);
    const size = Number.parseFloat(style.fontSize);
    const least = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
    if (ratio < least)
      problems.push(`rule contrast: "${words.trim().slice(0, 40)}" is ${ratio.toFixed(2)}:1, less than ${least}:1`);
  };
  for (const node of textNodes(document.body)) {
    const e = node.parentElement as Element;
    const style = getComputedStyle(e);
    contrast(e, e instanceof SVGElement ? style.fill : style.color, style, node.data);
  }
  for (const e of all<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")) {
    if (!shown(e) || ["checkbox", "radio", "range", "color", "file", "image", "hidden"].includes(e.type)) continue;
    const words = e instanceof HTMLSelectElement ? chosen(e) : e.value;
    const inked = getComputedStyle((e instanceof HTMLSelectElement && face(e)) || e);
    if (words) contrast(e, inked.color, inked, words);
    else if ("placeholder" in e && e.placeholder)
      contrast(e, getComputedStyle(e, "::placeholder").color, getComputedStyle(e), e.placeholder);
  }

  // Under an open modal dialog the page's own main button cannot be pressed.
  const front = all("dialog:modal").at(-1) ?? document;
  const main = all("button.main, .button.main", front).filter(shown);
  if (main.length > 1) problems.push(`rule one-main-button: ${main.length} main buttons: ${main.map(what).join(", ")}`);

  const dialog = 'dialog, [role="dialog"], [role="alertdialog"]';
  for (const e of all(dialog))
    if (e.parentElement?.closest(dialog)) problems.push(`rule dialog-in-dialog: ${what(e)} is inside a dialog`);

  // Playwright is asked for a name once per control, which took half the time of a whole run. So a name that is plain
  // here is not asked for: an aria-label, words in sight in a control named by its words, or in a field's label.
  const byWords = /^(button|link|tab|menuitem|menuitemcheckbox|menuitemradio|checkbox|radio|switch|option)$/;
  const words = (within: Element): boolean =>
    textNodes(within).some((node) => {
      const other = node.parentElement?.closest('[aria-hidden="true"], [aria-label], [aria-labelledby]');
      return !other || !within.contains(other);
    });
  const named = (e: HTMLElement): boolean => {
    const role = e.getAttribute("role");
    if (e.hasAttribute("aria-labelledby")) return false;
    if (e.getAttribute("aria-label")?.trim()) return true;
    if (e instanceof HTMLInputElement || e instanceof HTMLSelectElement || e instanceof HTMLTextAreaElement)
      return !role && [...(e.labels ?? [])].some(words);
    return (role ? byWords.test(role) : e.matches("a[href], button")) && words(e);
  };

  return {
    problems,
    controls: controls.flatMap((e, at) => {
      if (named(e)) return [];
      e.dataset.designControl = String(at);
      return [{ at, what: what(e) }];
    }),
  };
}
