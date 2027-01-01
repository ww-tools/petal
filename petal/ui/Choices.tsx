import { useState } from "react";
import { Busy } from "./busyWords";
import { useRun } from "./useRun";
import "./forms.css";

interface Choice {
  label: string;
  /** What happens when it is chosen, in one line. */
  effect: string;
}

interface Props {
  /** Names the set for a screen reader, usually the question. */
  label: string;
  choices: readonly Choice[];
  /** The position of the recommended one, counted from 0. */
  recommended?: number;
  /** The position of the one that was chosen. */
  chosen?: number;
  /** Each effect stays under its label, also in a wide box. */
  stacked?: boolean;
  /** None can be pressed. So it is, too, while a promise returned by onChoose runs. */
  busy?: boolean;
  onChoose: (position: number) => unknown;
}

/** Answers to press, each with what it does. */
export function Choices({ label, choices, recommended, chosen, stacked = false, busy = false, onChoose }: Props) {
  const [running, run] = useRun();
  const [pressed, setPressed] = useState<number>();
  const off = busy || running;
  const press = (position: number): void => {
    if (off) return;
    setPressed(position);
    void run(() => onChoose(position));
  };
  return (
    <fieldset className={stacked ? "choices choices-stacked" : "choices"} aria-label={label} aria-busy={off}>
      {choices.map((choice, position) => (
        <button
          // biome-ignore lint/suspicious/noArrayIndexKey: two answers may have the same words, and they do not move
          key={position}
          type="button"
          className="choice"
          aria-pressed={position === chosen}
          // Not `disabled`, which would drop the focus out of the page.
          aria-disabled={off || undefined}
          onClick={() => press(position)}
        >
          <Busy busy={running && pressed === position}>
            <span className="choice-words">
              <strong>{choice.label}</strong>
              <span className="small choice-effect">{choice.effect}</span>
              {position === recommended && <span className="small choice-mark choice-recommended">Recommended</span>}
              {/* A screen reader already hears that it is pressed. */}
              {position === chosen && (
                <span className="small choice-mark" aria-hidden="true">
                  Chosen
                </span>
              )}
            </span>
          </Busy>
        </button>
      ))}
    </fieldset>
  );
}
