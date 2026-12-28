import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "./Link";
import "./wayfinding.css";

interface Item {
  href: string;
  name: string;
  /** What it is for. The find field looks through it too. */
  use?: string;
  current?: boolean;
}

interface Props {
  /** What the list is of, for screen readers. */
  label: string;
  /** What the field on top says while it is empty. */
  find: string;
  groups: readonly { name: string; items: readonly Item[] }[];
  /** The product's router (see Link). */
  go: (to: string) => void;
  /** In a narrow window the list is over the page, and only while this is true. */
  open?: boolean;
  /** In a box of its own, as high as it is told by --side-list-height, and not beside the page. */
  held?: boolean;
  /** Asked for in a narrow window: by "/" to open it, by a choice or Escape to close it. */
  onOpen?: (open: boolean) => void;
}

/** Whether the keyboard is writing somewhere, so that "/" is a letter like any other. */
const writing = (at: EventTarget | null): boolean =>
  at instanceof HTMLElement && (at.isContentEditable || at.matches("input, textarea, select"));

/**
 * A list of pages in groups beside the page. It stays in sight under the top bar, scrolls by itself, keeps its place
 * and brings the current page into sight. The field on top finds a page by its name or use; "/" goes there.
 * Put it in a column beside the page, straight into what holds both.
 */
export function SideList({ label, find, groups, go, open = false, onOpen, held = false }: Props) {
  const [query, setQuery] = useState("");
  const [asked, setAsked] = useState(false);
  const box = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const current = groups.flatMap((group) => group.items).find((item) => item.current)?.href;

  const words = query.trim().toLowerCase().split(/\s+/);
  const found = groups
    .map((group) => ({
      name: group.name,
      items: group.items.filter((item) => {
        const text = `${item.name} ${item.use ?? ""}`.toLowerCase();
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter((group) => group.items.length > 0);

  // Another page: what was searched for has been found.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the page is what it follows
  useEffect(() => setQuery(""), [current]);

  // Only the list scrolls, and only when the current page is not wholly in sight in it: it keeps its place.
  // biome-ignore lint/correctness/useExhaustiveDependencies: looked at again when the list shows other rows
  useLayoutEffect(() => {
    const list = box.current?.querySelector<HTMLElement>(".side-rows");
    const row = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!list?.clientHeight || !row) return;
    const [outer, inner] = [list.getBoundingClientRect(), row.getBoundingClientRect()];
    if (inner.top >= outer.top && inner.bottom <= outer.bottom) return;
    // Partly in sight, it is nudged in; out of sight, it is put in the middle.
    if (inner.bottom > outer.top && inner.top < outer.bottom) row.scrollIntoView({ block: "nearest" });
    else list.scrollTop += inner.top - outer.top - (outer.height - inner.height) / 2;
  }, [current, open, query === ""]);

  useEffect(() => {
    const key = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || writing(event.target)) return;
      // With more than one list, "/" is the first one's: the list of the page itself.
      if (document.querySelector("dialog:modal") || document.querySelector(".side-list") !== box.current) return;
      event.preventDefault();
      onOpen?.(true);
      setAsked(true);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [onOpen]);
  // After it is drawn: in a narrow window the field is not there to be focused before the list is open.
  useEffect(() => {
    if (!asked) return;
    field.current?.focus();
    field.current?.select();
    setAsked(false);
  }, [asked]);

  const chosen = (): void => {
    setQuery("");
    onOpen?.(false);
  };
  const keys = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "Enter") box.current?.querySelector<HTMLAnchorElement>(".side-rows a")?.click();
    if (event.key === "Escape") {
      if (query) setQuery("");
      else {
        event.currentTarget.blur();
        onOpen?.(false);
      }
    }
  };

  return (
    <nav
      ref={box}
      className={["side-list", open && "open", held && "held"].filter(Boolean).join(" ")}
      aria-label={label}
    >
      <div className="side-find">
        <input
          ref={field}
          className="field"
          type="search"
          aria-label={find}
          aria-keyshortcuts="/"
          placeholder={`${find} ( / )`}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={keys}
        />
      </div>
      <div className="side-rows">
        {found.map((group) => (
          <div key={group.name}>
            <h2>{group.name}</h2>
            <ul>
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} go={go} onClick={chosen} aria-current={item.current ? "page" : undefined}>
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {found.length === 0 && <p className="soft">Nothing is called or used like that.</p>}
      </div>
    </nav>
  );
}
