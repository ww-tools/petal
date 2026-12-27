import { useLayoutEffect, useRef, useState } from "react";
import { move } from "./motion";
import { places } from "./roll";
import "./effects.css";

interface Props {
  value: number;
  /** How the number is written, such as with a currency. */
  format?: (value: number) => string;
}

/** A number whose changed digits roll: up when it went up, down when it went down. */
export function Rolling({ value, format = String }: Props) {
  const [seen, setSeen] = useState({ now: value, before: value });
  if (seen.now !== value) setSeen({ now: value, before: seen.now });
  const box = useRef<HTMLSpanElement>(null);
  const words = format(seen.now);

  useLayoutEffect(() => {
    if (seen.now === seen.before) return;
    const way = seen.now > seen.before ? 1 : -1;
    const at = (y: number) => ({ transform: `translateY(${y}%)`, visibility: "visible" });
    for (const char of box.current?.querySelectorAll("[data-new]") ?? []) void move(char, [at(100 * way), at(0)], 200);
    for (const char of box.current?.querySelectorAll("[data-old]") ?? []) void move(char, [at(0), at(-100 * way)], 200);
  }, [seen]);

  return (
    <span className="rolling figures">
      <span className="unseen">{words}</span>
      <span ref={box} aria-hidden="true">
        {places(format(seen.before), words).map((place) => (
          <span key={place.key} className="roll-place">
            {/* A new key each time, so that a change in the middle of a roll starts over. */}
            <span key={words} data-new={place.old !== undefined || undefined}>
              {place.now}
            </span>
            {place.old !== undefined && (
              <span key={`old ${words}`} className="roll-old" data-old>
                {place.old}
              </span>
            )}
          </span>
        ))}
      </span>
    </span>
  );
}
