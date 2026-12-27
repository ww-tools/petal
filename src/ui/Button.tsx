import type { ReactNode } from "react";
import { useRun } from "./useRun";
import "./feedback.css";

interface Props {
  kind?: "main" | "second" | "bare";
  /** While a returned promise runs, the button does nothing. A failure is shown to the person. */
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
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => void run(onPress)}
    >
      {children}
    </button>
  );
}
