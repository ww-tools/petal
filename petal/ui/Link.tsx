import type { AnchorHTMLAttributes, MouseEvent } from "react";

interface Props extends AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  /** The product's router: shows the address without loading the page. It gets the path, the query and the hash. */
  go: (to: string) => void;
}

/**
 * An ordinary address, followed by `go`. The browser keeps what is its own: a new tab or window (modifier keys, the
 * middle button, `target`), a download, another origin, and a jump within the page.
 */
export function Link({ href, go, onClick, children, ...rest }: Props) {
  const follow = (event: MouseEvent<HTMLAnchorElement>): void => {
    onClick?.(event);
    const link = event.currentTarget;
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if ((link.target && link.target !== "_self") || link.hasAttribute("download")) return;
    const to = new URL(link.href);
    if (to.origin !== location.origin) return;
    if (to.hash && to.pathname === location.pathname && to.search === location.search) return;
    event.preventDefault();
    go(`${to.pathname}${to.search}${to.hash}`);
  };
  return (
    <a {...rest} href={href} onClick={follow}>
      {children}
    </a>
  );
}
