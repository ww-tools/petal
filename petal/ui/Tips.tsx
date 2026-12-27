import { useEffect, useId } from "react";
import "./waiting.css";

/** How far the words are from the pointer, or from the focused thing. */
const GAP = 12;

/**
 * One tooltip for the whole page, over anything with `data-tip="words"`, such as the bars of a chart. It follows the
 * pointer, comes with a tap or keyboard focus, and Escape hides it. A product has it once, at its root. Give what has
 * a tip `tabIndex={0}` and a name, so that the keyboard reaches it.
 */
export function Tips() {
  const id = useId();
  useEffect(() => {
    const box = document.createElement("div");
    box.id = id;
    box.className = "tip";
    box.setAttribute("role", "tooltip");
    box.popover = "manual";

    let shown: Element | null = null;
    let focused = false;
    /** Where the pointer was; unused for what the keyboard showed. */
    let at = { x: 0, y: 0 };
    let dismissed: Element | null = null;
    let described: string | null = null;

    const put = (): void => {
      if (!shown) return;
      const { offsetWidth: width, offsetHeight: height } = box;
      const of = shown.getBoundingClientRect();
      const x = focused ? of.left + of.width / 2 : at.x;
      const top = focused ? of.top : at.y;
      const bottom = focused ? of.bottom : at.y;
      const above = top - height - GAP;
      const room = document.documentElement.clientWidth - width - 8;
      box.style.left = `${Math.max(8, Math.min(x - width / 2, room))}px`;
      // Above, so that a finger does not cover it.
      box.style.top = `${Math.max(8, above >= 8 ? above : Math.min(bottom + GAP * 2, innerHeight - height - 8))}px`;
    };
    const changes = new MutationObserver((records) => {
      if (records.every((r) => box.contains(r.target))) return;
      const words = shown?.isConnected && shown.getAttribute("data-tip");
      if (!words) hide();
      else if (box.textContent !== words) {
        box.textContent = words;
        put();
      }
    });
    const hide = (): void => {
      if (!shown) return;
      changes.disconnect();
      if (focused) {
        if (described === null) shown.removeAttribute("aria-describedby");
        else shown.setAttribute("aria-describedby", described);
      }
      shown = null;
      box.remove();
    };
    const show = (target: Element, byKeys: boolean): void => {
      const words = target.getAttribute("data-tip");
      if (!words) {
        hide();
        return;
      }
      if (target !== shown || byKeys !== focused) {
        hide();
        shown = target;
        focused = byKeys;
        box.textContent = words;
        // Inside an open dialog it can also be read out; opened last, it lies over the dialog.
        (target.closest("dialog") ?? document.body).append(box);
        box.showPopover();
        if (byKeys) {
          described = target.getAttribute("aria-describedby");
          if (target.getAttribute("aria-label") !== words) target.setAttribute("aria-describedby", id);
        }
        changes.observe(document.body, { subtree: true, childList: true, attributeFilter: ["data-tip"] });
      } else if (box.textContent !== words) box.textContent = words;
      put();
    };

    const point = (event: PointerEvent): void => {
      // A finger stays with the element it began on, so what is under it now is looked up.
      const under =
        event.pointerType === "touch" ? document.elementFromPoint(event.clientX, event.clientY) : event.target;
      const target = under instanceof Element ? under.closest("[data-tip]") : null;
      if (target !== dismissed) dismissed = null;
      at = { x: event.clientX, y: event.clientY };
      if (target && !dismissed) show(target, false);
      // What the keyboard showed stays while the mouse moves elsewhere, but not after a press elsewhere.
      else if (!focused || event.type === "pointerdown") hide();
    };
    // The mouse left the window. A lifted finger leaves too, and its words stay until the next tap.
    const out = (event: PointerEvent): void => {
      if (event.pointerType !== "touch" && !event.relatedTarget && !focused) hide();
    };
    const focus = (event: FocusEvent): void => {
      const from = event.target as Element;
      const target = from.closest("[data-tip]");
      if (target && from.matches(":focus-visible")) show(target, true);
    };
    const blur = (): void => {
      if (focused) hide();
    };
    const key = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || !shown) return;
      // Only the words go away, not a dialog around them.
      event.preventDefault();
      dismissed = shown;
      hide();
    };
    const scroll = (): void => {
      if (focused) put();
      else hide();
    };

    const listening = new AbortController();
    const options = { capture: true, signal: listening.signal };
    document.addEventListener("pointermove", point, options);
    document.addEventListener("pointerdown", point, options);
    document.addEventListener("pointerout", out, options);
    // The finger is scrolling the page.
    document.addEventListener("pointercancel", hide, options);
    document.addEventListener("focusin", focus, options);
    document.addEventListener("focusout", blur, options);
    document.addEventListener("keydown", key, options);
    document.addEventListener("scroll", scroll, options);
    return () => {
      listening.abort();
      hide();
    };
  }, [id]);
  return null;
}
