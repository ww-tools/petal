import {
  type CSSProperties,
  type FocusEventHandler,
  type HTMLAttributes,
  type KeyboardEventHandler,
  type ReactEventHandler,
  type Ref,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { move } from "./motion";
import "./feedback.css";

interface Props {
  label: string;
  /** The name is for screen readers only: just where the same words are visible beside the box. */
  labelUnseen?: boolean;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "number" | "date" | "email" | "password" | "search";
  /** Several lines. */
  long?: boolean;
  /** How many characters can be typed. A longer `value` is shown whole. A number or date box ignores it. */
  maxLength?: number;
  disabled?: boolean;
  /** What is wrong and how to put it right. It shakes once when it appears and on each new try while still wrong. */
  error?: string;
  /** Only where there is no <form> to submit: count up on each try. */
  attempt?: number;
  /** The box itself, such as for Dialog's `first`, or to read and set the cursor. */
  ref?: Ref<HTMLInputElement | HTMLTextAreaElement>;
  /** An example, such as "Such as Anna Berg". It never replaces the label. */
  placeholder?: string;
  /** Which keyboard a touch screen shows. */
  inputMode?: HTMLAttributes<HTMLElement>["inputMode"];
  dir?: "ltr" | "rtl" | "auto";
  /** Has no effect inside a Dialog: give it `first`. */
  autoFocus?: boolean;
  onKeyDown?: KeyboardEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onBlur?: FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  onSelect?: ReactEventHandler<HTMLInputElement | HTMLTextAreaElement>;
  /** For text that belongs to a person's document, not for the look of the product. */
  font?: Pick<CSSProperties, "fontFamily" | "fontSize" | "fontWeight" | "fontStyle" | "lineHeight">;
}

export const shake = ["0", "-4px", "4px", "0"].map((x) => ({ translate: x }));

/** A box to type in, with its name over it. */
export function Field({
  label,
  labelUnseen,
  value,
  onChange,
  type = "text",
  long = false,
  maxLength,
  disabled,
  error,
  attempt,
  ref,
  placeholder,
  inputMode,
  dir,
  autoFocus,
  onKeyDown,
  onBlur,
  onSelect,
  font,
}: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  /** How many wrong tries were told. A new number shakes the box and reads the reason out again. */
  const [told, setTold] = useState(0);
  const [submits, setSubmits] = useState(0);
  const typing = useRef(false);
  const submitting = useRef(false);
  const before = useRef({ error, attempt, submits });
  useImperativeHandle(ref, () => input.current as HTMLInputElement | HTMLTextAreaElement, []);

  useEffect(() => {
    const form = input.current?.form;
    let wait: ReturnType<typeof setTimeout>;
    // A moment later, so that the form has set or cleared the reason for this try.
    const submitted = (): void => {
      typing.current = false;
      submitting.current = true;
      clearTimeout(wait);
      wait = setTimeout(() => {
        submitting.current = false;
        setSubmits((n) => n + 1);
      });
    };
    form?.addEventListener("submit", submitted);
    return () => {
      clearTimeout(wait);
      form?.removeEventListener("submit", submitted);
    };
  }, []);

  useEffect(() => {
    const last = before.current;
    before.current = { error, attempt, submits };
    const again = attempt !== last.attempt || submits !== last.submits;
    if (attempt !== last.attempt) typing.current = false;
    // A reason that comes and goes while typing is not a new try.
    // A reason set while submitting is told once, by the submit.
    const appeared = error !== last.error && !typing.current && !submitting.current;
    if (error && (again || appeared)) setTold((n) => n + 1);
  }, [error, attempt, submits]);

  useEffect(() => {
    if (told && input.current) void move(input.current, shake, 200);
  }, [told]);

  const shared = {
    id,
    ref: input,
    value,
    maxLength,
    disabled,
    className: "field",
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? `${id}-error` : undefined,
    placeholder,
    inputMode,
    dir,
    autoFocus,
    onKeyDown,
    onBlur,
    onSelect,
    // Named one by one, so that nothing else gets through.
    style: font && {
      fontFamily: font.fontFamily,
      fontSize: font.fontSize,
      fontWeight: font.fontWeight,
      fontStyle: font.fontStyle,
      lineHeight: font.lineHeight,
    },
    onChange: (e: { target: { value: string } }) => {
      typing.current = true;
      onChange(e.target.value);
    },
  };
  return (
    <div className="labeled">
      <label className={labelUnseen ? "unseen" : "small soft"} htmlFor={id}>
        {label}
      </label>
      {long ? <textarea {...shared} /> : <input {...shared} type={type} />}
      {/* Always there, so that a screen reader hears what appears in it. */}
      <p id={`${id}-error`} className="small needs field-error" aria-live="polite">
        {error && <span key={told}>{error}</span>}
      </p>
    </div>
  );
}
