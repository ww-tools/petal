import { type ReactNode, type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { takeMessages } from "./Toast";
import "./overlays.css";

interface Props {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** The person cannot close it, as while something is being saved. `open` still does. */
  held?: boolean;
  /** The control that gets the focus on each opening. Without it, or while it is empty, the browser chooses. */
  first?: RefObject<HTMLElement | null>;
}

/** How long what was in the dialog stays while it leaves. A little more than its movement in overlays.css. */
const LEAVING = 200;

/** A question or a short form over the page. Escape closes it, unless `held`. Never open one from inside another. */
export function Dialog({ title, open, onClose, children, held = false, first }: Props) {
  const id = useId();
  const box = useRef<HTMLDialogElement>(null);
  // What was last shown stays while the dialog leaves; each opening starts afresh.
  const last = useRef({ title, children, turn: 0, open: false });
  if (open) last.current = { title, children, turn: last.current.turn + (last.current.open ? 0 : 1), open };
  else last.current.open = false;
  const [present, setPresent] = useState(open);
  useEffect(() => {
    if (open) {
      setPresent(true);
      const dialog = box.current;
      if (!dialog) return;
      if (!dialog.open) {
        dialog.showModal();
        first?.current?.focus();
      }
      // After showModal, so that the focus does not land on a message. Given back before close().
      return takeMessages(dialog);
    }
    box.current?.close();
    const gone = setTimeout(() => setPresent(false), LEAVING);
    return () => clearTimeout(gone);
  }, [open, first]);
  // Chrome closes on a second Escape although `cancel` was prevented, so the key itself is stopped. On the document:
  // the focus may have dropped out of the dialog, as from a field that was disabled.
  useLayoutEffect(() => {
    if (!held || !open) return;
    const stop = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.isComposing) return;
      // An open menu or explanation inside is what this Escape closes. The pile of messages is "manual".
      if (!box.current?.querySelector(':popover-open:not([popover="manual"])')) event.preventDefault();
    };
    document.addEventListener("keydown", stop, true);
    return () => document.removeEventListener("keydown", stop, true);
  }, [held, open]);
  return (
    <dialog
      ref={box}
      className="dialog"
      aria-labelledby={id}
      // Also covers the back gesture of a phone, where the browser knows it.
      closedby={held ? "none" : undefined}
      onCancel={(event) => {
        // A file field inside has a "cancel" of its own.
        if (held && event.target === event.currentTarget) event.preventDefault();
      }}
      onClose={(event) => {
        // A browser without `closedby` may close it all the same: then it comes back.
        if (held && open) {
          event.currentTarget.showModal();
          first?.current?.focus();
        } else onClose();
      }}
    >
      {(open || present) && (
        <div className="stack" key={last.current.turn} inert={!open}>
          <h2 id={id}>{last.current.title}</h2>
          {last.current.children}
        </div>
      )}
    </dialog>
  );
}
