import { type ReactNode, useEffect, useRef } from "react";
import { move, still } from "./motion";
import "./strip.css";

interface Props {
  /** What scrolls here, for screen readers. */
  label: string;
  children: ReactNode;
}

/** How far the end can be pulled, in px. */
const MOST = 48;

/** These systems spring back at the end of a list by themselves. */
const springs = (): boolean => /Mac|iPhone|iPad|Android/.test(navigator.userAgent);

/** A list that scrolls within its own height. Its end gives a little and springs back, where the system does not. */
export function Band({ label, children }: Props) {
  const box = useRef<HTMLElement>(null);
  const inner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroller = box.current;
    const content = inner.current;
    if (!scroller || !content || springs()) return;
    let raw = 0; // how far past the end the person has gone
    let shift = 0; // how far the content shows it, which grows ever more slowly
    let timer: number | undefined;
    let finger: number | undefined;

    const atEnd = (): boolean =>
      scroller.scrollHeight > scroller.clientHeight + 1 &&
      scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
    const release = (): void => {
      clearTimeout(timer);
      raw = 0;
      if (!shift) return;
      const from = `translateY(${-shift}px)`;
      shift = 0;
      content.style.transform = "";
      void move(content, [{ transform: from }, { transform: "translateY(0px)" }], 200);
    };
    const pull = (by: number): void => {
      if (still() || (by > 0 && !atEnd()) || (by < 0 && !raw)) return;
      raw = Math.max(0, raw + by);
      shift = MOST * (1 - Math.exp(-raw / (MOST * 3)));
      for (const animation of content.getAnimations()) animation.cancel();
      content.style.transform = shift ? `translateY(${-shift}px)` : "";
    };

    const wheel = (event: WheelEvent): void => {
      // With Ctrl it zooms.
      if (event.ctrlKey) return;
      // Some mice count in lines, not px.
      pull(event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * 16 : event.deltaY);
      clearTimeout(timer);
      // A wheel has no "let go": a short rest is taken for it.
      timer = window.setTimeout(release, 120);
    };
    const touch = (event: TouchEvent): void => {
      finger = event.touches.length === 1 ? event.touches[0]?.clientY : undefined;
    };
    const drag = (event: TouchEvent): void => {
      const y = event.touches[0]?.clientY;
      if (finger === undefined || y === undefined) return;
      pull(finger - y);
      finger = y;
    };
    const lift = (): void => {
      finger = undefined;
      release();
    };

    const passive = { passive: true };
    scroller.addEventListener("wheel", wheel, passive);
    scroller.addEventListener("touchstart", touch, passive);
    scroller.addEventListener("touchmove", drag, passive);
    scroller.addEventListener("touchend", lift, passive);
    scroller.addEventListener("touchcancel", lift, passive);
    return () => {
      clearTimeout(timer);
      content.style.transform = "";
      scroller.removeEventListener("wheel", wheel);
      scroller.removeEventListener("touchstart", touch);
      scroller.removeEventListener("touchmove", drag);
      scroller.removeEventListener("touchend", lift);
      scroller.removeEventListener("touchcancel", lift);
    };
  }, []);

  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to reach what scrolls
    <section ref={box} className="band" aria-label={label} tabIndex={0}>
      {/* It stays put and cuts off what is pulled, so that the pull does not change how far one can scroll. */}
      <div className="band-hold">
        <div ref={inner}>{children}</div>
      </div>
    </section>
  );
}
