import { type ReactNode, useId } from "react";
import "./forms.css";

interface Props {
  name: string;
  /** The name is for screen readers only: just where the same words are visible beside the control. */
  labelUnseen?: boolean;
  /** For several controls, such as a row of buttons: the name is then the group's, and pressing it presses nothing. */
  set?: boolean;
  children: ReactNode;
}

/**
 * A small name over any control. Over one control it is its label: it names it for a screen reader, and pressing it
 * goes to the control.
 */
export function Labeled({ name, labelUnseen, set = false, children }: Props) {
  const id = useId();
  const look = labelUnseen ? "unseen" : "small soft";
  if (set)
    return (
      // biome-ignore lint/a11y/useSemanticElements: a fieldset's legend cannot be laid out like the other names
      <div className="labeled named" role="group" aria-labelledby={id}>
        <span id={id} className={look}>
          {name}
        </span>
        {children}
      </div>
    );
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: the control is what the caller puts in it
    <label className="labeled named">
      <span className={look}>{name}</span>
      {children}
    </label>
  );
}
