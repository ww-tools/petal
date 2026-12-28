import { useEffect, useState } from "react";
import { Menu } from "./Menu";
import { still } from "./motion";
import { scrollerOf } from "./scroller";
import "./wayfinding.css";

interface Props {
  /** What the list is of, such as "States". */
  label: string;
  /** The places on the page, in their order: the id of each element and its name. */
  items: readonly { id: string; name: string }[];
  /** One button that says where one is and opens the list, for the top bar of a window with little room. */
  short?: boolean;
}

/** The top of what can be seen: below whatever stays at the top. */
const covered = (): number =>
  Number.parseFloat(document.documentElement.style.getPropertyValue("--top-bar-height")) || 0;

/** A short list of the places on a page. It marks the one on screen and leads to each. */
export function Contents({ label, items, short = false }: Props) {
  const [here, setHere] = useState(items[0]?.id);

  useEffect(() => {
    // The one asked for stays marked until the person moves on: it may share its row with others.
    let asked: string | undefined = location.hash.slice(1) || undefined;
    let frame = 0;
    const look = (): void => {
      frame = 0;
      const found = items.map(({ id }) => ({ id, at: document.getElementById(id) }));
      // The places may be on the page or all in one box that scrolls.
      const box = found[0]?.at ? scrollerOf(found[0].at) : null;
      const root = box ?? document.documentElement;
      const area = box?.getBoundingClientRect();
      const top = Math.max(area?.top ?? 0, covered());
      const bottom = area?.bottom ?? root.clientHeight;
      const seen = found.filter(({ at }) => {
        const r = at?.getBoundingClientRect();
        return r && r.bottom > top + 48 && r.top < bottom;
      });
      const end = root.scrollTop > 0 && root.scrollTop + root.clientHeight >= root.scrollHeight - 2;
      const held = seen.find(({ id }) => id === asked);
      setHere((held ?? (end ? seen.at(-1) : seen[0]) ?? found[0])?.id);
    };
    const soon = (): void => {
      frame ||= requestAnimationFrame(look);
    };
    const moved = (): void => {
      asked = undefined;
      soon();
    };
    const jumped = (): void => {
      asked = location.hash.slice(1) || undefined;
      soon();
    };
    const own = ["wheel", "touchmove", "keydown", "pointerdown"] as const;
    for (const event of own) addEventListener(event, moved, { passive: true });
    addEventListener("hashchange", jumped);
    addEventListener("scroll", soon, { capture: true, passive: true });
    addEventListener("resize", soon);
    look();
    return () => {
      cancelAnimationFrame(frame);
      for (const event of own) removeEventListener(event, moved);
      removeEventListener("hashchange", jumped);
      removeEventListener("scroll", soon, { capture: true });
      removeEventListener("resize", soon);
    };
  }, [items]);

  if (items.length < 2) return null;
  const current = items.find((item) => item.id === here) ?? items[0];
  const go = (id: string): void => {
    const place = document.getElementById(id);
    if (!place) return;
    // A place on the page goes in the address, so that reloading comes back to it; it adds no step to go back through.
    if (!scrollerOf(place)) {
      const url = new URL(location.href);
      url.hash = id;
      history.replaceState(history.state, "", url);
      dispatchEvent(new HashChangeEvent("hashchange"));
    }
    place.scrollIntoView({ block: "start", behavior: still() ? "instant" : "smooth" });
    setHere(id);
  };

  if (short)
    return (
      <div className="contents-short">
        <Menu
          name={`${current?.name} ▾`}
          label={`${label}, now ${current?.name}`}
          items={items.map((item) => ({ name: item.name, act: () => go(item.id) }))}
        />
      </div>
    );
  return (
    <nav className="contents" aria-label={label}>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              aria-current={item.id === current?.id ? "location" : undefined}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                event.preventDefault();
                go(item.id);
              }}
            >
              {item.name}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
