import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { move } from "./motion";
import { toast } from "./Toast";
import "./waiting.css";

interface Props {
  /**
   * Saves the removal. A rejected promise or `false` refuses it: the row comes back and the person is told. When it
   * is saved, take the row out of the data.
   */
  onRemove: () => unknown;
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
export function Fold({ onRemove, refused = "That was not removed. Please try again.", className, children }: Props) {
  const row = useRef<HTMLLIElement>(null);
  const running = useRef(false);
  const [gone, setGone] = useState(false);
  /** Where the focus was in the row, and where it was sent. */
  const focus = useRef<{ from: HTMLElement; to: HTMLElement | null }>(undefined);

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
      if (current) element.hidden = true;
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
    setGone(true);
    try {
      if ((await onRemove()) === false) {
        toast(refused, "problem");
        setGone(false);
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : refused, "problem");
      setGone(false);
    } finally {
      running.current = false;
    }
  };

  return (
    <li ref={row} className={className ? `fold ${className}` : "fold"} inert={gone}>
      {children(() => void remove())}
    </li>
  );
}
