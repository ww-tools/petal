import { lightNow, takeLight } from "./look";
import { morph } from "./motion";

export type Light = "day" | "lamplight";

const dark = "(prefers-color-scheme: dark)";

/** The change that is on its way to <html>, which shows it only a moment later. */
let coming: { light: Light } | undefined;

/** Switches between day and lamplight with a wipe across the page. */
export function shine(light: Light): void {
  const root = document.documentElement;
  // Compared with what is on its way, so that switching straight back is not taken for no change.
  if ((coming?.light ?? root.dataset.light) === light) return;
  const mine = { light };
  coming = mine;
  void morph("wipe", () => {
    root.dataset.light = light;
    if (coming === mine) coming = undefined;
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
