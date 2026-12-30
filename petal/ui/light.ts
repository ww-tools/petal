import { lightNow, takeLight } from "./look";
import { morph } from "./motion";

export type Light = "day" | "lamplight";

const dark = "(prefers-color-scheme: dark)";

/** Switches between day and lamplight with a wipe across the page. */
export function shine(light: Light): void {
  const root = document.documentElement;
  if (root.dataset.light === light) return;
  void morph("wipe", () => {
    root.dataset.light = light;
  });
}

/** The light the computer asks for. For look.ts; not handed out by index.ts. */
export const computerLight = (): Light => (matchMedia(dark).matches ? "lamplight" : "day");

/**
 * Keeps the page in the computer's own light, or in the one chosen with setLook. Call it once at the start; a line in
 * the page's head sets the first one.
 */
export function followLight(): void {
  const follow = (): void => shine(lightNow());
  follow();
  matchMedia(dark).addEventListener("change", follow);
  addEventListener("storage", takeLight);
}
