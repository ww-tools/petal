import { type KeyboardEvent, type PointerEvent, type ReactNode, useRef, useState } from "react";
import "./strip.css";

interface Props<T> {
  /** What is shown, for screen readers. */
  label: string;
  items: readonly T[];
  id: (item: T) => string;
  /** The words for one item, said when it comes to the middle. */
  name: (item: T) => string;
  children: (item: T) => ReactNode;
}

/** One item in front, its neighbours smaller behind it. Buttons, arrow keys and swiping bring the next one. */
export function Carousel<T>({ label, items, id, name, children }: Props<T>) {
  const [kept, setKept] = useState<{ id?: string; at: number }>({ at: 0 });
  const box = useRef<HTMLElement>(null);
  const start = useRef<{ x: number; y: number }>(undefined);
  const swiped = useRef(false);
  // The same item stays in the middle when others come or go. If it goes itself, its place is taken.
  const found = items.findIndex((item) => id(item) === kept.id);
  const at = found >= 0 ? found : Math.max(0, Math.min(kept.at, items.length - 1));
  const middle = items[at];
  if (middle === undefined) return null;
  if (kept.id !== id(middle) || kept.at !== at) setKept({ id: id(middle), at });
  const many = items.length > 1;

  const go = (step: number): void => {
    const next = items[at + step];
    if (next === undefined) return;
    // The item that leaves becomes inert, which would drop the focus out of the page.
    if (document.activeElement?.closest(".slide")) box.current?.focus();
    setKept({ id: id(next), at: at + step });
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const target = event.target as Element;
    if (!step || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (target.closest('input, textarea, select, [contenteditable], [role="tablist"]')) return;
    event.preventDefault();
    go(step);
  };
  const onPointerDown = (event: PointerEvent): void => {
    swiped.current = false;
    const typing = (event.target as Element).closest("input, textarea, select");
    start.current =
      event.pointerType === "mouse" || !event.isPrimary || typing ? undefined : { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: PointerEvent): void => {
    const from = start.current;
    start.current = undefined;
    if (!from) return;
    const dx = event.clientX - from.x;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(event.clientY - from.y)) return;
    swiped.current = true;
    go(dx < 0 ? 1 : -1);
  };

  return (
    <section
      ref={box}
      className={many ? "carousel" : "carousel alone"}
      aria-label={label}
      aria-roledescription="carousel"
      tabIndex={-1}
      onKeyDown={onKeyDown}
    >
      <div
        className="slides"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          start.current = undefined;
        }}
        // The end of a swipe is not a press.
        onClickCapture={(e) => {
          if (!swiped.current) return;
          swiped.current = false;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        {items.map((item, index) => {
          const away = index - at;
          const place = away === 0 ? "middle" : away === -1 ? "before" : away === 1 ? "after" : "";
          const far = away < -1 ? "far before" : away > 1 ? "far after" : "";
          return (
            // biome-ignore lint/a11y/useSemanticElements: a slide is not a group of form fields
            <div
              key={id(item)}
              className={`slide ${place || far}`}
              role="group"
              aria-roledescription="slide"
              aria-label={name(item)}
              inert={away !== 0}
            >
              {children(item)}
            </div>
          );
        })}
      </div>
      {many && (
        <div className="carousel-controls">
          <button type="button" className="button" aria-disabled={at === 0} onClick={() => go(-1)}>
            Previous
          </button>
          <p className="figures" aria-live="polite" aria-atomic="true">
            {at + 1} of {items.length}
            <span className="unseen">, {name(middle)}</span>
          </p>
          <button type="button" className="button" aria-disabled={at === items.length - 1} onClick={() => go(1)}>
            Next
          </button>
        </div>
      )}
    </section>
  );
}
