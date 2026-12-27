/** Puts an opened popover under what opened it, or above when there is no room, inside the window. */
export function place(opener: Element, popover: HTMLElement): void {
  const at = opener.getBoundingClientRect();
  // offsetWidth and offsetHeight are not changed by a popover that is still growing.
  const { offsetWidth: width, offsetHeight: height } = popover;
  const below = at.bottom + height + 8 < innerHeight;
  put(popover, at, at.right - width, below ? at.bottom + 2 : at.top - height - 2);
}

/** Puts a submenu next to its menu, right or else left. On a narrow screen it goes under or over its item. */
export function placeBeside(item: Element, menu: Element, popover: HTMLElement): void {
  const at = item.getBoundingClientRect();
  const around = menu.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = popover;
  const room = document.documentElement.clientWidth - 8;
  const right = around.right - 2;
  const left = around.left - width + 2;
  // 5 px is the menu's border and padding, so that the first words line up with the item.
  if (right + width <= room) put(popover, at, right, at.top - 5);
  else if (left >= 8) put(popover, at, left, at.top - 5);
  else put(popover, at, around.left + 24, at.bottom + height + 8 < innerHeight ? at.bottom : at.top - height);
}

/** Keeps the popover inside the window and lets it grow from the middle of what opened it. */
function put(popover: HTMLElement, from: DOMRect, x: number, y: number): void {
  const { offsetWidth: width, offsetHeight: height } = popover;
  const left = Math.max(8, Math.min(x, document.documentElement.clientWidth - width - 8));
  const top = Math.max(8, Math.min(y, innerHeight - height - 8));
  const within = (value: number, size: number): number => Math.max(0, Math.min(value, size));
  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;
  popover.style.transformOrigin = `${within(from.left + from.width / 2 - left, width)}px ${within(from.top + from.height / 2 - top, height)}px`;
}
