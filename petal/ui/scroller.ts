import { useSyncExternalStore } from "react";

/** The box an element scrolls in; null when that is the window. */
export function scrollerOf(element: Element): HTMLElement | null {
  for (let at = element.parentElement; at && at !== document.body; at = at.parentElement)
    if (at !== document.documentElement && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  return null;
}

/** Whether the window is as `query` says, and again whenever that changes. */
export function useMatches(query: string): boolean {
  return useSyncExternalStore(
    (tell) => {
      const list = matchMedia(query);
      list.addEventListener("change", tell);
      return () => list.removeEventListener("change", tell);
    },
    () => matchMedia(query).matches,
  );
}
