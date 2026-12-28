import { type KeyboardEvent, type ReactNode, useId, useState } from "react";
import { useTabMark } from "./useTabMark";
import "./lists.css";

interface Props<K extends string> {
  /**
   * The name under which the open tab is kept in the address, so that reloading keeps it. Leave it out in a dialog
   * and for small choices: the address is then neither read nor written.
   */
  name?: string;
  words: Record<K, string>;
  /** The tab that is open at first. The address goes over it. */
  initial?: NoInfer<K>;
  /** Drawn above the strip and following the choice, such as a picture above its sizes. */
  above?: (open: K) => ReactNode;
  /** A tab that was opened stays in the page, hidden, so that what was typed there is still there. */
  keep?: boolean;
  children: (open: K) => ReactNode;
}

/** Parts of one page, one shown at a time. The highlight slides to the chosen tab. */
export function Tabs<K extends string>({ name, words, initial, above, keep, children }: Props<K>) {
  const id = useId();
  const keys = Object.keys(words) as K[];
  const [open, setOpen] = useState<K | undefined>(() => {
    const kept = name === undefined ? null : new URLSearchParams(location.search).get(name);
    return keys.find((k) => k === kept) ?? keys.find((k) => k === initial) ?? keys[0];
  });
  // The tabs that were opened and then left.
  const [left, setLeft] = useState<ReadonlySet<K>>(() => new Set());
  const { strip, mark } = useTabMark<HTMLDivElement>(keys.join());
  if (open === undefined) return null;

  const choose = (key: K): void => {
    setOpen(key);
    setLeft((before) => new Set(before).add(open));
    if (name === undefined) return;
    const url = new URL(location.href);
    url.searchParams.set(name, key);
    history.replaceState(history.state, "", url);
  };
  const walk = (event: KeyboardEvent<HTMLDivElement>): void => {
    // With another key held, the arrows, Home and End are the browser's: Alt or Cmd with an arrow goes back.
    if (event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return;
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    let next = step === 0 ? undefined : keys[(keys.indexOf(open) + step + keys.length) % keys.length];
    if (event.key === "Home") next = keys[0];
    if (event.key === "End") next = keys.at(-1);
    if (next === undefined) return;
    event.preventDefault();
    choose(next);
    event.currentTarget.querySelector<HTMLElement>(`[data-key="${next}"]`)?.focus();
  };

  const panel = (key: K): string => (keep ? `${id}-panel-${key}` : `${id}-panel`);

  return (
    <div className="stack">
      {above && <div>{above(open)}</div>}
      <div ref={strip} className="tabs" role="tablist" onKeyDown={walk}>
        <span ref={mark} className="tab-mark" aria-hidden="true" />
        {keys.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`${id}-${key}`}
            data-key={key}
            aria-selected={key === open}
            aria-controls={panel(key)}
            tabIndex={key === open ? 0 : -1}
            onClick={() => choose(key)}
          >
            {words[key]}
          </button>
        ))}
      </div>
      {(keep ? keys : [open]).map((key) => (
        // Not opened yet, a kept panel is there for its tab to point to, with nothing drawn in it.
        <div
          key={keep ? key : ""}
          id={panel(key)}
          role="tabpanel"
          aria-labelledby={`${id}-${key}`}
          hidden={key !== open}
        >
          {(key === open || (keep && left.has(key))) && children(key)}
        </div>
      ))}
    </div>
  );
}
