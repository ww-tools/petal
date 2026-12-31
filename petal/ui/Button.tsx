import type { FocusEventHandler, KeyboardEventHandler, ReactNode, Ref } from "react";
import { Busy } from "./busyWords";
import { useRun } from "./useRun";
import "./feedback.css";

type Props = {
  kind?: "main" | "second" | "bare";
  label?: string;
  disabled?: boolean;
  children: ReactNode;
  /** The <button> itself, such as to give the focus back to it. */
  ref?: Ref<HTMLButtonElement>;
  /** For a button that unfolds something: whether that is open. */
  expanded?: boolean;
  /** The id of what it unfolds. */
  controls?: string;
  title?: string;
  /** A class of the product's own, such as to place it. Petal's classes stay. */
  className?: string;
  onKeyDown?: KeyboardEventHandler<HTMLButtonElement>;
  onBlur?: FocusEventHandler<HTMLButtonElement>;
  onFocus?: FocusEventHandler<HTMLButtonElement>;
  /** -1 keeps it from Tab, such as for all but one of a grid that the arrow keys move in. */
  tabIndex?: number;
  /** Shown above the words, such as a signature. Decoration: the words alone name the button. */
  picture?: ReactNode;
} & (
  | {
      /**
       * While a returned promise runs, the button cannot be pressed again, and after one second tells how long it has
       * taken, without changing size. A failure is shown to the person.
       */
      onPress: () => unknown;
      submit?: never;
      busy?: never;
    }
  | {
      /** Sends the form it is in: the form's own onSubmit does the work. */
      submit: true;
      /** While the form is sending, which the button cannot see: it looks and acts as while onPress runs. */
      busy?: boolean;
      onPress?: never;
      pressed?: never;
    }
) &
  (
    | {
        /** For a button that stays pressed, such as a like. See useSaved. */
        pressed?: boolean;
        current?: never;
      }
    | {
        pressed?: never;
        /** The one of a set that is shown now, such as a page: true, or what kind of thing it is (aria-current). */
        current?: boolean | "page" | "step" | "location" | "date" | "time";
      }
  );

export function Button({
  kind = "second",
  submit,
  onPress,
  label,
  disabled,
  pressed,
  current,
  expanded,
  controls,
  ref,
  title,
  className,
  onKeyDown,
  onBlur,
  onFocus,
  tabIndex,
  picture,
  children,
  ...props
}: Props) {
  const [running, run] = useRun();
  const busy = submit ? props.busy === true : running;
  const pictured = Boolean(picture);
  return (
    <button
      ref={ref}
      type={submit ? "submit" : "button"}
      className={["button", kind, pictured && "pictured", className].filter(Boolean).join(" ")}
      title={title}
      aria-label={label}
      aria-busy={busy}
      // Not `disabled`, which would drop the focus out of the page.
      aria-disabled={busy || undefined}
      aria-pressed={pressed}
      aria-current={current || undefined}
      aria-expanded={expanded}
      aria-controls={controls}
      disabled={disabled}
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      onFocus={onFocus}
      tabIndex={tabIndex}
      onClick={(event) => {
        if (!submit) void run(onPress);
        // Enter in a field arrives here too, as a click on the form's first submit button.
        else if (busy) event.preventDefault();
      }}
    >
      <Busy busy={busy}>
        {pictured ? (
          <>
            <span className="button-picture" aria-hidden="true">
              {picture}
            </span>
            <span className="button-words">{children}</span>
          </>
        ) : (
          children
        )}
      </Busy>
    </button>
  );
}
