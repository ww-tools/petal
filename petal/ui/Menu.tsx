import {
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type ToggleEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Hold } from "./Hold";
import { place, placeBeside } from "./place";
import "./overlays.css";

/** Something to do, or a name that opens more things to do. What is done `forever` has to be held. */
export type MenuItem =
  | { name: string; act: () => void; forever?: boolean; disabled?: boolean; items?: never }
  | { name: string; items: readonly MenuItem[]; disabled?: boolean; act?: never };

interface Props {
  /** What the button shows: a few words, or a picture marked `aria-hidden`. */
  name: ReactNode;
  /** The name of the button and its menu for screen readers. */
  label: string;
  items: readonly MenuItem[];
  /** Added to the button's classes, to place or shape it. */
  className?: string;
  /** Passed on to the button, such as `ref` or pointer handlers. */
  button?: Omit<ComponentProps<"button">, "type" | "className" | "popoverTarget" | "aria-label" | "children">;
}

/** A button that opens a short list of things to do. Works by pointer, by touch and by keyboard. */
export function Menu({ name, label, items, className, button }: Props) {
  const id = useId();

  const opened = (list: HTMLElement): void => {
    const opener = document.querySelector(`[popovertarget="${CSS.escape(id)}"]`);
    if (opener === null) return;
    place(opener, list);
    first(list)?.focus();
  };

  return (
    <>
      <button
        {...button}
        type="button"
        className={className ? `button bare ${className}` : "button bare"}
        popoverTarget={id}
        aria-label={label}
      >
        {name}
      </button>
      <List
        id={id}
        label={label}
        items={items}
        onOpen={opened}
        done={() => document.getElementById(id)?.hidePopover()}
      />
    </>
  );
}

interface ListProps {
  id: string;
  label: string;
  items: readonly MenuItem[];
  /** Closes the whole menu. */
  done: () => void;
  onOpen?: (list: HTMLElement) => void;
  onShown?: (shown: boolean) => void;
  /** Present on a submenu: goes back to the item that opened it. */
  back?: () => void;
}

interface Point {
  x: number;
  y: number;
}

/** How long a pointer may rest on another item, on its way to a submenu, before that item takes over. */
const REST = 300;

/** The items of one menu that can take the focus, not those of its submenus. */
const ITEMS = ":scope > button:not(:disabled), :scope > .hold-box > button:not(:disabled)";
const first = (list: Element): HTMLElement | null => list.querySelector<HTMLElement>(ITEMS);
const openedIn = (list: Element): HTMLElement | null => list.querySelector<HTMLElement>(":scope > .menu:popover-open");

function openSub(item: HTMLButtonElement): HTMLElement | null {
  const sub = item.popoverTargetElement as HTMLElement | null;
  // The browser opens nothing for a disabled button, but this is also asked for by pointing.
  if (sub === null || item.parentElement === null || item.disabled) return null;
  if (!sub.matches(":popover-open")) {
    sub.showPopover();
    placeBeside(item, item.parentElement, sub);
  }
  return sub;
}

/** Makes this item's submenu, if it has one, the only one open in its menu. */
function settle(list: HTMLElement, item: HTMLButtonElement): void {
  const open = openedIn(list);
  if (open !== null && open !== item.popoverTargetElement) {
    // A disabled item takes no focus: it goes back to the one that opened the submenu, just before it.
    const to = item.disabled ? (open.previousElementSibling as HTMLElement) : item;
    if (open.contains(document.activeElement)) to.focus();
    open.hidePopover();
  }
  openSub(item);
}

/** Whether the pointer, going from one point to the next, is heading for the submenu (the safe triangle). */
function heading(from: Point, to: Point, list: Element, sub: Element): boolean {
  const own = list.getBoundingClientRect();
  const box = sub.getBoundingClientRect();
  const sideways = box.left >= own.right - 8 || box.right <= own.left + 8;
  let a: Point;
  let b: Point;
  if (sideways) {
    const x = box.left >= own.right - 8 ? box.left : box.right;
    a = { x, y: box.top - 8 };
    b = { x, y: box.bottom + 8 };
  } else {
    const y = box.top >= from.y ? box.top : box.bottom;
    a = { x: box.left - 8, y };
    b = { x: box.right + 8, y };
  }
  const turn = (p: Point, q: Point): number => (q.x - p.x) * (to.y - p.y) - (q.y - p.y) * (to.x - p.x);
  const turns = [turn(from, a), turn(a, b), turn(b, from)];
  return turns.every((t) => t >= 0) || turns.every((t) => t <= 0);
}

function List({ id, label, items, done, onOpen, onShown, back }: ListProps) {
  const resting = useRef<number>(undefined);
  const last = useRef<Point>(undefined);
  useEffect(() => () => clearTimeout(resting.current), []);

  const toggled = (event: ToggleEvent<HTMLDivElement>): void => {
    // A submenu's own opening also arrives here.
    if (event.target !== event.currentTarget) return;
    const open = event.newState === "open";
    if (!open) clearTimeout(resting.current);
    onShown?.(open);
    if (open) onOpen?.(event.currentTarget);
  };

  const hover = (event: PointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === "touch") return;
    const list = event.currentTarget;
    const target = event.target as Element;
    const from = last.current;
    const to = { x: event.clientX, y: event.clientY };
    last.current = to;
    clearTimeout(resting.current);
    // The pointer has arrived in a submenu.
    if (target.closest(".menu") !== list) return;
    const item = target.closest("button");
    if (item === null) return;
    const open = openedIn(list);
    if (open && open !== item.popoverTargetElement && from && heading(from, to, list, open)) {
      resting.current = window.setTimeout(() => settle(list, item), REST);
    } else settle(list, item);
  };

  // A press on a disabled button would drop the focus to the page, and the arrow keys with it.
  const keep = (event: PointerEvent): void => {
    if ((event.target as Element).closest("button:disabled")) event.preventDefault();
  };

  const walk = (event: KeyboardEvent<HTMLDivElement>): void => {
    const list = event.currentTarget;
    const target = event.target as HTMLButtonElement;
    if (target.closest(".menu") !== list) return;
    clearTimeout(resting.current);
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step !== 0) {
      event.preventDefault();
      const all = [...list.querySelectorAll<HTMLElement>(ITEMS)];
      const next = all[(all.indexOf(target) + step + all.length) % all.length];
      openedIn(list)?.hidePopover();
      next?.focus();
    } else if (event.key === "ArrowRight" && target.popoverTargetElement) {
      event.preventDefault();
      const sub = openSub(target);
      if (sub) first(sub)?.focus();
    } else if (back && (event.key === "ArrowLeft" || event.key === "Escape")) {
      event.preventDefault();
      back();
    }
  };

  return (
    <div
      id={id}
      popover="auto"
      role="menu"
      aria-label={label}
      className="menu"
      onKeyDown={walk}
      onPointerDown={keep}
      onPointerMove={hover}
      onToggle={toggled}
    >
      {items.map((item) =>
        item.items ? (
          <Sub key={item.name} name={item.name} items={item.items} disabled={item.disabled} done={done} />
        ) : item.forever ? (
          <Hold
            key={item.name}
            role="menuitem"
            disabled={item.disabled}
            onHeld={() => {
              done();
              item.act();
            }}
          >
            {item.name}
          </Hold>
        ) : (
          <button
            key={item.name}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              done();
              item.act();
            }}
          >
            {item.name}
          </button>
        ),
      )}
    </div>
  );
}

interface SubProps {
  name: string;
  items: readonly MenuItem[];
  disabled: boolean | undefined;
  done: () => void;
}

function Sub({ name, items, disabled, done }: SubProps) {
  const id = useId();
  const item = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);

  const press = (event: MouseEvent<HTMLButtonElement>): void => {
    event.preventDefault();
    const touch = (event.nativeEvent as globalThis.PointerEvent).pointerType === "touch";
    const open = document.getElementById(id);
    // A second tap on the same item goes back. A mouse has already opened it by pointing.
    if (touch && open?.matches(":popover-open")) {
      open.hidePopover();
      return;
    }
    const sub = openSub(event.currentTarget);
    // No pointer pressed it: the keyboard did, so the focus moves in.
    if (sub && event.detail === 0) first(sub)?.focus();
  };

  return (
    <>
      {/* popoverTarget also tells the browser that pressing here must not close the submenu. */}
      <button
        ref={item}
        type="button"
        role="menuitem"
        className="more"
        popoverTarget={id}
        popoverTargetAction="show"
        aria-haspopup="menu"
        aria-expanded={shown}
        disabled={disabled}
        onClick={press}
      >
        {name}
      </button>
      <List
        id={id}
        label={name}
        items={items}
        done={done}
        onShown={setShown}
        back={() => {
          item.current?.focus();
          document.getElementById(id)?.hidePopover();
        }}
      />
    </>
  );
}
