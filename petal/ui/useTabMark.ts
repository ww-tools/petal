import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import { move } from "./motion";

/** The highlight of a strip (.tabs): it lies under the chosen tab or the current link, and slides to the next one. */
export function useTabMark<E extends HTMLElement>(all: string) {
  const strip = useRef<E>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const last = useRef<{ key: string; left: number; width: number }>(undefined);

  // Puts the highlight under the chosen one. It slides only when another was chosen.
  const follow = useCallback((): void => {
    const tabs = strip.current;
    if (!tabs || !mark.current) return;
    const tab = tabs.querySelector<HTMLElement>('[aria-selected="true"], [aria-current="page"]');
    if (!tab) {
      // No link is the current one.
      last.current = undefined;
      mark.current.style.width = "0";
      return;
    }
    if (!tab.offsetWidth) return;
    const from = last.current;
    const to = { key: tab.dataset.key ?? "", left: tab.offsetLeft, width: tab.offsetWidth };
    last.current = to;
    const frame = (at: typeof to) => ({ transform: `translateX(${at.left}px)`, width: `${at.width}px` });
    Object.assign(mark.current.style, frame(to), { height: `${tab.offsetHeight}px` });
    tabs.classList.add("marked");
    if (from?.key === to.key) return;
    // A tab out of sight is brought into the strip, without scrolling the page.
    const over = to.left + to.width - tabs.clientWidth;
    tabs.scrollLeft = Math.min(to.left, Math.max(tabs.scrollLeft, over));
    if (from) void move(mark.current, [frame(from), frame(to)]);
  }, []);
  useLayoutEffect(follow);
  // Widths change with the window, when the fonts arrive, and when a hidden strip is shown.
  // biome-ignore lint/correctness/useExhaustiveDependencies: other tabs have to be watched anew
  useEffect(() => {
    const watch = new ResizeObserver(follow);
    for (const tab of strip.current?.querySelectorAll("button, a") ?? []) watch.observe(tab);
    return () => watch.disconnect();
  }, [all, follow]);
  return { strip, mark };
}
