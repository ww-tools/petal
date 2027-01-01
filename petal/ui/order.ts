/* The arithmetic of List: where rows go, and which row is next. No page needed. */

/** A new list with the item at `from` moved to place `to`; `list` is not changed. To animate a change, see `move`. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export interface Box {
  top: number;
  height: number;
}

/** The place a row belongs after being dragged `by` pixels: its leading edge has to pass the middle of another. */
export function placeAt(boxes: readonly Box[], from: number, by: number): number {
  const own = boxes[from];
  if (!own) return from;
  const edge = own.top + by + (by > 0 ? own.height : 0);
  const middles = boxes.map((b) => b.top + b.height / 2);
  if (by > 0) return from + middles.filter((middle, i) => i > from && edge > middle).length;
  return from - middles.filter((middle, i) => i < from && edge < middle).length;
}

/** How far row `i` moves while row `from` is held over place `to`. */
export function shift(boxes: readonly Box[], from: number, to: number, i: number): number {
  const own = boxes[from];
  const there = boxes[to];
  if (!own || !there) return 0;
  if (i === from) return to > from ? there.top + there.height - own.top - own.height : there.top - own.top;
  if (i > from && i <= to) return -own.height;
  if (i >= to && i < from) return own.height;
  return 0;
}

export interface Kept<T> {
  id: string;
  item: T;
  /** Taken out of the data, still on the page while it closes up. */
  gone: boolean;
}

/** The rows to show: those of `items`, and with `keep` the removed ones where they were. */
export function merge<T>(
  before: readonly Kept<T>[],
  items: readonly T[],
  id: (item: T) => string,
  keep: boolean,
): Kept<T>[] {
  const next: Kept<T>[] = items.map((item) => ({ id: id(item), item, gone: false }));
  if (!keep) return next;
  const present = new Set(next.map((row) => row.id));
  let previous: string | undefined;
  for (const row of before) {
    if (!present.has(row.id)) next.splice(next.findIndex((n) => n.id === previous) + 1, 0, { ...row, gone: true });
    previous = row.id;
  }
  return next;
}

/** The row that takes over when `gone` leaves: the next one that stays, else the one before. */
export function neighbour(before: readonly string[], left: readonly string[], gone: string): string | undefined {
  const at = before.indexOf(gone);
  const stays = (id: string): boolean => left.includes(id);
  return before.slice(at + 1).find(stays) ?? before.slice(0, Math.max(at, 0)).reverse().find(stays);
}
