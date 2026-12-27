import type { ReactNode } from "react";
import { Busy } from "./busyWords";
import { useRun } from "./useRun";
import "./feedback.css";

interface Props {
  kind?: "main" | "second" | "bare";
  /**
   * While a returned promise runs, the button cannot be pressed again, and after one second tells how long it has
   * taken, without changing size. A failure is shown to the person.
   */
  onPress: () => unknown;
  label?: string;
  disabled?: boolean;
  /** For a button that stays pressed, such as a like. See useSaved. */
  pressed?: boolean;
  children: ReactNode;
}

export function Button({ kind = "second", onPress, label, disabled, pressed, children }: Props) {
  const [busy, run] = useRun();
  return (
    <button
      type="button"
      className={`button ${kind}`}
      aria-label={label}
      aria-busy={busy}
      // Not `disabled`, which would drop the focus out of the page.
      aria-disabled={busy || undefined}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => void run(onPress)}
    >
      <Busy busy={busy}>{children}</Busy>
    </button>
  );
}
