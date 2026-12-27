import { useEffect, useRef, useState } from "react";
import { saver } from "./saver";
import { toast } from "./Toast";

/**
 * A like or a tick: the change shows at once and is saved after; if saving fails it is undone and a message says so.
 * `value` is what was loaded. Give the component a `key` per record, so one record's save never meets another's.
 */
export function useSaved<T>(value: T, save: (next: T) => Promise<unknown>): [shown: T, set: (next: T) => void] {
  const [shown, setShown] = useState(value);
  const [own] = useState(() =>
    saver(
      value,
      (next) => setShown(() => next),
      (error) => toast(error instanceof Error ? error.message : "That was not saved, so it was put back.", "problem"),
    ),
  );
  const latest = useRef(save);
  latest.current = save;
  const loaded = useRef(value);
  useEffect(() => {
    if (Object.is(loaded.current, value)) return;
    loaded.current = value;
    own.take(value);
  }, [own, value]);
  return [shown, (next) => void own.set(next, (sent) => latest.current(sent))];
}
