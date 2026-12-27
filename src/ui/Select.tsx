import { useId } from "react";

interface Props<K extends string> {
  label: string;
  /** Each value with the words shown for it. */
  words: Record<K, string>;
  value: K;
  onChoose: (value: K) => void;
}

/** One of a fixed set of values, in the browser's own list. */
export function Select<K extends string>({ label, words, value, onChoose }: Props<K>) {
  const id = useId();
  return (
    <div className="labeled">
      <label className="small soft" htmlFor={id}>
        {label}
      </label>
      <span className="select-box">
        <select id={id} className="select" value={value} onChange={(e) => onChoose(e.target.value as K)}>
          {Object.entries<string>(words).map(([key, shown]) => (
            <option key={key} value={key}>
              {shown}
            </option>
          ))}
        </select>
      </span>
    </div>
  );
}
