import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { takeMessages } from "./Toast";
import "./overlays.css";

interface Props {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** How long what was in the dialog stays while it leaves. A little more than its movement in overlays.css. */
const LEAVING = 200;

/** A question or a short form over the page. Escape closes it. Never open one from inside another. */
export function Dialog({ title, open, onClose, children }: Props) {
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
      if (!dialog.open) dialog.showModal();
      // After showModal, so that the focus does not land on a message. Given back before close().
      return takeMessages(dialog);
    }
    box.current?.close();
    const gone = setTimeout(() => setPresent(false), LEAVING);
    return () => clearTimeout(gone);
  }, [open]);
  return (
    <dialog ref={box} className="dialog" aria-labelledby={id} onClose={onClose}>
      {(open || present) && (
        <div className="stack" key={last.current.turn} inert={!open}>
          <h2 id={id}>{last.current.title}</h2>
          {last.current.children}
        </div>
      )}
    </dialog>
  );
}
