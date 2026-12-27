import { type ReactNode, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { morph } from "./motion";
import "./effects.css";

interface Props<T> {
  /** The name under which the opened card is kept in the address, so that reloading keeps it. */
  name: string;
  /** What the cards are of, for screen readers. */
  label: string;
  items: readonly T[];
  id: (item: T) => string;
  title: (item: T) => string;
  /** What a card shows under its title. Words and pictures only: the whole card is one button. */
  card: (item: T) => ReactNode;
  /** What the card's page shows under its title. */
  page: (item: T) => ReactNode;
}

/** Cards that grow into their page, and shrink back. The browser's back button works too. */
export function Opening<T>({ name, label, items, id, title, card, page }: Props<T>) {
  const kept = (): string | null => new URLSearchParams(location.search).get(name);
  const [open, setOpen] = useState(kept);
  const item = items.find((i) => id(i) === open);
  const box = useRef<HTMLDivElement>(null);
  /** The card last opened or closed: it and its page are the same thing to the browser. */
  const last = useRef<string>(undefined);
  /** Whether going back in the browser leads to the cards. Not so when the page was opened by its address. */
  const pushed = useRef(false);

  const find = (selector: string): HTMLElement | null => box.current?.querySelector<HTMLElement>(selector) ?? null;
  const cardOf = (key: string): HTMLElement | null => find(`[data-card="${CSS.escape(key)}"]`);

  const show = (next: string | null): void => {
    const key = next ?? last.current;
    if (!key) {
      setOpen(next);
      return;
    }
    last.current = key;
    const part = (): HTMLElement | null => cardOf(key) ?? find(".opened");
    const before = part();
    if (before) before.style.viewTransitionName = "grows";
    void morph("grow", () => {
      if (before) before.style.viewTransitionName = "";
      flushSync(() => setOpen(next));
      const after = part();
      if (after) after.style.viewTransitionName = "grows";
      // The focus goes along: to the page's title, and back to the card.
      (next === null ? cardOf(key) : find(".opened h2"))?.focus();
    }).then(() => {
      const after = part();
      if (after) after.style.viewTransitionName = "";
    });
  };
  const follow = useRef(show);
  follow.current = show;
  useEffect(() => {
    const back = (): void => {
      const next = kept();
      if (next !== null) last.current = next;
      follow.current(next);
    };
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  });

  const address = (key: string | null): URL => {
    const url = new URL(location.href);
    if (key === null) url.searchParams.delete(name);
    else url.searchParams.set(name, key);
    return url;
  };
  const enter = (key: string): void => {
    history.pushState(history.state, "", address(key));
    pushed.current = true;
    show(key);
  };
  const leave = (): void => {
    if (pushed.current) {
      pushed.current = false;
      history.back();
      return;
    }
    if (open !== null) last.current = open;
    history.replaceState(history.state, "", address(null));
    show(null);
  };

  return (
    <div ref={box}>
      {item === undefined ? (
        <ul className="cards" aria-label={label}>
          {items.map((i) => (
            <li key={id(i)}>
              <button type="button" className="card" data-card={id(i)} onClick={() => enter(id(i))}>
                <span className="card-title">{title(i)}</span>
                {card(i)}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <article className="opened stack">
          <div className="head">
            <h2 tabIndex={-1}>{title(item)}</h2>
            <button type="button" className="button" onClick={leave}>
              Back to {label.toLowerCase()}
            </button>
          </div>
          {page(item)}
        </article>
      )}
    </div>
  );
}
