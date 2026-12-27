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

/** Dragging rows of a list into another order, by the grip: with a pointer, or with Space and the arrows. */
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

  const hold = (next: Held | undefined): void => {
    now.current = next;
    setShown(next);
  };
  const row = (key: string) => list.current?.querySelector<HTMLElement>(`:scope > [data-id="${CSS.escape(key)}"]`);
  const where = (at: number): string => `place ${at + 1} of ${items.length}`;
  const called = (from: number): string => {
    const item = items[from];
    return item === undefined ? "" : name(item);
  };

  const pick = (key: string, keys: boolean): void => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>(":scope > li:not([data-gone])") ?? [])];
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
  useLayoutEffect(() => () => stop.current?.(), []);

  const onPointerDown =
    (key: string) =>
    (event: PointerEvent<HTMLElement>): void => {
      if (event.button !== 0 || now.current) return;
      const grip = event.currentTarget;
      grip.setPointerCapture(event.pointerId);
      grip.focus({ preventScroll: true });
      const around = scroller(grip);
      const startY = event.clientY;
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
      const onMove = (e: globalThis.PointerEvent): void => {
        y = e.clientY;
        if (!started && Math.abs(y - startY) < 4) return;
        if (!started) {
          started = true;
          pick(key, false);
          frame = requestAnimationFrame(roll);
        }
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

  return { list, grip, nudge, offset, held, said };
}
