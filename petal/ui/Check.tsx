import { useState } from "react";
import "./feedback.css";

/** A tick box with its name. The mark draws itself when the person ticks it, not when it was ticked already. */
export function Check({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  const [ticked, setTicked] = useState(false);
  return (
    <label className="check-row">
      <span className="check-box">
        <input
          type="checkbox"
          className="check"
          checked={checked}
          disabled={disabled}
          onChange={(e) => {
            setTicked(e.target.checked);
            onChange(e.target.checked);
          }}
        />
        {checked && (
          <svg className={ticked ? "tick drawn" : "tick"} viewBox="0 0 20 20" aria-hidden="true">
            <path d="M4.5 10.5l3.7 3.7 7.3-8" pathLength="1" />
          </svg>
        )}
      </span>
      {label}
    </label>
  );
}
