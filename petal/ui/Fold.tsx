import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { move } from "./motion";
import { toast } from "./Toast";
import "./waiting.css";

interface Props {
  /**
   * Saves the removal. A rejected promise or `false` refuses it: the row comes back and the person is told. Only
   * save here, and take the row out of the data in `onGone`: taken out here, it can vanish before it has closed.
   */
  onRemove: () => unknown;
  /**
   * Called once, when the removal is saved and the row has closed, whichever comes last: take the row out of the
   * data here. Also called, after saving, when the row left the page for another reason meanwhile.
   */
  onGone?: () => void;
  /** What is said when it is refused without a reason of its own. */
  refused?: string;
  className?: string;
  /** The row. `remove` folds it away and saves. */
  children: (remove: () => void) => ReactNode;
}

const controls =
  "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]";

/** Where the focus goes from a leaving row: the next row that stays, else the one before, else the list. */
function beside(row: HTMLElement): HTMLElement | null {
  const along = (side: "nextElementSibling" | "previousElementSibling"): Element | null => {
    let at = row[side];
    while (at?.matches("[hidden], [inert]")) at = at[side];
    return at;
  };
  const other = along("nextElementSibling") ?? along("previousElementSibling");
  const control = other?.querySelector<HTMLElement>(controls);
  if (control) return control;
  const list = row.parentElement;
  list?.setAttribute("tabindex", "-1");
  return list;
}

/** A row of a `ul.ruled` that folds away while its removal is saved, and comes back when that is refused. */
export function Fold({
  onRemove,
  onGone,
  refused = "That was not removed. Please try again.",
  className,
  children,
}: Props) {
  const row = useRef<HTMLLIElement>(null);
  const running = useRef(false);
  const [gone, setGone] = useState(false);
  /** Where the focus was in the row, and where it was sent. */
  const focus = useRef<{ from: HTMLElement; to: HTMLElement | null }>(undefined);
  /** Ends the wait for the row to close. */
  const closed = useRef<() => void>(undefined);
  /** The latest one, so that an owner's taking out sees its data as it is then, not as it was at the press. */
  const takeOut = useRef(onGone);
  takeOut.current = onGone;

  // A row that is no longer on the page has nothing left to close.
  useLayoutEffect(() => () => closed.current?.(), []);

  useLayoutEffect(() => {
    const element = row.current;
    if (!element) return;
    if (!gone) {
      const was = focus.current;
      focus.current = undefined;
      // Back to where it was, unless the person has gone on to something else.
      const active = document.activeElement;
      if (was && (active === was.to || active === document.body)) was.from.focus();
      return;
    }
    let current = true;
    const height = element.offsetHeight;
    // The end is set first, so that the row does not spring open again before it is hidden.
    const end = { height: "0px", minHeight: "0", paddingBlock: "0", borderBottomWidth: "0", opacity: "0" };
    Object.assign(element.style, end, { overflow: "clip" });
    void move(element, [
      { height: `${height}px`, opacity: 1 },
      { height: "0px", opacity: 0 },
    ]).then(() => {
      if (!current) return;
      element.hidden = true;
      closed.current?.();
    });
    return () => {
      current = false;
      for (const animation of element.getAnimations()) animation.cancel();
      element.hidden = false;
      for (const property of [...Object.keys(end), "overflow"]) Object.assign(element.style, { [property]: "" });
    };
  }, [gone]);

  const remove = async (): Promise<void> => {
    if (running.current) return;
    running.current = true;
    const element = row.current;
    const active = document.activeElement;
    if (element && active instanceof HTMLElement && element.contains(active)) {
      const to = beside(element);
      to?.focus();
      focus.current = { from: active, to };
    }
    // Made before the row starts to close, so that its end cannot be missed.
    const closing = new Promise<void>((done) => {
      if (element) closed.current = done;
      else done();
    });
    setGone(true);
    let saved = false;
    try {
      saved = (await onRemove()) !== false;
      if (!saved) toast(refused, "problem");
    } catch (error) {
      toast(error instanceof Error ? error.message : refused, "problem");
    }
    if (!saved) setGone(false);
    else if (onGone) await closing;
    running.current = false;
    // Last, and outside the try: a fault in it is no refusal, the removal is saved.
    if (saved) takeOut.current?.();
  };

  return (
    <li ref={row} className={className ? `fold ${className}` : "fold"} inert={gone}>
      {children(() => void remove())}
    </li>
  );
}
