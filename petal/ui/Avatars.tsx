import { type CSSProperties, useEffect, useRef, useState } from "react";
import "./strip.css";

interface Person {
  id: string;
  name: string;
}

interface Props {
  /** Who these people are, for screen readers. */
  label: string;
  people: readonly Person[];
  /** How many circles before the rest are counted in "+N". No more than fit a phone: 7 circles in all. */
  max?: number;
}

// Seven circles of 44 px are 308 px, which fits beside the page edges at 390 px.
const FIT = 7;

const initials = (name: string): string => {
  const words = name.trim().split(/\s+/);
  const ends = words.length > 1 ? [words[0], words.at(-1)] : words;
  return ends
    .map((word) => Array.from(word ?? "")[0] ?? "")
    .join("")
    .toUpperCase();
};

/**
 * People as overlapping circles that fan out on hover, keyboard focus or tap. A circle then tells its full name.
 * The room for the fanned circles is always kept, so nothing else moves.
 */
export function Avatars({ label, people, max = 5 }: Props) {
  // Set while fanned out. Without `id`, all the names are told.
  const [open, setOpen] = useState<{ id?: string }>();
  const box = useRef<HTMLDivElement>(null);
  const fanned = open !== undefined;
  const count = people.length <= Math.min(max, FIT) ? people.length : Math.max(0, Math.min(max, FIT - 1));
  const rest = people.slice(count);
  const circles = people.slice(0, count).map((p) => ({ id: p.id, name: p.name, text: initials(p.name) }));
  if (rest.length) {
    const names = rest.map((p) => p.name).join(", ");
    circles.push({ id: "", name: `${rest.length} more: ${names}`, text: `+${rest.length}` });
  }
  const told = open?.id === undefined ? undefined : circles.find((c) => c.id === open.id);

  useEffect(() => {
    if (!fanned) return;
    const outside = (event: Event): void => {
      if (!box.current?.contains(event.target as Node)) setOpen(undefined);
    };
    const key = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setOpen(undefined);
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", key);
    };
  }, [fanned]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hover and leaving focus only; the circles are buttons
    <div
      ref={box}
      className={fanned ? "avatars fanned" : "avatars"}
      style={{ "--count": circles.length } as CSSProperties}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(undefined)}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(undefined);
      }}
    >
      <ul aria-label={label} onPointerEnter={(e) => e.pointerType === "mouse" && setOpen((last) => last ?? {})}>
        {circles.map((circle, at) => (
          <li key={circle.id || "more"} style={{ "--at": at } as CSSProperties}>
            <button
              type="button"
              aria-label={circle.name}
              onPointerEnter={(e) => e.pointerType === "mouse" && setOpen({ id: circle.id })}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && setOpen({ id: circle.id })}
              // The first tap only fans out, since the circles move from under the finger.
              onClick={() => setOpen((last) => (last ? { id: circle.id } : {}))}
            >
              <span aria-hidden="true">{circle.text}</span>
            </button>
          </li>
        ))}
      </ul>
      {/* The buttons already carry the names for screen readers. */}
      {fanned && (
        <p className="avatars-names small" aria-hidden="true">
          {told ? told.name : people.map((p) => p.name).join(", ")}
        </p>
      )}
    </div>
  );
}
