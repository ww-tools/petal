import { type KeyboardEvent, type PointerEvent, useLayoutEffect, useRef, useState } from "react";
import { move } from "./motion";
import { type Box, moved, placeAt, shift } from "./order";

interface Held {
  id: string;
  from: number;
  to: number;
  by: number;
  keys: boolean;
  boxes: Box[];
  /** The ids when it was picked up: when the data changes underneath, the row is let go. */
  all: string;
}

/** The nearest thing around that scrolls up and down, else the page. */
function scroller(from: Element): Element {
  for (let at = from.parentElement; at && at !== document.body; at = at.parentElement) {
    if (at.scrollHeight > at.clientHeight && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  }
  return document.documentElement;
}

/** How long a finger rests on a handle before it drags; moving further than `SLIP` px sooner is a swipe. */
const HOLD = 400;
const SLIP = 8;

/**
 * The order of a list's rows, changed by a Handle or by List's grip. Put `list` on the ul or ol, `row(id)` on each of
 * its li, in the order of `items`, and `said` in a live region. Give the new order back as `items` at once.
 */
export function useReorder<T>(
  items: readonly T[],
  id: (item: T) => string,
  name: (item: T) => string,
  onReorder: ((next: T[]) => void) | undefined,
) {
  const [shown, setShown] = useState<Held>();
  const [said, setSaid] = useState("");
  const list = useRef<HTMLUListElement>(null);
  const now = useRef<Held>(undefined);
  const landed = useRef<{ id: string; top: number; refocus: boolean }>(undefined);
  const stop = useRef<() => void>(undefined);
  const all = items.map(id).join("\n");
  const held = shown?.all === all ? shown : undefined;
  // A drag outlives the render it began in, and what has arrived since must not be undone by the drop.
  const latest = useRef({ items, onReorder, all });
  latest.current = { items, onReorder, all };
  const dragged = useRef(false);

  const hold = (next: Held | undefined): void => {
    now.current = next;
    setShown(next);
  };
  const row = (key: string) => list.current?.querySelector<HTMLElement>(`:scope > [data-id="${CSS.escape(key)}"]`);
  const where = (at: number): string => `place ${at + 1} of ${latest.current.items.length}`;
  const called = (from: number): string => {
    const item = latest.current.items[from];
    return item === undefined ? "" : name(item);
  };

  const pick = (key: string, keys: boolean): void => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>(":scope > li:not([data-gone])") ?? [])];
    const { items, all } = latest.current;
    const from = items.findIndex((item) => id(item) === key);
    const boxes = rows.map((li) => ({ top: li.offsetTop, height: li.offsetHeight }));
    hold({ id: key, from, to: from, by: 0, keys, boxes, all });
    setSaid(
      `Picked up ${called(from)}, ${where(from)}.${keys ? " Arrows move it, Space drops it, Escape cancels." : ""}`,
    );
  };
  const drop = (keep: boolean, refocus = true): void => {
    const last = now.current;
    stop.current?.();
    if (!last) return;
    hold(undefined);
    const { items, onReorder, all } = latest.current;
    if (last.all !== all) return;
    const to = keep ? last.to : last.from;
    setSaid(
      keep ? `Dropped ${called(last.from)}, ${where(to)}.` : `${called(last.from)} is back at ${where(last.from)}.`,
    );
    const top = row(last.id)?.getBoundingClientRect().top;
    if (top !== undefined) landed.current = { id: last.id, top, refocus };
    if (to !== last.from) onReorder?.(moved(items, last.from, to));
  };

  useLayoutEffect(() => {
    const last = landed.current;
    if (!last || now.current) return;
    landed.current = undefined;
    const li = row(last.id);
    if (!li) return;
    // Moving a row in the page can take the focus from its grip.
    if (last.refocus && document.activeElement === document.body) li.querySelector<HTMLElement>(".grip")?.focus();
    const by = last.top - li.getBoundingClientRect().top;
    if (by) void move(li, [{ transform: `translateY(${by}px)` }, { transform: "none" }], 150);
  });
  // A row that came or went has moved the places: the one held is let go.
  useLayoutEffect(() => {
    if (!now.current || now.current.all === all) return;
    stop.current?.();
    hold(undefined);
  });
  useLayoutEffect(() => () => stop.current?.(), []);

  const onPointerDown =
    (key: string, onHold?: () => void) =>
    (event: PointerEvent<HTMLElement>): void => {
      if (event.button !== 0 || now.current || stop.current) return;
      dragged.current = false;
      const grip = event.currentTarget;
      grip.setPointerCapture(event.pointerId);
      grip.focus({ preventScroll: true });
      const around = scroller(grip);
      const startX = event.clientX;
      const startY = event.clientY;
      // A finger or a pen on a Handle may be there to scroll: it has to rest first.
      const rests = onHold !== undefined && event.pointerType !== "mouse";
      let waiting: number | undefined;
      const startScroll = around.scrollTop;
      let y = startY;
      let frame = 0;
      let started = false;
      const follow = (): void => {
        const last = now.current;
        const own = last?.boxes[last.from];
        const first = last?.boxes[0];
        const end = last?.boxes.at(-1);
        if (!last || !own || !first || !end) return;
        const wanted = y - startY + around.scrollTop - startScroll;
        const by = Math.max(first.top - own.top, Math.min(wanted, end.top + end.height - own.top - own.height));
        const to = placeAt(last.boxes, last.from, by);
        if (to !== last.to) setSaid(`${called(last.from)}, ${where(to)}.`);
        if (by !== last.by || to !== last.to) hold({ ...last, by, to });
      };
      // Near the top or bottom of what scrolls, it scrolls along.
      const roll = (): void => {
        const page = around === document.documentElement;
        const box = around.getBoundingClientRect();
        const top = page ? 0 : box.top;
        const bottom = page ? innerHeight : box.bottom;
        if (y < top + 48 && y < startY) around.scrollTop -= 8;
        if (y > bottom - 48 && y > startY) around.scrollTop += 8;
        follow();
        frame = requestAnimationFrame(roll);
      };
      const begin = (): void => {
        if (!grip.isConnected) {
          stop.current?.();
          return;
        }
        started = true;
        dragged.current = true;
        onHold?.();
        pick(key, false);
        frame = requestAnimationFrame(roll);
      };
      const onMove = (e: globalThis.PointerEvent): void => {
        y = e.clientY;
        if (!started && rests) {
          if (Math.hypot(e.clientX - startX, y - startY) > SLIP) stop.current?.();
          return;
        }
        if (!started && Math.abs(y - startY) < 4) return;
        if (!started) begin();
        follow();
      };
      const onUp = (): void => (started ? drop(true) : stop.current?.());
      const onCancel = (): void => (started ? drop(false) : stop.current?.());
      const onEscape = (e: globalThis.KeyboardEvent): void => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        onCancel();
      };
      stop.current = () => {
        stop.current = undefined;
        clearTimeout(waiting);
        cancelAnimationFrame(frame);
        grip.removeEventListener("pointermove", onMove);
        grip.removeEventListener("pointerup", onUp);
        grip.removeEventListener("pointercancel", onCancel);
        removeEventListener("keydown", onEscape, true);
      };
      grip.addEventListener("pointermove", onMove);
      grip.addEventListener("pointerup", onUp);
      grip.addEventListener("pointercancel", onCancel);
      addEventListener("keydown", onEscape, true);
      if (rests) waiting = window.setTimeout(begin, HOLD);
    };

  /** Everything the grip of one row needs. */
  const grip = (key: string) => ({
    onPointerDown: onPointerDown(key),
    // A click with no pointer behind it: Space or Enter, or a screen reader.
    onClick: (event: { detail: number }): void => {
      if (event.detail !== 0) return;
      if (now.current) drop(true);
      else pick(key, true);
    },
    onKeyDown: (event: KeyboardEvent): void => {
      const last = now.current;
      if (!last?.keys) return;
      if (event.key === "Escape") {
        // Not also closing a dialog around the list.
        event.preventDefault();
        event.stopPropagation();
        drop(false);
      }
      const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      const to = Math.max(0, Math.min(items.length - 1, last.to + step));
      hold({ ...last, to, by: shift(last.boxes, last.from, to, last.from) });
      setSaid(`${called(last.from)}, ${where(to)}.`);
      const there = last.boxes[to];
      const top = (list.current?.getBoundingClientRect().top ?? 0) + (there?.top ?? 0);
      const bottom = top + (there?.height ?? 0);
      if (top < 0) scroller(event.currentTarget).scrollTop += top - 8;
      else if (bottom > innerHeight) scroller(event.currentTarget).scrollTop += bottom - innerHeight + 8;
    },
    onBlur: (): void => {
      if (now.current?.keys) drop(false, false);
    },
  });

  /** To another place without dragging, from a Handle's menu. */
  const send = (key: string, to: number): void => {
    const from = items.findIndex((item) => id(item) === key);
    const top = row(key)?.getBoundingClientRect().top;
    if (top !== undefined) landed.current = { id: key, top, refocus: true };
    onReorder?.(moved(items, from, to));
    setSaid(`Moved ${called(from)} to ${where(to)}.`);
  };

  /** Everything a Handle needs; `onHold` is called when a drag begins. */
  const handle = (key: string, onHold: () => void) => ({
    name: called(items.findIndex((item) => id(item) === key)),
    at: items.findIndex((item) => id(item) === key),
    last: items.length - 1,
    send: (to: number): void => send(key, to),
    onPointerDown: onPointerDown(key, onHold),
    // The click that may end a drag opens no menu. The keyboard's has no pointer behind it.
    onClick: (event: { detail: number; preventDefault: () => void }): void => {
      if (dragged.current && event.detail !== 0) event.preventDefault();
    },
    dragging: (): boolean => now.current !== undefined,
  });

  /** One place up or down without dragging, for whoever cannot drag. */
  const nudge = (key: string, step: -1 | 1): void => {
    const from = items.findIndex((item) => id(item) === key);
    const top = row(key)?.getBoundingClientRect().top;
    if (top !== undefined) landed.current = { id: key, top, refocus: false };
    onReorder?.(moved(items, from, from + step));
    setSaid(`Moved ${called(from)} to ${where(from + step)}.`);
    // Moving a row in the page can take the focus from its button.
    setTimeout(() => {
      if (document.activeElement === document.body)
        row(key)?.querySelector<HTMLElement>(".row-main > .button:not(.grip)")?.focus();
    });
  };

  /** How far the row is moved for now. */
  const offset = (key: string): number => {
    if (!held) return 0;
    if (key === held.id) return held.by;
    const at = items.findIndex((item) => id(item) === key);
    return shift(held.boxes, held.from, held.to, at);
  };

  /** Everything the li of one row needs, where the list is not List's own. */
  const rowProps = (key: string) => {
    const lifted = held?.id === key;
    const by = offset(key);
    return {
      "data-id": key,
      className: lifted ? "lifted" : undefined,
      style: { transform: lifted ? `translateY(${by}px) scale(1.02)` : by ? `translateY(${by}px)` : undefined },
    };
  };

  return { list, row: rowProps, handle, grip, nudge, offset, held, said };
}
