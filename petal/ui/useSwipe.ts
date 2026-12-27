import { type KeyboardEvent, type MouseEvent, type PointerEvent, useEffect, useRef, useState } from "react";

interface Slide {
  id: string;
  px: number;
  /** A finger is on it. */
  held: boolean;
}

/** Swiping a row aside with a finger to reach what lies beside it. At most one row is open. */
export function useSwipe() {
  const [slide, setSlide] = useState<Slide>();
  const start = useRef<{ x: number; y: number; from: number; width: number; on: boolean }>(undefined);
  const swiped = useRef(false);
  const open = slide && !slide.held ? slide.id : undefined;

  useEffect(() => {
    if (open === undefined) return;
    const outside = (event: Event): void => {
      const row = (event.target as Element).closest("li[data-id]");
      if (row?.getAttribute("data-id") !== open) setSlide(undefined);
    };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [open]);

  const release = (id: string, cancelled: boolean): void => {
    const from = start.current;
    start.current = undefined;
    if (!from?.on) return;
    setSlide((last) => {
      const px = cancelled ? from.from : (last?.px ?? 0) > from.width / 2 ? from.width : 0;
      return px ? { id, px, held: false } : undefined;
    });
  };

  /** Everything one row needs. */
  const row = (id: string) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>): void => {
      swiped.current = false;
      if (event.pointerType === "mouse" || !event.isPrimary) return;
      if ((event.target as Element).closest(".grip, .menu, input, textarea, select")) return;
      const width = event.currentTarget.querySelector<HTMLElement>(".row-actions")?.offsetWidth ?? 0;
      const from = open === id ? width : 0;
      start.current = { x: event.clientX, y: event.clientY, from, width, on: false };
    },
    onPointerMove: (event: PointerEvent<HTMLElement>): void => {
      const from = start.current;
      if (!from) return;
      const dx = event.clientX - from.x;
      const dy = event.clientY - from.y;
      if (!from.on) {
        if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) start.current = undefined;
        if (Math.abs(dx) <= 8 || Math.abs(dx) <= Math.abs(dy)) return;
        from.on = true;
        swiped.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      setSlide({ id, px: Math.max(0, Math.min(from.width, from.from - dx)), held: true });
    },
    onPointerUp: () => release(id, false),
    onPointerCancel: () => release(id, true),
    // The end of a swipe is not a press, and a press on an open row only closes it.
    onClickCapture: (event: MouseEvent): void => {
      const action = (event.target as Element).closest(".row-actions");
      if (!swiped.current && (open !== id || action)) return;
      event.preventDefault();
      event.stopPropagation();
      if (!swiped.current) setSlide(undefined);
      swiped.current = false;
    },
    onKeyDown: (event: KeyboardEvent): void => {
      if (event.key === "Escape" && open === id) setSlide(undefined);
    },
  });

  return { slide, open, row, close: () => setSlide(undefined) };
}
