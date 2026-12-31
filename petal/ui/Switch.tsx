import "./forms.css";

interface Props {
  label: string;
  /** The name is for screen readers only: just where the same words are visible beside the switch. */
  labelUnseen?: boolean;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}

/** A setting that is on or off and takes effect at once: the browser's own checkbox, told to be a switch. */
export function Switch({ label, labelUnseen, checked, onChange, disabled }: Props) {
  return (
    <label className="switch-row">
      <span className="switch-box">
        <input
          type="checkbox"
          // biome-ignore lint/a11y/useAriaPropsForRole: a checkbox says itself whether it is checked
          role="switch"
          className="switch"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="switch-knob" aria-hidden="true" />
      </span>
      <span className={labelUnseen ? "unseen" : "switch-words"}>{label}</span>
    </label>
  );
}
