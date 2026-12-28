import { useEffect, useRef } from "react";
import { still } from "./motion";
import { scrollerOf } from "./scroller";
import "./top.css";

/** What the button must not lie over. */
const IN_THE_WAY =
  'a[href], button, input, select, textarea, summary, label, [role="button"], [role="tab"], [role="checkbox"], ' +
  '[role="radio"], [role="switch"], [role="slider"], [contenteditable="true"], [draggable="true"], [data-tip], .toast';
/** From the edges of what scrolls, and between the places that are tried. */
const GAP = 16;
const STEP = 8;

/** Where a square of `size` lies over nothing, nearest the lower right of the area; `now` is kept while it is free. */
function spot(area: DOMRect, size: number, self: Element, now: DOMRect | undefined): { x: number; y: number } | null {
  const taken = [...document.querySelectorAll(IN_THE_WAY)]
    .filter((e) => e !== self && e.checkVisibility({ visibilityProperty: true }))
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 1 && r.height > 1 && r.bottom > area.top && r.top < area.bottom);
  const free = (x: number, y: number): boolean =>
    !taken.some((r) => x < r.right && x + size > r.left && y < r.bottom && y + size > r.top);
  const right = area.right - GAP - size;
  const low = area.bottom - GAP - size;
  // No higher than the middle: further up it would no longer be at the lower right.
  const high = Math.max(area.top + STEP, area.top + area.height / 2);
  if (free(right, low)) return { x: right, y: low };
  if (now && now.x >= area.left && now.x <= right && now.y >= high && now.y <= low && free(now.x, now.y)) return now;
  for (let x = right; x >= area.left; x -= STEP)
    for (let y = low; y >= high; y -= STEP) if (free(x, y)) return { x, y };
  return null;
}

/** The part of the window that shows what scrolls, below what sticks at its top. */
function shown(box: HTMLElement | null): DOMRect {
  const page = document.documentElement;
  const whole = new DOMRect(0, 0, page.clientWidth, page.clientHeight);
  if (!box) {
    const top = Number.parseFloat(page.style.getPropertyValue("--top-bar-height")) || 0;
    return new DOMRect(0, top, whole.width, whole.height - top);
  }
  const r = box.getBoundingClientRect();
  const left = Math.max(r.left, 0);
  const top = Math.max(r.top, 0);
  return new DOMRect(left, top, Math.min(r.right, whole.right) - left, Math.min(r.bottom, whole.bottom) - top);
}

/**
 * A button back to the top, at the lower right once more than one window height has gone by. Put it at the end of what
 * scrolls, the page or a box: it keeps room there, so that it never lies over the last row, and moves aside from
 * controls. It puts the keyboard at the top too.
 */
export function BackToTop() {
  const end = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const room = end.current;
    const self = button.current;
    if (!room || !self) return;
    let frame = 0;
    const hide = (): void => {
      if (self.matches(":popover-open")) self.hidePopover();
    };
    const put = (): void => {
      frame = 0;
      const box = scrollerOf(room);
      const scroller = box ?? document.documentElement;
      const height = scroller.clientHeight;
      // Room only where the page is long enough for the button to come at all.
      const without = scroller.scrollHeight - room.offsetHeight;
      room.toggleAttribute("data-room", without + GAP + self.offsetHeight > 2 * height);
      if (scroller.scrollTop <= height) {
        hide();
        return;
      }
      const area = shown(box);
      const before = self.matches(":popover-open") ? self.getBoundingClientRect() : undefined;
      // A popover lies above everything and is placed against the window, also out of a box that is moved.
      if (!before) self.showPopover();
      const size = self.offsetWidth;
      const at = area.height >= size + 2 * GAP ? spot(area, size, self, before) : null;
      if (!at) {
        hide();
        return;
      }
      self.style.left = `${at.x}px`;
      self.style.top = `${at.y}px`;
    };
    const soon = (): void => {
      frame ||= requestAnimationFrame(put);
    };
    const sizes = new ResizeObserver(soon);
    sizes.observe(document.body);
    const changes = new MutationObserver(soon);
    changes.observe(document.body, { childList: true, subtree: true });
    // Scrolling of any box can move a control, or this box, under the button.
    document.addEventListener("scroll", soon, { capture: true, passive: true });
    window.addEventListener("resize", soon);
    put();
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      changes.disconnect();
      document.removeEventListener("scroll", soon, { capture: true });
      window.removeEventListener("resize", soon);
    };
  }, []);

  const up = (): void => {
    const room = end.current;
    if (!room) return;
    const box = scrollerOf(room);
    const bar = [...document.querySelectorAll<HTMLElement>(".top-bar")].find((e) => !scrollerOf(e));
    // The keyboard first, without scrolling, so that the next Tab is the first thing at the top.
    const top = box ?? bar ?? document.body;
    if (!top.hasAttribute("tabindex")) {
      top.tabIndex = -1;
      top.addEventListener("blur", () => top.removeAttribute("tabindex"), { once: true });
    }
    top.focus({ preventScroll: true });
    (box ?? window).scrollTo({ top: 0, behavior: still() ? "instant" : "smooth" });
  };

  return (
    <div ref={end} className="to-top-room">
      <button ref={button} type="button" popover="manual" className="to-top" aria-label="Back to top" onClick={up}>
        <span aria-hidden="true">↑</span>
      </button>
    </div>
  );
}
