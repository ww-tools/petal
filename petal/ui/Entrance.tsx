import { type ReactNode, useEffect, useRef, useState } from "react";
import { move } from "./motion";

/** Between one part and the next; from the seventh on they come together, so that it is over in 250 ms. */
const STEP = 20;
const EACH = 150;

/**
 * The parts inside fade in from top to bottom the first time this person sees the view, and never again.
 * Put it around the content itself, after loading, not around a skeleton.
 */
export function Entrance({ view, children }: { view: string; children: ReactNode }) {
  const key = `entered ${view}`;
  const [first] = useState(() => {
    try {
      return localStorage.getItem(key) === null;
    } catch {
      // Where nothing can be remembered, nothing is staged: it would be repeated.
      return false;
    }
  });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!first || !box.current) return;
    try {
      localStorage.setItem(key, "yes");
    } catch {
      return;
    }
    const parts = [...box.current.children];
    parts.forEach((part, i) => {
      const from = { opacity: 0, translate: "0 8px" };
      void move(part, [from, { opacity: 1, translate: "0 0" }], EACH, Math.min(i, 5) * STEP);
    });
    return () => {
      for (const part of parts) for (const animation of part.getAnimations()) animation.cancel();
    };
  }, [first, key]);
  return (
    <div ref={box} className="stack">
      {children}
    </div>
  );
}
