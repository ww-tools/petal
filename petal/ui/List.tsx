import { type FocusEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Hold } from "./Hold";
import { Menu } from "./Menu";
import { move, still } from "./motion";
import { type Kept, merge, neighbour } from "./order";
import { useReorder } from "./useReorder";
import { useSwipe } from "./useSwipe";
import "./lists.css";

export interface Action {
  name: string;
  act: () => void;
  /** It cannot be restored (deleting for good): the button has to be held. */
  forever?: boolean;
  disabled?: boolean;
}

interface Props<T> {
  /** What the list is of, for screen readers. */
  label: string;
  items: readonly T[];
  id: (item: T) => string;
  /** The words for one item, used in the names of its controls. */
  name: (item: T) => string;
  children: (item: T) => ReactNode;
  /** With it, rows can be dragged by a grip into another order, or moved up and down under "More". Give the new order back as `items` at once. */
  onReorder?: (next: T[]) => void;
  /** What can be done with one row: under "More", and on touch also by swiping the row. */
  actions?: (item: T) => readonly Action[];
  /** Shown when there is nothing, with the button that fills it. */
  empty?: ReactNode;
}

/** Rows of like things. A row taken out of `items` closes up, and the focus goes to the row beside it. */
export function List<T>({ label, items, id, name, children, onReorder, actions, empty }: Props<T>) {
  const { list, grip, nudge, offset, held, said } = useReorder(items, id, name, onReorder);
  const swipe = useSwipe();
  const [seen, setSeen] = useState(() => ({ items, rows: merge([], items, id, false) }));
  if (seen.items !== items) setSeen({ items, rows: merge(seen.rows, items, id, !still()) });
  const closed = (key: string): void =>
    setSeen((last) => ({ ...last, rows: last.rows.filter((row) => !(row.gone && row.id === key)) }));

  const box = useRef<HTMLDivElement>(null);
  const focused = useRef<{ id: string; grip: boolean }>(undefined);
  const before = useRef<string[]>([]);

  useLayoutEffect(() => {
    const last = before.current;
    const ids = items.map(id);
    before.current = ids;
    const was = focused.current;
    if (!was || ids.includes(was.id) || !last.includes(was.id)) return;
    focused.current = undefined;
    const next = neighbour(last, ids, was.id);
    // A moment later, so that a menu or a dialog that asked has closed.
    setTimeout(() => {
      const active = document.activeElement;
      const leaving = active?.closest("[data-gone]");
      if (!box.current || (active && active !== document.body && !leaving)) return;
      const row = next && box.current.querySelector<HTMLElement>(`li[data-id="${CSS.escape(next)}"]:not([data-gone])`);
      const target = row
        ? (row.querySelector<HTMLElement>(was.grip ? ".grip" : ".row-main > .button:not(.grip)") ??
          row.querySelector<HTMLElement>("button, a[href], input") ??
          row)
        : (box.current.querySelector<HTMLElement>(".list-empty button") ?? box.current);
      target.focus();
    });
  });

  const onFocus = (event: FocusEvent): void => {
    const key = event.target.closest("li[data-id]")?.getAttribute("data-id");
    if (key) focused.current = { id: key, grip: event.target.matches(".grip") };
  };
  // Forgotten when the person goes elsewhere, so that a later change does not pull the focus back.
  const onBlur = (event: FocusEvent): void => {
    const from = event.target;
    const to = event.relatedTarget;
    if (to && !box.current?.contains(to) && !to.closest("dialog, [popover]")) focused.current = undefined;
    if (!to) {
      setTimeout(() => {
        if (from.isConnected && !from.closest("[data-gone], [inert]") && document.activeElement === document.body)
          focused.current = undefined;
      });
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it only notes where the focus is inside it
    <div ref={box} tabIndex={-1} onFocus={onFocus} onBlur={onBlur}>
      <ul ref={list} className={held ? "list sorting" : "list"} aria-label={label}>
        {seen.rows.map((row) => {
          const slid = swipe.slide?.id === row.id ? swipe.slide : undefined;
          const lifted = held?.id === row.id;
          const by = offset(row.id);
          const todo = actions?.(row.item) ?? [];
          const at = items.findIndex((item) => id(item) === row.id);
          const moves: Action[] = [];
          if (onReorder && at > 0) moves.push({ name: "Move up", act: () => nudge(row.id, -1) });
          if (onReorder && at >= 0 && at < items.length - 1)
            moves.push({ name: "Move down", act: () => nudge(row.id, 1) });
          const more = [...moves, ...todo];
          return (
            <Row
              key={row.id}
              row={row}
              onClosed={closed}
              className={[todo.length && "swipes", lifted && "lifted", lifted && held.keys && "by-keys"]
                .filter(Boolean)
                .join(" ")}
              transform={lifted ? `translateY(${by}px) scale(1.02)` : by ? `translateY(${by}px)` : undefined}
              handlers={todo.length ? swipe.row(row.id) : undefined}
            >
              <div className="row-track">
                <div className="row-main">
                  {onReorder && (
                    <button
                      type="button"
                      className="button bare grip"
                      aria-label={`Move ${name(row.item)}`}
                      aria-pressed={lifted}
                      onContextMenu={(e) => e.preventDefault()}
                      {...grip(row.id)}
                    >
                      <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">
                        {[2, 8, 14].map((y) => (
                          <path key={y} d={`M0 ${y - 1.5}h3v3H0zM7 ${y - 1.5}h3v3H7z`} />
                        ))}
                      </svg>
                    </button>
                  )}
                  <div className="row-body">{children(row.item)}</div>
                  {more.length > 0 && <Menu name="More" label={`More for ${name(row.item)}`} items={more} />}
                </div>
                {todo.length > 0 && (
                  <div
                    className={slid?.held ? "row-actions held" : "row-actions"}
                    style={{ transform: slid ? `translateX(${-slid.px}px)` : undefined }}
                    inert={swipe.open !== row.id}
                  >
                    {todo.map((action) => {
                      const act = (): void => {
                        swipe.close();
                        action.act();
                      };
                      return action.forever ? (
                        <Hold key={action.name} disabled={action.disabled} onHeld={act}>
                          {action.name}
                        </Hold>
                      ) : (
                        <button
                          key={action.name}
                          type="button"
                          className="button"
                          disabled={action.disabled}
                          onClick={act}
                        >
                          {action.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </Row>
          );
        })}
      </ul>
      {items.length === 0 && empty && <div className="list-empty">{empty}</div>}
      <p className="unseen" aria-live="assertive">
        {said}
      </p>
    </div>
  );
}

interface RowProps {
  row: Kept<unknown>;
  onClosed: (id: string) => void;
  className: string;
  transform: string | undefined;
  handlers: ReturnType<ReturnType<typeof useSwipe>["row"]> | undefined;
  children: ReactNode;
}

function Row({ row, onClosed, className, transform, handlers, children }: RowProps) {
  const li = useRef<HTMLLIElement>(null);
  const done = useRef(onClosed);
  done.current = onClosed;
  useEffect(() => {
    const element = li.current;
    if (!row.gone || !element) return;
    let current = true;
    const height = element.offsetHeight;
    // The end is set first, so that the row does not spring open again before it is taken away.
    Object.assign(element.style, { height: "0px", borderBottomWidth: "0px", opacity: "0" });
    void move(
      element,
      [
        { height: `${height}px`, opacity: 1 },
        { height: "0px", opacity: 0 },
      ],
      180,
    ).then(() => current && done.current(row.id));
    return () => {
      current = false;
      for (const animation of element.getAnimations()) animation.cancel();
      Object.assign(element.style, { height: "", borderBottomWidth: "", opacity: "" });
    };
  }, [row.gone, row.id]);
  return (
    <li
      ref={li}
      data-id={row.id}
      data-gone={row.gone || undefined}
      inert={row.gone}
      tabIndex={-1}
      className={className || undefined}
      style={{ transform }}
      {...handlers}
    >
      {children}
    </li>
  );
}
