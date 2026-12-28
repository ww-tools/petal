import type { ReactNode } from "react";
import { Busy } from "./busyWords";
import { useRun } from "./useRun";
import "./feedback.css";

type Props = {
  kind?: "main" | "second" | "bare";
  label?: string;
  disabled?: boolean;
  children: ReactNode;
} & (
  | {
      /**
       * While a returned promise runs, the button cannot be pressed again, and after one second tells how long it has
       * taken, without changing size. A failure is shown to the person.
       */
      onPress: () => unknown;
      /** For a button that stays pressed, such as a like. See useSaved. */
      pressed?: boolean;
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
);

export function Button({ kind = "second", submit, onPress, label, disabled, pressed, children, ...props }: Props) {
  const [running, run] = useRun();
  const busy = submit ? props.busy === true : running;
  return (
    <button
      type={submit ? "submit" : "button"}
      className={`button ${kind}`}
      aria-label={label}
      aria-busy={busy}
      // Not `disabled`, which would drop the focus out of the page.
      aria-disabled={busy || undefined}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={(event) => {
        if (!submit) void run(onPress);
        // Enter in a field arrives here too, as a click on the form's first submit button.
        else if (busy) event.preventDefault();
      }}
    >
      <Busy busy={busy}>{children}</Busy>
    </button>
  );
}
