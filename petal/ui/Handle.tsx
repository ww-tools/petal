import { useEffect, useRef } from "react";
import { Menu, type MenuItem } from "./Menu";
import type { useReorder } from "./useReorder";
import "./lists.css";

/** The six dots of something that can be dragged. */
export function GripMark() {
  return (
    <svg width="10" height="16" viewBox="0 0 10 16" fill="currentColor" aria-hidden="true">
      {[2, 8, 14].map((y) => (
        <path key={y} d={`M0 ${y - 1.5}h3v3H0zM7 ${y - 1.5}h3v3H7z`} />
      ))}
    </svg>
  );
}

interface Props {
  /** What useReorder gave for the list the row is in. */
  order: ReturnType<typeof useReorder>;
  /** The row's id. */
  id: string;
  /** Other places the product can send the row, listed after those in this list. */
  places?: readonly MenuItem[];
}

/**
 * The one control that moves a row: pressed, it opens a menu of places; dragged by a mouse, or by a finger once it has
 * rested there, it takes the row along.
 */
export function Handle({ order, id, places = [] }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const { name, at, last, send, onPointerDown, onClick, dragging } = order.handle(id, () =>
    document.querySelector<HTMLElement>(".menu:popover-open")?.hidePopover(),
  );
  const held = useRef(dragging);
  held.current = dragging;

  // A finger's scroll can only be stopped by a listener that is there before it touches, and is not passive.
  useEffect(() => {
    const element = button.current;
    const still = (event: TouchEvent): void => {
      if (held.current() && event.cancelable) event.preventDefault();
    };
    element?.addEventListener("touchmove", still, { passive: false });
    return () => element?.removeEventListener("touchmove", still);
  }, []);

  return (
    <Menu
      name={<GripMark />}
      label={`Move ${name}`}
      className="grip handle"
      button={{
        ref: button,
        onPointerDown,
        onClick,
        // A long press is for dragging, not for the system's menu.
        onContextMenu: (event) => event.preventDefault(),
      }}
      items={[
        { name: "Move to the top", act: () => send(0), disabled: at === 0 },
        { name: "Move up", act: () => send(at - 1), disabled: at === 0 },
        { name: "Move down", act: () => send(at + 1), disabled: at === last },
        ...places,
      ]}
    />
  );
}
