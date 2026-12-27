import { type KeyboardEvent, useId, useRef, useState } from "react";
import "./feedback.css";
import "./forms.css";

interface Props<V> {
  /** Names the words for a screen reader. */
  label: string;
  value: string;
  /** Which version of the words `value` is, such as a number or a time. onSave gets the one the person began with. */
  version?: V;
  /** Answers whether the words were saved. When not, or when it throws, they stay and the person is told. */
  onSave: (text: string, version: V) => boolean | Promise<boolean>;
  /** Several lines: Enter starts a new one, and Ctrl or Cmd with Enter saves. */
  long?: boolean;
}

const REFUSED = "That was not saved. Your words are still here.";

/** Words that are changed where they stand. Leaving saves them, Escape brings back what was there. */
export function EditableText<V = unknown>({ label, value, version, onSave, long = false }: Props<V>) {
  const id = useId();
  const discard = useRef<HTMLButtonElement>(null);
  /** The words not yet saved. Without them the field follows `value`. */
  const [draft, setDraft] = useState<string>();
  /** What was saved, shown until the caller's `value` moves on from what it was then. */
  const [saved, setSaved] = useState<{ text: string; over: string }>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const running = useRef(false);
  const began = useRef({ text: value, version });

  if (saved && saved.over !== value) setSaved(undefined);
  const there = saved?.over === value ? saved.text : value;
  const shown = draft ?? there;

  const restore = (): void => {
    setDraft(undefined);
    setError("");
  };

  const change = (text: string): void => {
    if (draft === undefined) began.current = { text: there, version };
    setDraft(long ? text : text.replace(/[\r\n]+/g, " "));
  };

  const save = async (): Promise<void> => {
    if (draft === undefined || running.current) return;
    if (draft === began.current.text) {
      restore();
      return;
    }
    running.current = true;
    setSaving(true);
    setError("");
    try {
      if ((await onSave(draft, began.current.version as V)) === true) {
        setSaved({ text: draft, over: value });
        setDraft(undefined);
      } else setError(REFUSED);
    } catch (problem) {
      setError(problem instanceof Error && problem.message ? `${problem.message} Your words are still here.` : REFUSED);
    } finally {
      running.current = false;
      setSaving(false);
    }
  };

  const key = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    // Enter and Escape also end the composing of a character.
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey || (!long && !event.shiftKey))) {
      event.preventDefault();
      void save();
    } else if (event.key === "Enter" && !long) {
      event.preventDefault();
    } else if (event.key === "Escape" && draft !== undefined && !running.current) {
      // Only the words go back: a dialog around them stays open.
      event.preventDefault();
      restore();
    }
  };

  // Spans, so that it can stand inside a heading or a paragraph.
  return (
    <span className="editable">
      {/* The box is as high as a copy of the words behind it, in every browser. */}
      <span className="editable-box" data-words={shown}>
        <textarea
          className="field"
          rows={1}
          aria-label={label}
          aria-busy={saving}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          enterKeyHint={long ? "enter" : "done"}
          readOnly={saving}
          value={shown}
          onChange={(event) => change(event.target.value)}
          onKeyDown={key}
          onBlur={(event) => {
            if (event.relatedTarget === null || event.relatedTarget !== discard.current) void save();
          }}
        />
      </span>
      <span id={`${id}-error`} className="small needs field-error" aria-live="polite">
        {error}
      </span>
      {error && (
        <button
          ref={discard}
          type="button"
          className="button bare"
          // So that pressing it does not first leave the field, which would save once more.
          onMouseDown={(event) => event.preventDefault()}
          onClick={restore}
        >
          Undo my change
        </button>
      )}
    </span>
  );
}
