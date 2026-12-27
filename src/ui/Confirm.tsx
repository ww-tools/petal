import { Hold } from "./Hold";

/** Deleting what cannot be restored: the button is held, with no question and no popup. `name` says what it does. */
export function Confirm({ name, onYes }: { name: string; onYes: () => unknown }) {
  return <Hold onHeld={onYes}>{name}</Hold>;
}
