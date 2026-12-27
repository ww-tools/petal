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

/** Keeps the page in the computer's own light. Call it once at the start; a line in the page's head sets the first one. */
export function followLight(): void {
  const computer = matchMedia(dark);
  const follow = (): void => shine(computer.matches ? "lamplight" : "day");
  follow();
  computer.addEventListener("change", follow);
}
