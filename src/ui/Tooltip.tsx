import { type MouseEvent, type PointerEvent, type ReactElement, useCallback, useEffect, useId, useRef } from "react";
import { place } from "./place";
import "./overlays.css";

/** Milliseconds: before the first one, the pause after which to wait again, a long press, and staying after it. */
const WAIT = 600;
const PAUSE = 400;
const HOLD = 500;
const LINGER = 1500;

// Shared by all tooltips: only one shows, and the next one soon after it needs no wait.
let showing: (() => void) | null = null;
let hiddenAt = Number.NEGATIVE_INFINITY;
const warm = (): boolean => showing !== null || performance.now() - hiddenAt < PAUSE;

/** A few words about a control: on pointing, keyboard focus or a long press. The child is that control. */
export function Tooltip({ text, children }: { text: string; children: ReactElement }) {
  const id = useId();
  const around = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const timer = useRef<number>(undefined);
  const listening = useRef<AbortController>(undefined);
  const touch = useRef<{ x: number; y: number }>(undefined);
  const held = useRef(false);

  const hide = useCallback((): void => {
    clearTimeout(timer.current);
    if (!listening.current) return;
    listening.current.abort();
    listening.current = undefined;
    if (tip.current?.matches(":popover-open")) tip.current.hidePopover();
    showing = null;
    hiddenAt = performance.now();
  }, []);

  const show = (): void => {
    clearTimeout(timer.current);
    const control = around.current?.firstElementChild;
    const words = tip.current;
    if (!control || !words || listening.current) return;
    words.toggleAttribute("data-now", warm());
    showing?.();
    words.showPopover();
    place(control, words);
    showing = hide;
    listening.current = new AbortController();
    const { signal } = listening.current;
    const onEscape = (e: KeyboardEvent): void => {
      if (e.key !== "Escape") return;
      // Only the words go away, not a dialog around them.
      e.preventDefault();
      hide();
    };
    const outside = (e: Event): void => {
      if (!around.current?.contains(e.target as Node)) hide();
    };
    document.addEventListener("keydown", onEscape, { capture: true, signal });
    document.addEventListener("pointerdown", outside, { capture: true, signal });
    document.addEventListener("scroll", () => place(control, words), { capture: true, signal });
  };

  const later = (what: () => void, ms: number): void => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(what, ms);
  };

  // The description is set here, so that any child has it, also one that does not pass properties on.
  useEffect(() => around.current?.firstElementChild?.setAttribute("aria-describedby", id));
  useEffect(() => hide, [hide]);

  const enter = (e: PointerEvent): void => {
    if (e.pointerType === "touch") return;
    clearTimeout(timer.current);
    if (warm()) show();
    else later(show, WAIT);
  };
  // A moment's grace, so that the pointer can travel onto the words.
  const leave = (e: PointerEvent): void => {
    if (e.pointerType !== "touch") later(hide, 100);
  };
  const longPress = (): void => {
    held.current = true;
    show();
  };
  const down = (e: PointerEvent): void => {
    held.current = false;
    hide();
    if (e.pointerType === "mouse") return;
    touch.current = { x: e.clientX, y: e.clientY };
    later(longPress, HOLD);
  };
  const drag = (e: PointerEvent): void => {
    const from = touch.current;
    if (from && !held.current && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10) clearTimeout(timer.current);
  };
  const up = (e: PointerEvent): void => {
    if (e.pointerType === "mouse") return;
    touch.current = undefined;
    if (held.current) later(hide, LINGER);
    else clearTimeout(timer.current);
  };
  // A long press only shows the words. It does not also use the control.
  const click = (e: MouseEvent): void => {
    if (!held.current || e.detail === 0) return;
    held.current = false;
    e.preventDefault();
    e.stopPropagation();
  };
  const menu = (e: MouseEvent): void => {
    if (!touch.current) return;
    e.preventDefault();
    longPress();
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it only listens to the control inside it
    <span
      ref={around}
      className="tipped"
      onPointerEnter={enter}
      onPointerLeave={leave}
      onPointerDown={down}
      onPointerMove={drag}
      onPointerUp={up}
      onPointerCancel={up}
      onClickCapture={click}
      onContextMenu={menu}
      onKeyDown={() => {
        held.current = false;
      }}
      onFocus={(e) => e.target.matches(":focus-visible") && show()}
      onBlur={hide}
    >
      {children}
      <span ref={tip} id={id} role="tooltip" popover="manual" className="tooltip">
        {text}
      </span>
    </span>
  );
}
