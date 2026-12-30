import { useEffect, useRef } from "react";
import { still } from "./motion";
import { scrollerOf } from "./scroller";
import "./top.css";

/** What the button must not lie over. */
const IN_THE_WAY =
  'a[href], button, input, select, textarea, summary, label, [role="button"], [role="tab"], [role="checkbox"], ' +
  '[role="radio"], [role="switch"], [role="slider"], [contenteditable="true"], [draggable="true"], [data-tip], .toast';
/** From the edges of what scrolls, the least step to another place, and the most places looked at for one. */
const GAP = 16;
const STEP = 8;
const TRIES = 48;

type Point = { x: number; y: number };

/** The nearest fixed element at or around `from` that the button's room is not in. */
function foreignLayer(from: Element | null, room: Element): Element | null {
  for (let e = from; e && !e.contains(room); e = e.parentElement)
    if (getComputedStyle(e).position === "fixed") return e;
  return null;
}

/** The fixed layer the button's room is in. */
function ownLayer(room: Element): Element | null {
  for (let e: Element | null = room; e; e = e.parentElement) if (getComputedStyle(e).position === "fixed") return e;
  return null;
}

/**
 * What the button would take a press from at a point: a control, also one stretched beyond its box by a
 * pseudo-element, or a fixed layer that the button does not belong to. What is covered there is not asked.
 */
function atPoint({ x, y }: Point, self: Element, room: Element): Element | null {
  for (const hit of document.elementsFromPoint(x, y)) {
    if (self.contains(hit)) continue;
    const other = hit.closest(".to-top");
    // Another such button from outside this one's layer only lies there until it has moved away itself.
    if (other && ownLayer(room)?.contains(other) === false) continue;
    const control = hit.closest(IN_THE_WAY);
    if (control && !control.contains(room)) return control;
    // Such a button is fixed itself: what counts is the layer its room is in.
    return foreignLayer(other ? other.parentElement : hit, room);
  }
  return null;
}

/**
 * The bottom of the area, or the top of what sticks or is fixed there, such as a footer or a status line. What reaches
 * higher than the middle is a layer beside the page, not something at its foot.
 */
function footOf(area: DOMRect, size: number, room: Element): number {
  const across = [1, area.width / 4, area.width / 2, (area.width * 3) / 4, area.width - GAP - size / 2, area.width - 1];
  let foot = area.bottom;
  // Again for what stands on what was found.
  for (let n = 0; n < 3; n++) {
    let found = foot;
    for (const x of across) {
      const hit = document.elementsFromPoint(area.left + x, foot - 1).find((e) => !e.closest(".to-top"));
      for (let e = hit ?? null; e && !e.contains(room); e = e.parentElement) {
        const style = getComputedStyle(e);
        // What sticks only to the top, such as a name over its rows, may just be passing by.
        if (style.position !== "fixed" && !(style.position === "sticky" && style.bottom !== "auto")) continue;
        const top = e.getBoundingClientRect().top;
        if (top > area.top + area.height / 2) found = Math.min(found, top);
      }
    }
    if (found === foot) break;
    foot = found;
  }
  return foot;
}

/** Where a square of `size` takes no press, at the lower right of the area if it can; `now` is kept while it is free. */
function spot(area: DOMRect, size: number, self: Element, room: Element, now: DOMRect | undefined): Point | null {
  const right = area.right - GAP - size;
  const low = footOf(area, size, room) - GAP - size;
  if (low < area.top + STEP) return null;
  // No higher than the middle, unless the foot reaches there: further up it would no longer be at the lower right.
  const high = Math.min(Math.max(area.top + STEP, area.top + area.height / 2), low);
  const controls = [...document.querySelectorAll(IN_THE_WAY)]
    .filter((e) => e !== self && e.checkVisibility({ visibilityProperty: true }))
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 1 && r.height > 1 && r.bottom > area.top && r.top < area.bottom);
  /** What is in the way of a square there, and the point where it was met. */
  const inWay = ({ x, y }: Point): { found: Element; at: Point } | null => {
    // Its corners, the middles of its edges and its own middle, a pixel inside.
    const along = [1, size / 2, size - 1];
    const points = along.flatMap((dx) => along.map((dy) => ({ x: x + dx, y: y + dy })));
    // A control smaller than the square can lie between those: ask where the two meet, too.
    for (const r of controls) {
      const [left, end] = [Math.max(x, r.left), Math.min(x + size, r.right)];
      const [top, bottom] = [Math.max(y, r.top), Math.min(y + size, r.bottom)];
      if (left < end && top < bottom) points.push({ x: (left + end) / 2, y: (top + bottom) / 2 });
    }
    for (const at of points) {
      const found = atPoint(at, self, room);
      if (found) return { found, at };
    }
    return null;
  };

  if (!inWay({ x: right, y: low })) return { x: right, y: low };
  if (now && now.x >= area.left && now.x <= right && now.y >= high && now.y <= low && !inWay(now)) return now;
  // Left of what is in the way, or above it: the rightmost such place first, and of those the lowest.
  const open: Point[] = [{ x: right, y: low }];
  const known = new Set([`${right} ${low}`]);
  for (let n = 0; n < TRIES; n++) {
    open.sort((a, b) => b.x - a.x || b.y - a.y);
    const place = open.shift();
    if (!place) break;
    const taken = inWay(place);
    if (!taken) return place;
    const { found, at } = taken;
    let r = found.getBoundingClientRect();
    // Met outside its own box: it is stretched, over what it is placed in.
    const outside = at.x < r.left || at.x > r.right || at.y < r.top || at.y > r.bottom;
    if (outside && found instanceof HTMLElement && found.offsetParent) r = found.offsetParent.getBoundingClientRect();
    const left = { x: Math.min(place.x - STEP, r.left - size), y: place.y };
    const above = { x: place.x, y: Math.max(high, Math.min(place.y - STEP, r.top - size)) };
    for (const next of [left, above]) {
      const key = `${next.x} ${next.y}`;
      if (next.x < area.left || known.has(key)) continue;
      known.add(key);
      open.push(next);
    }
  }
  // A wide box full of controls uses up those places far from its left edge, where there may be room, as over names.
  for (let y = low; y >= high; y -= STEP) {
    const place = { x: area.left + GAP, y };
    if (!inWay(place)) return place;
  }
  return null;
}

/** The part of the window that shows what scrolls, below what sticks at its top. */
function shown(box: HTMLElement | null): DOMRect {
  const page = document.documentElement;
  const whole = new DOMRect(0, 0, page.clientWidth, page.clientHeight);
  const top = Number.parseFloat(page.style.getPropertyValue("--top-bar-height")) || 0;
  if (!box) {
    return new DOMRect(0, top, whole.width, whole.height - top);
  }
  // Inside its border and beside its scrollbar.
  const r = box.getBoundingClientRect();
  const [x, y] = [r.left + box.clientLeft, r.top + box.clientTop];
  const left = Math.max(x, 0);
  const high = Math.max(y, top);
  const right = Math.min(x + box.clientWidth, whole.right);
  return new DOMRect(left, high, right - left, Math.min(y + box.clientHeight, whole.bottom) - high);
}

/** Scrolls a box, or the page (null), to its start and puts the keyboard there. */
export function toStart(box: HTMLElement | null): void {
  const bar = [...document.querySelectorAll<HTMLElement>(".top-bar")].find((e) => !scrollerOf(e));
  // The keyboard first, without scrolling, so that the next Tab is the first thing at the top.
  const top = box ?? bar ?? document.body;
  if (!top.hasAttribute("tabindex")) {
    top.tabIndex = -1;
    top.addEventListener("blur", () => top.removeAttribute("tabindex"), { once: true });
  }
  top.focus({ preventScroll: true });
  // A box whose start is out of sight comes back into it, below what stays at the top.
  box?.scrollIntoView({ block: "nearest" });
  (box ?? window).scrollTo({ top: 0, behavior: still() ? "instant" : "smooth" });
}

/**
 * A button back to the top, at the lower right once more than one window height has gone by. Put it at the end of what
 * scrolls, the page or a box: it keeps room there, so that it never lies over the last row, stands above what sticks
 * at the bottom, and moves aside from controls and other fixed layers, at last to the left edge, or goes. It puts the
 * keyboard at the top too.
 * Where rows are links as a whole, give the box around them the class `to-top-strip`, or there is no place for it.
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
      // A dialog that holds the rest of the page hides the button of what is not in it.
      const under = document.querySelector("dialog:modal")?.contains(room) === false;
      const at = under || area.height < size + 2 * GAP ? null : spot(area, size, self, room, before);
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
    // A class or an attribute can open something too. What any such button does to itself is left out, or the buttons of
    // one page would wake each other for ever.
    const changes = new MutationObserver((all) => {
      if (all.some((change) => !(change.target as Element).closest(".to-top-room"))) soon();
    });
    changes.observe(document.body, { attributes: true, childList: true, subtree: true });
    // What slides or grows into place is looked at again once it is there.
    const arrived = ["transitionend", "animationend"] as const;
    for (const event of arrived) document.addEventListener(event, soon, true);
    // Scrolling of any box can move a control, or this box, under the button.
    document.addEventListener("scroll", soon, { capture: true, passive: true });
    window.addEventListener("resize", soon);
    put();
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      changes.disconnect();
      for (const event of arrived) document.removeEventListener(event, soon, true);
      document.removeEventListener("scroll", soon, { capture: true });
      window.removeEventListener("resize", soon);
    };
  }, []);

  const up = (): void => {
    const room = end.current;
    if (room) toStart(scrollerOf(room));
  };

  return (
    <div ref={end} className="to-top-room">
      <button ref={button} type="button" popover="manual" className="to-top" aria-label="Back to top" onClick={up}>
        <span aria-hidden="true">↑</span>
      </button>
    </div>
  );
}
