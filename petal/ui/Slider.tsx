import { type KeyboardEvent, type PointerEvent, useEffect, useId, useLayoutEffect, useRef } from "react";
import "./forms.css";

interface Props {
  label: string;
  /** The name is for screen readers only: just where the same words are visible beside the slider. */
  labelUnseen?: boolean;
  value: number;
  /** Called while the slider is moved. */
  onChange: (value: number) => void;
  /**
   * Called once when a change is over, with the last value given to `onChange`: a drag or press when it is let go, a
   * run of key presses a second after the last key, or sooner once the slider is left or another key goes down.
   */
  onChangeEnd?: (value: number) => void;
  max: number;
  min?: number;
  step?: number;
  /** The value in words, such as "Move 12 of 40". Without it, the number. */
  words?: (value: number) => string;
  disabled?: boolean;
}

/** The longest words any value has: their room is kept, so that the slider stays put as the words change. */
function longest(words: (value: number) => string, min: number, max: number, step: number): string[] {
  const count = Math.max(0, Math.floor((max - min) / step + 1e-9)) || 0;
  // Of a very long range only so many, spread over it, and the last.
  const every = Math.max(1, Math.ceil(count / 500));
  const at = Array.from({ length: Math.floor(count / every) + 1 }, (_, i) => i * every).concat(count);
  // Without this a step of 0.1 would give words for 0.30000000000000004.
  const all = at.map((i) => words(Number((min + i * step).toFixed(10))));
  // A few, as the one with the most letters need not be the widest.
  return [...new Set(all)].sort((a, b) => b.length - a.length).slice(0, 8);
}

const MOVING_KEYS = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"]);

/** Tells when the changes of one drag, or of one run of key presses, are over. */
function useChangeEnd(onChangeEnd: Props["onChangeEnd"]) {
  const latest = useRef(onChangeEnd);
  useLayoutEffect(() => {
    latest.current = onChangeEnd;
  });
  const now = useRef({
    value: 0,
    /** A value was given that no call has told of. */
    owed: false,
    /** The pointer that is down on the slider. */
    pointer: undefined as number | undefined,
    /** The moving keys that are down. */
    keys: new Set<string>(),
    timer: undefined as ReturnType<typeof setTimeout> | undefined,
    unlisten: undefined as (() => void) | undefined,
  });

  const end = () => {
    const at = now.current;
    clearTimeout(at.timer);
    at.keys.clear();
    if (!at.owed) return;
    at.owed = false;
    latest.current?.(at.value);
  };
  const release = () => {
    now.current.unlisten?.();
    now.current.unlisten = undefined;
    now.current.pointer = undefined;
  };
  const letGo = (pointer: number) => {
    if (now.current.pointer !== pointer) return;
    release();
    end();
  };

  // Off the page nothing more is told.
  useEffect(() => {
    const at = now.current;
    return () => {
      clearTimeout(at.timer);
      at.unlisten?.();
      at.pointer = undefined;
      at.owed = false;
      at.keys.clear();
    };
  }, []);

  return {
    change(value: number, give: (value: number) => void) {
      const at = now.current;
      // Neither pointer nor key: something else moves it, such as a screen reader's gesture.
      const alone = at.pointer === undefined && at.keys.size === 0;
      if (alone) end();
      give(value);
      at.value = value;
      at.owed = true;
      // A moment later, when the product has drawn the value and given its newest function.
      if (alone) at.timer = setTimeout(end);
    },
    handlers: {
      onPointerDown(e: PointerEvent) {
        // A second finger on this slider is no new press. isPrimary alone is about the whole screen: the only finger here
        // is not primary while another rests elsewhere.
        if (!e.isPrimary && now.current.pointer !== undefined) return;
        release();
        end();
        if (e.button !== 0) return;
        now.current.pointer = e.pointerId;
        // On the window, as the pointer may be let go anywhere.
        const up = (event: globalThis.PointerEvent) => letGo(event.pointerId);
        window.addEventListener("pointerup", up, true);
        window.addEventListener("pointercancel", up, true);
        now.current.unlisten = () => {
          window.removeEventListener("pointerup", up, true);
          window.removeEventListener("pointercancel", up, true);
        };
      },
      onLostPointerCapture: (e: PointerEvent) => letGo(e.pointerId),
      onKeyDown(e: KeyboardEvent) {
        const at = now.current;
        // What is done during a drag belongs to the drag.
        if (at.pointer !== undefined) return;
        // With Cmd the browser does not move it.
        if (!MOVING_KEYS.has(e.key) || e.metaKey) return end();
        clearTimeout(at.timer);
        at.keys.add(e.code || e.key);
      },
      onKeyUp(e: KeyboardEvent) {
        const at = now.current;
        if (at.keys.delete(e.code || e.key) && at.keys.size === 0) at.timer = setTimeout(end, 1000);
      },
      onBlur() {
        if (now.current.pointer === undefined) end();
      },
    },
  };
}

/** A place in a range, moved to by the browser's own slider. */
export function Slider({
  label,
  labelUnseen,
  value,
  onChange,
  onChangeEnd,
  max,
  min = 0,
  step = 1,
  words = String,
  disabled,
}: Props) {
  const id = useId();
  const changes = useChangeEnd(onChangeEnd);
  // As the input itself does with a value outside its range.
  const within = Math.max(min, Math.min(value, max));
  const shown = words(within);
  return (
    <div className="labeled slider">
      <div className="slider-head">
        <label className={labelUnseen ? "unseen" : "small soft"} htmlFor={id}>
          {label}
        </label>
        <span className="slider-words figures" aria-hidden="true">
          <span>{shown}</span>
          {/* Drawn by CSS and unseen, so they are no second text to find or to read out. */}
          {longest(words, min, max, step).map((room) => (
            <span key={room} className="slider-room" data-words={room} />
          ))}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={within}
        disabled={disabled}
        aria-valuetext={shown}
        onChange={(e) => changes.change(e.target.valueAsNumber, onChange)}
        {...changes.handlers}
      />
    </div>
  );
}
