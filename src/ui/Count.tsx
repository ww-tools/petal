import { useEffect, useRef } from "react";
import { move } from "./motion";
import { Rolling } from "./Rolling";

/** How many there are of something. It pulses once when it goes up, never when it goes down or first shows. */
export function Count({ value, label }: { value: number; label: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const last = useRef(value);
  useEffect(() => {
    const up = value > last.current;
    last.current = value;
    if (up && box.current) void move(box.current, [{ scale: "1" }, { scale: "1.25" }, { scale: "1" }], 240);
  }, [value]);
  return (
    <span ref={box} className="count">
      <Rolling value={value} />
      <span className="unseen"> {label}</span>
    </span>
  );
}
