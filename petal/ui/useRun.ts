import { useRef, useState } from "react";
import { toast } from "./Toast";

/** Runs an action once at a time. While a returned promise runs, `busy` is true. A failure is shown to the person. */
export function useRun(): [busy: boolean, run: (action: () => unknown) => Promise<void>] {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const run = async (action: () => unknown): Promise<void> => {
    if (running.current) return;
    running.current = true;
    try {
      const work = action();
      if (work instanceof Promise) {
        setBusy(true);
        await work;
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "That did not work. Please try again.", "problem");
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return [busy, run];
}
