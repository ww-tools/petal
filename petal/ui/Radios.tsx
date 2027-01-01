import { type ReactNode, useId } from "react";
import "./forms.css";

interface Props<K extends string> {
  label: string;
  /** The name is for screen readers only: just where the same words are visible beside the choices. */
  labelUnseen?: boolean;
  /** Each value with the words for it. */
  words: Record<K, string>;
  value: K;
  onChoose: (value: K) => void;
  /** Draws a choice in place of its words, which still name it for a screen reader. */
  draw?: (value: K) => ReactNode;
  /** `true` switches off the whole group, a list just those choices. */
  disabled?: boolean | readonly K[];
  /** One row that never wraps, without circles: for two or three short choices in a narrow column. */
  compact?: boolean;
}

/** One of a few values, all of them in sight. */
export function Radios<K extends string>({
  label,
  labelUnseen,
  words,
  value,
  onChoose,
  draw,
  disabled,
  compact,
}: Props<K>) {
  const name = useId();
  const off = typeof disabled === "object" ? disabled : [];
  return (
    <fieldset className={compact ? "radios radios-compact" : "radios"} disabled={disabled === true}>
      <legend className={labelUnseen ? "unseen" : "small soft"}>{label}</legend>
      <div className="across">
        {(Object.entries(words) as [K, string][]).map(([key, shown]) => (
          <label key={key} className="radio">
            <input
              type="radio"
              name={name}
              value={key}
              aria-label={draw ? shown : undefined}
              checked={key === value}
              disabled={off.includes(key)}
              onChange={() => onChoose(key)}
            />
            <span>{draw ? draw(key) : shown}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
