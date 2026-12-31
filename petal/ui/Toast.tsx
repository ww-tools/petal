import { type FocusEvent, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal, flushSync } from "react-dom";
import { move } from "./motion";
import "./feedback.css";

interface Message {
  id: number;
  text: string;
  kind: "done" | "problem";
}

/** Newest first. */
let messages: readonly Message[] = [];
let count = 0;
const listeners = new Set<() => void>();
const change = (next: readonly Message[]): void => {
  messages = next;
  for (const tell of listeners) tell();
};
const close = (id: number): void => change(messages.filter((m) => m.id !== id));
const listen = (tell: () => void): (() => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};

/** A short message in the corner. News goes away by itself; a problem stays until it is closed. */
export function toast(text: string, kind: Message["kind"] = "done"): void {
  const message = { id: ++count, text, kind };
  // A moment later: a dialog that opens or closes at the same time has then taken the messages along,
  // and a screen reader hears what is added where they now are.
  setTimeout(() => change([message, ...messages]), 100);
}

/** The open modal dialogs. Only what is inside the last one can be pressed, so the messages go there. */
let dialogs: readonly HTMLDialogElement[] = [];
const moves = new Set<() => void>();
const cover = (next: readonly HTMLDialogElement[]): void => {
  dialogs = next;
  for (const tell of moves) tell();
};

/** For Dialog, once its dialog is open: the messages move into it until what this returns is called. */
export function takeMessages(dialog: HTMLDialogElement): () => void {
  const giveBack = (): void => {
    dialog.removeEventListener("close", closed);
    if (dialogs.includes(dialog)) cover(dialogs.filter((d) => d !== dialog));
  };
  // Escape closes a dialog before React hears of it. A late "close" of an earlier opening is not this one.
  const closed = (): void => {
    if (!dialog.open) giveBack();
  };
  dialog.addEventListener("close", closed);
  cover([...dialogs, dialog]);
  return giveBack;
}

/** How far each older message peeks out of the pile, and the space between them when spread out. */
const STEP = 8;

interface ItemProps {
  message: Message;
  /** Spread out: nothing goes away while the person is reading. */
  open: boolean;
  behind: number;
  bottom: number;
  height: number | undefined;
  onHeight: (id: number, height: number) => void;
  /** `presses` is the click's `detail`: 0 from the keyboard. */
  onClose: (id: number, presses: number) => void;
}

function Item({ message, open, behind, bottom, height, onHeight, onClose }: ItemProps) {
  const { id, kind, text } = message;
  const box = useRef<HTMLDivElement>(null);
  const inside = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const content = inside.current;
    if (!content) return;
    // The border adds 2.
    const measure = (): void => onHeight(id, content.offsetHeight + 2);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(content);
    return () => watch.disconnect();
  }, [id, onHeight]);
  useLayoutEffect(() => {
    const rise = [
      { opacity: 0, translate: "0 12px" },
      { opacity: 1, translate: "0 0" },
    ];
    if (box.current) void move(box.current, rise);
  }, []);
  useEffect(() => {
    if (kind !== "done" || open) return;
    const timer = setTimeout(() => close(id), 5000);
    return () => clearTimeout(timer);
  }, [id, kind, open]);
  const depth = open ? 0 : Math.min(behind, 2);
  return (
    <div
      ref={box}
      className="toast"
      data-behind={!open && behind > 0}
      data-gone={!open && behind > 2}
      style={{ bottom, height, zIndex: 1000 - behind, scale: `${1 - depth * 0.05} 1` }}
    >
      <div ref={inside} className="toast-in">
        <span className={kind === "problem" ? "needs" : undefined}>{text}</span>
        <button type="button" className="button bare" onClick={(e) => onClose(id, e.detail)}>
          Close
        </button>
      </div>
    </div>
  );
}

/** Where the messages appear, in a pile that spreads out on pointing, focus or a tap. A product has it once, at its root. */
export function Toasts() {
  const shown = useSyncExternalStore(listen, () => messages);
  const box = useRef<HTMLDivElement>(null);
  const home = useRef<HTMLDivElement>(null);
  // The messages are drawn into one element that is moved, so none of them starts afresh.
  const [host] = useState(() => {
    const element = document.createElement("div");
    element.style.display = "contents";
    return element;
  });
  const [heights, setHeights] = useState<Record<number, number>>({});
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tapped, setTapped] = useState(false);
  /** The pile's height when a mouse pressed Close: until the pointer leaves, it gets no lower than this. */
  const [kept, setKept] = useState(0);
  const cameFrom = useRef<HTMLElement | null>(null);
  const touched = useRef(false);
  const open = hovered || focused || tapped;
  const newest = shown[0]?.id;

  const [onHeight] = useState(
    () => (id: number, height: number) => setHeights((all) => (all[id] === height ? all : { ...all, [id]: height })),
  );

  // Open from the start, so that screen readers hear what is added. Moving closes it, so it is opened again.
  useLayoutEffect(() => {
    const place = (): void => {
      const to = dialogs.at(-1) ?? home.current;
      if (!to || host.parentNode === to) return;
      to.append(host);
      box.current?.showPopover();
      // The pointer and the focus did not come along.
      setHovered(false);
      setFocused(false);
      setTapped(false);
      setKept(0);
    };
    moves.add(place);
    place();
    return () => {
      moves.delete(place);
      host.remove();
    };
  }, [host]);
  useEffect(() => {
    if (shown.length > 0) return;
    setHovered(false);
    setFocused(false);
    setTapped(false);
    setHeights({});
    setKept(0);
  }, [shown]);
  useEffect(() => {
    if (!tapped) return;
    const elsewhere = (event: Event): void => {
      if (!box.current?.contains(event.target as Node)) setTapped(false);
    };
    document.addEventListener("pointerdown", elsewhere);
    return () => document.removeEventListener("pointerdown", elsewhere);
  }, [tapped]);

  const closeByHand = (id: number, presses: number): void => {
    const buttons = (): HTMLButtonElement[] => [...(box.current?.querySelectorAll("button") ?? [])];
    const at = buttons().indexOf(document.activeElement as HTMLButtonElement);
    flushSync(() => {
      // Else the pile shrinks from under a resting pointer and folds.
      if (presses > 0 && !touched.current) setKept(height);
      close(id);
    });
    // The focused button is gone: on to the next message, or back to where the person was.
    if (at < 0) return;
    const next = buttons()[at] ?? buttons().at(-1);
    if (next) next.focus();
    else leave();
  };
  /** The last message is closed: back to where the person was, unless that is behind an open dialog. */
  const leave = (): void => {
    const dialog = box.current?.closest("dialog");
    const from = cameFrom.current;
    if (!dialog || dialog.contains(from)) from?.focus();
    else (dialog.querySelector<HTMLElement>("input, select, textarea, button, a[href]") ?? dialog).focus();
  };
  const focus = (event: FocusEvent): void => {
    const from = event.relatedTarget as HTMLElement | null;
    if (from && !event.currentTarget.contains(from)) cameFrom.current = from;
    if (event.target.matches(":focus-visible")) setFocused(true);
  };

  const front = heights[newest ?? 0] ?? 46;
  let above = 0;
  const places = shown.map((m, i) => {
    const height = open ? (heights[m.id] ?? front) : front;
    const bottom = open ? above : Math.min(i, 2) * STEP;
    above += height + STEP;
    return { height, bottom };
  });
  const height = places.reduce((most, p) => Math.max(most, p.bottom + p.height), kept);

  const pile = (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the keyboard spreads the pile by focusing a Close button.
    <div
      ref={box}
      popover="manual"
      className="toasts"
      role="status"
      aria-atomic="false"
      data-open={open}
      onPointerEnter={(e) => e.pointerType !== "touch" && setHovered(true)}
      onPointerLeave={() => {
        setHovered(false);
        setKept(0);
      }}
      onPointerDown={(e) => {
        touched.current = e.pointerType !== "mouse";
      }}
      onClick={(e) => {
        if (touched.current && !(e.target as Element).closest("button")) setTapped(true);
      }}
      onFocus={focus}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
    >
      <div className="toast-pile" style={{ height }}>
        {shown.map((m, i) => (
          <Item
            key={m.id}
            message={m}
            open={open}
            behind={i}
            bottom={places[i]?.bottom ?? 0}
            height={places[i]?.height}
            onHeight={onHeight}
            onClose={closeByHand}
          />
        ))}
      </div>
    </div>
  );
  return <div ref={home}>{createPortal(pile, host)}</div>;
}
