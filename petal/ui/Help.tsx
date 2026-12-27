import { type ReactNode, type ToggleEvent, useId, useRef } from "react";
import { place } from "./place";
import "./forms.css";

/** A round "?" that opens an explanation. It closes on Escape and on pressing anywhere else. */
export function Help({ about, children }: { about: string; children: ReactNode }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const toggled = (event: ToggleEvent<HTMLDivElement>): void => {
    if (event.newState === "open" && button.current) place(button.current, event.currentTarget);
  };
  return (
    <>
      <button ref={button} type="button" className="button help" aria-label={`About ${about}`} popoverTarget={id}>
        ?
      </button>
      <div id={id} popover="auto" className="help-words" onToggle={toggled}>
        {children}
      </div>
    </>
  );
}
