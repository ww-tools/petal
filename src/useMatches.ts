import { useSyncExternalStore } from "react";

/** Whether the window matches a media query, and again when that changes. */
export function useMatches(query: string): boolean /* petal: the catalogue's own, the package does not hand it out */ {
  return useSyncExternalStore(
    (tell) => {
      const list = matchMedia(query);
      list.addEventListener("change", tell);
      return () => list.removeEventListener("change", tell);
    },
    () => matchMedia(query).matches,
  );
}
