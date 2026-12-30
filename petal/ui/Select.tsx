import { useId } from "react";
import "./waiting.css";

interface Shared {
  label: string;
  /** The name is for screen readers only: just where the same words are visible beside the box. */
  labelUnseen?: boolean;
  /** No border until it is pointed at or focused. */
  quiet?: boolean;
  disabled?: boolean;
}

/** The values are fixed: each with the words shown for it. */
interface Words<K extends string> extends Shared {
  words: Record<K, string>;
  items?: never;
  empty?: never;
  value: K;
  onChoose: (value: K) => void;
}

/** The same, where nothing can be chosen too: `empty` says it, and its value is "". */
interface WordsOrNone<K extends string> extends Shared {
  words: Record<K, string>;
  items?: never;
  empty: string;
  value: K | "";
  onChoose: (value: K | "") => void;
}

/** The values are data: things with an id and a name. With `empty`, "" is none of them. */
interface Items extends Shared {
  words?: never;
  items: readonly { id: string; name: string }[];
  empty?: string;
  value: string;
  onChoose: (value: string) => void;
}

/** One of a set of values, in the browser's own list. */
export function Select<K extends string>(props: Words<K>): React.JSX.Element;
export function Select<K extends string>(props: WordsOrNone<K>): React.JSX.Element;
export function Select(props: Items): React.JSX.Element;
export function Select({
  label,
  labelUnseen,
  quiet,
  disabled,
  words,
  items,
  empty,
  value,
  onChoose,
}: Words<string> | WordsOrNone<string> | Items) {
  const id = useId();
  const options = items ?? Object.entries(words).map(([key, name]) => ({ id: key, name }));
  return (
    <div className="labeled">
      <label className={labelUnseen ? "unseen" : "small soft"} htmlFor={id}>
        {label}
      </label>
      <span className="select-box">
        <select
          id={id}
          className={quiet ? "select quiet" : "select"}
          value={value}
          disabled={disabled}
          onChange={(e) => onChoose(e.target.value)}
        >
          {empty !== undefined && <option value="">{empty}</option>}
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </span>
    </div>
  );
}
