import { Hold } from "./Hold";

/**
 * For what cannot be taken back, a delete or another weighty yes: the button is held, with no question and no popup.
 * `name` says what it does. Give `verb`, what follows "to" in lower case, whenever it is not a delete.
 */
export function Confirm({ name, verb, onYes }: { name: string; verb?: string; onYes: () => unknown }) {
  return (
    <Hold verb={verb} onHeld={onYes}>
      {name}
    </Hold>
  );
}
