import { type ReactNode, useLayoutEffect, useRef } from "react";
import { Link } from "./Link";
import { Menu } from "./Menu";
import { scrollerOf } from "./scroller";
import "./top.css";

interface Props {
  /** The product's name, which leads to its first page. */
  name: string;
  /** A small picture before the name, in the same link: an <svg> or <img>, as decoration. It is as high as the line. */
  mark?: ReactNode;
  home?: string;
  /** The product's pages. In a narrow window they are under one button. */
  pages?: readonly { href: string; name: string; current?: boolean }[];
  /** The product's router (see Link). Without one, addresses are loaded. */
  go?: (to: string) => void;
  /** Where one is, such as a Trail: it stays in the bar at every width, on a line of its own when narrow. */
  where?: ReactNode;
  /** One or two actions for the whole product. */
  children?: ReactNode;
  /** How things stand for the whole product, such as a Select of what is shown with a line or two of status: at the
   *  far right, on a row of its own when narrow. */
  status?: ReactNode;
  /** One line on where one is: tabs, filters or column heads. */
  under?: ReactNode;
}

const load = (to: string): void => location.assign(to);

/**
 * The top of every page, which stays in sight. What it covers when the page is scrolled is told to the page, or to the
 * box it is in: --top-bar-height for what else sticks, and scroll-padding-top so that no target hides under it.
 */
export function TopBar({ name, mark, home = "/", pages = [], go = load, where, children, status, under }: Props) {
  const bar = useRef<HTMLElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const lined = under !== undefined;

  useLayoutEffect(() => {
    const top = bar.current;
    if (!top) return;
    const box = scrollerOf(top);
    const root = box ?? document.documentElement;
    const events: Window | HTMLElement = box ?? window;
    const below = lined ? line.current : null;
    const measure = (): void => {
      const tall = (e: Element): number => e.getBoundingClientRect().height;
      // The measured height: offsetHeight is a whole number, which can leave a gap under the bar.
      if (below) below.style.top = `${tall(top)}px`;
      // In a low or narrow window the line under the bar scrolls away (top.css), and covers nothing.
      const stays = below && getComputedStyle(below).position === "sticky";
      const covered = tall(top) + (stays ? tall(below) : 0);
      // Down for what sticks, so that it starts no lower than the bar ends (the bar lies over the fraction); up for
      // targets, so that none hides.
      root.style.setProperty("--top-bar-height", `${Math.floor(covered)}px`);
      root.style.scrollPaddingTop = `${Math.ceil(covered)}px`;
    };
    const moved = (): void => {
      for (const part of [top, below]) part?.toggleAttribute("data-moved", root.scrollTop > 0);
    };
    measure();
    moved();
    const watch = new ResizeObserver(measure);
    watch.observe(top);
    if (below) watch.observe(below);
    window.addEventListener("resize", measure);
    events.addEventListener("scroll", moved, { passive: true });
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", measure);
      events.removeEventListener("scroll", moved);
      root.style.removeProperty("--top-bar-height");
      root.style.scrollPaddingTop = "";
    };
  }, [lined]);

  const current = pages.find((page) => page.current);
  return (
    <>
      {/* It can be given the focus by script, by BackToTop: the next Tab is then its first link. */}
      <header ref={bar} className="top-bar" tabIndex={-1}>
        <Link className="top-name" href={home} go={go}>
          {mark ? (
            // A box of its own, so that the mark stays beside the first line of a long name.
            <span className="top-lockup">
              <span className="top-mark" aria-hidden="true">
                {mark}
              </span>
              <span>{name}</span>
            </span>
          ) : (
            name
          )}
        </Link>
        {pages.length > 0 && (
          <>
            <nav className="top-pages" aria-label={`Pages of ${name}`}>
              {pages.map((page) => (
                <Link key={page.href} href={page.href} go={go} aria-current={page.current ? "page" : undefined}>
                  {page.name}
                </Link>
              ))}
            </nav>
            <div className="top-menu">
              <Menu
                name={`${current?.name ?? "Pages"} ▾`}
                label={current ? `Pages of ${name}, now ${current.name}` : `Pages of ${name}`}
                items={pages.map((page) => ({ name: page.name, act: () => go(page.href) }))}
              />
            </div>
          </>
        )}
        {where && <div className="top-where">{where}</div>}
        {children && <div className="across top-actions">{children}</div>}
        {status && <div className="top-status">{status}</div>}
      </header>
      {lined && (
        <div ref={line} className="top-under">
          {under}
        </div>
      )}
    </>
  );
}
