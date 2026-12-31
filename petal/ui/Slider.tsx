import { useId } from "react";
import "./forms.css";

interface Props {
  label: string;
  /** The name is for screen readers only: just where the same words are visible beside the slider. */
  labelUnseen?: boolean;
  value: number;
  /** Called while the slider is moved. */
  onChange: (value: number) => void;
  max: number;
  min?: number;
  step?: number;
  /** The value in words, such as "Move 12 of 40". Without it, the number. */
  words?: (value: number) => string;
  disabled?: boolean;
}

/** The longest words any value has: their room is kept, so that the slider stays put as the words change. */
function longest(words: (value: number) => string, min: number, max: number, step: number): string[] {
  const count = Math.max(0, Math.floor((max - min) / step + 1e-9)) || 0;
  // Of a very long range only so many, spread over it, and the last.
  const every = Math.max(1, Math.ceil(count / 500));
  const at = Array.from({ length: Math.floor(count / every) + 1 }, (_, i) => i * every).concat(count);
  // Without this a step of 0.1 would give words for 0.30000000000000004.
  const all = at.map((i) => words(Number((min + i * step).toFixed(10))));
  // A few, as the one with the most letters need not be the widest.
  return [...new Set(all)].sort((a, b) => b.length - a.length).slice(0, 8);
}

/** A place in a range, moved to by the browser's own slider. */
export function Slider({
  label,
  labelUnseen,
  value,
  onChange,
  max,
  min = 0,
  step = 1,
  words = String,
  disabled,
}: Props) {
  const id = useId();
  // As the input itself does with a value outside its range.
  const within = Math.max(min, Math.min(value, max));
  const shown = words(within);
  return (
    <div className="labeled slider">
      <div className="slider-head">
        <label className={labelUnseen ? "unseen" : "small soft"} htmlFor={id}>
          {label}
        </label>
        <span className="slider-words figures" aria-hidden="true">
          <span>{shown}</span>
          {/* Drawn by CSS and unseen, so they are no second text to find or to read out. */}
          {longest(words, min, max, step).map((room) => (
            <span key={room} className="slider-room" data-words={room} />
          ))}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={within}
        disabled={disabled}
        aria-valuetext={shown}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </div>
  );
}
