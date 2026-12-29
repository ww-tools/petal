import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { type DateBox, decideDate, wrongDate } from "./dateRule";
import { shake } from "./Field";
import { move } from "./motion";
import { useSaved } from "./useSaved";
import "./feedback.css";

interface Props {
  label: string;
  /** YYYY-MM-DD, or "" for none. */
  value: string;
  /** Gets a whole date, or "" when the box was emptied. When it throws or rejects, the old day comes back. */
  onSave: (value: string) => unknown;
  disabled?: boolean;
  /** What is wrong and how to put it right. */
  error?: string;
  /** The first and last day that can be saved, YYYY-MM-DD. */
  min?: string;
  max?: string;
}

/** Keys that change what a date box holds. Others move in it or open the calendar. */
const edits = (event: KeyboardEvent): boolean => {
  if (event.altKey || event.ctrlKey || event.metaKey) return false;
  if (["Backspace", "Delete", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(event.key))
    return true;
  return event.key.length === 1 && event.key !== " ";
};

/** In words, in the browser's language. */
const inWords = (day: string): string =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));

/** A date that is saved as it changes, and only when it is whole. Give it a `key` per record. */
export function DateField({ label, value, onSave, disabled, error, min, max }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  /** Counts failed saves, so that the box is written again even when the day shown is the same as before. */
  const [, setFailed] = useState(0);
  const [saved, save] = useSaved(value, async (next: string) => {
    try {
      await onSave(next);
    } catch (problem) {
      setFailed((n) => n + 1);
      throw problem;
    }
  });
  const [first] = useState(saved);
  /** The day that was there when the person began to change the box. Without it the box follows `value`. */
  const began = useRef<string>(undefined);
  const typed = useRef(false);
  /** Says that the old day was kept. It holds for the day it was said of. */
  const [kept, setKept] = useState<{ words: string; day: string }>();
  if (kept && kept.day !== saved) setKept(undefined);

  const write = (day: string): void => {
    const box = input.current;
    if (!box || (box.value === day && !box.validity.badInput)) return;
    // Writing "" over "" leaves a half typed date in the box: put a day there first.
    if (day === "" && box.value === "") box.value = "2000-01-01";
    box.value = day;
  };

  useEffect(() => {
    if (began.current === undefined) write(saved);
  });

  useEffect(() => {
    if (error && input.current) void move(input.current, shake, 200);
  }, [error]);

  const settle = (): void => {
    began.current = undefined;
    typed.current = false;
  };

  const restore = (): void => {
    settle();
    write(saved);
  };

  const begin = (): void => {
    began.current ??= saved;
    setKept(undefined);
  };

  const judge = (event: DateBox["event"]): void => {
    const box = input.current;
    if (!box) return;
    const now: DateBox = {
      old: saved,
      box: box.value,
      badInput: box.validity.badInput,
      how: typed.current ? "typed" : "picked",
      event,
      min,
      max,
    };
    // Typed back to what it was: nothing of the person's to save, also when `value` has moved on since.
    const untouched = !now.badInput && now.box === began.current;
    if (!untouched && decideDate(now) === "save") {
      settle();
      save(now.box);
      return;
    }
    const wrong = wrongDate(now);
    // Still being used: only a picked day that cannot be saved goes back at once.
    if (event === "change" && (now.how === "typed" || wrong === undefined || wrong === "half")) return;
    restore();
    if (event === "escape" || untouched || !wrong) return;
    const why =
      wrong === "early" && min
        ? `Before ${inWords(min)}.`
        : wrong === "late" && max
          ? `After ${inWords(max)}.`
          : "Not a whole date.";
    setKept({ words: `${why} ${saved ? `Kept ${inWords(saved)}.` : "Still no date."}`, day: saved });
  };

  const key = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (began.current !== undefined) judge("enter");
    } else if (event.key === "Escape") {
      if (began.current === undefined) return;
      // Only the day goes back: a dialog around it stays open.
      event.preventDefault();
      setKept(undefined);
      judge("escape");
    } else if (edits(event)) {
      typed.current = true;
      begin();
    }
  };

  return (
    <div className="labeled">
      <label className="small soft" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        ref={input}
        type="date"
        className="field"
        defaultValue={first}
        min={min}
        max={max}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error || kept ? `${id}-line` : undefined}
        onKeyDown={key}
        onChange={() => {
          begin();
          judge("change");
        }}
        onBlur={(event) => {
          if (began.current === undefined) return;
          // Another window was turned to and the box keeps the focus: what is half done there stays.
          const away = document.activeElement === event.target;
          if (away && (event.target.value === "" || wrongDate({ box: event.target.value, badInput: false }))) return;
          judge("leave");
        }}
      />
      {/* Always there, so that a screen reader hears what appears in it. */}
      <p id={`${id}-line`} className="small needs field-error" aria-live="polite">
        {error && <span>{error} </span>}
        {kept && <span>{kept.words}</span>}
      </p>
    </div>
  );
}
