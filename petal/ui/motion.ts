/**
 * Whether the person asked for less motion, of the computer or with data-still="true" on <html>. The style sheet
 * stops CSS motion by itself; script asks here.
 */
export const still = (): boolean =>
  document.documentElement.dataset.still === "true" || matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Plays a short movement from script. Resolves at once when nothing should move. */
export async function move(element: Element, frames: Keyframe[], ms = 180, delay = 0): Promise<void> {
  if (still()) return;
  // Until a delayed movement starts, the element already looks as at its first frame.
  const timing: KeyframeAnimationOptions = { duration: ms, delay, easing: "ease", fill: "backwards" };
  // A movement that is cut short by the next one is not an error.
  await element.animate(frames, timing).finished.catch(() => undefined);
}

/** The page's change that was started last. */
let latest: ViewTransition | undefined;

/**
 * Makes a change to the whole page move from how it was to how it is, where the browser can.
 * `change` has to be complete when it returns (with React: flushSync). `kind` is on <html> meanwhile, for CSS.
 */
export async function morph(kind: "grow" | "wipe", change: () => void): Promise<void> {
  if (still() || !document.startViewTransition) {
    change();
    return;
  }
  const root = document.documentElement;
  root.dataset.morph = kind;
  const running = document.startViewTransition(change);
  latest = running;
  // Skipped, when the next one starts or the window is hidden: the change is made all the same.
  running.ready.catch(() => undefined);
  await running.finished.catch(() => undefined);
  // One that was skipped ends while the next one runs, which still needs its kind.
  if (latest === running) delete root.dataset.morph;
}
