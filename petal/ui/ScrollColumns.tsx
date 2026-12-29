import {
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { toStart } from "./BackToTop";
import { useMatches } from "./scroller";
import "./top.css";

interface ColumnItem {
  id: string;
  name: string;
  children: ReactNode;
  /** How many there are, shown after the name. It is no part of the list's name. */
  count?: number;
  /** How wide this list is beside the others: 2 takes twice the room of 1, the usual. */
  share?: number;
  /** Something was dropped on this list. Giving it makes the list a place to drop on. */
  onDrop?: (event: DragEvent<HTMLDivElement>) => void;
  /** Whether what is dragged may land here; without it, anything may. While dragging only `types` can be read. */
  accepts?: (data: DataTransfer) => boolean;
}

interface Props {
  /** What the lists are together, for screen readers. */
  label: string;
  columns: readonly ColumnItem[];
  /** Added to Petal's own on the outer section, to place or adjust it. */
  className?: string;
  /** The narrowest a list beside others gets, in rem. Without it, 14. */
  narrowest?: number;
  /** Lists that do not fit at their narrowest stay side by side and scroll sideways, instead of wrapping. */
  sideways?: boolean;
  /** Beside each other, all lists reach from where they begin to the bottom of the window. */
  fill?: boolean;
  /** A thin line at the edge of a list beyond which more rows lie. */
  edges?: boolean;
}

/**
 * Lists side by side, as on a board, each scrolling by itself with its name in sight. In a narrow window they follow
 * one another, the page scrolls, and the name of the list being read stays under the top bar. A product with a sticky
 * line of its own under the bar sets its height in `--columns-under`, on `className`.
 */
export function ScrollColumns({ label, columns, className, narrowest, sideways, fill, edges }: Props) {
  const beside = useMatches("(min-width: 701px)");
  const strip = useRef<HTMLElement>(null);
  const shared = sideways || narrowest !== undefined || columns.some((column) => column.share !== undefined);

  useLayoutEffect(() => {
    const section = strip.current;
    if (!section || !beside || !(fill || sideways)) return;
    const measure = (): void => {
      // Only a strip that is too narrow scrolls.
      section.toggleAttribute("data-over", !!sideways && section.scrollWidth > section.clientWidth + 1);
      // A strip that scrolls is what its names stick to, not the page: they are told how far it is down the window.
      section.style.setProperty("--columns-at", `${section.getBoundingClientRect().top}px`);
      if (!fill) return;
      // Where it begins on the page, however far that is scrolled, and the room its own scroll bar takes.
      const top = section.getBoundingClientRect().top + window.scrollY + section.offsetHeight - section.clientHeight;
      section.style.setProperty("--columns-top", `${top}px`);
    };
    measure();
    // What is above it can grow, which moves where it begins.
    const sizes = new ResizeObserver(measure);
    sizes.observe(document.body);
    sizes.observe(section);
    window.addEventListener("resize", measure);
    if (sideways) document.addEventListener("scroll", measure, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", measure, { capture: true });
      sizes.disconnect();
      window.removeEventListener("resize", measure);
      section.removeAttribute("data-over");
      section.style.removeProperty("--columns-top");
      section.style.removeProperty("--columns-at");
    };
  });

  return (
    <section
      ref={strip}
      className={className ? `columns ${className}` : "columns"}
      aria-label={label}
      data-shared={shared || undefined}
      data-sideways={sideways || undefined}
      data-fill={fill || undefined}
      data-edges={edges || undefined}
      style={narrowest === undefined ? undefined : ({ "--column-narrowest": `${narrowest}rem` } as CSSProperties)}
    >
      {columns.map((column) => (
        <Column key={column.id} column={column} beside={beside} edges={!!edges} />
      ))}
    </section>
  );
}

function Column({ column, beside, edges }: { column: ColumnItem; beside: boolean; edges: boolean }) {
  const id = useId();
  const list = useRef<HTMLElement>(null);
  const over = useDrop(column);
  const { name, count, share } = column;

  useEffect(() => {
    const box = list.current;
    if (!box || !beside || !edges) return;
    const stop = watch(box, () => {
      box.toggleAttribute("data-above", box.scrollTop >= 1);
      box.toggleAttribute("data-below", box.scrollTop + box.clientHeight < box.scrollHeight - 1);
    });
    return () => {
      stop();
      box.removeAttribute("data-above");
      box.removeAttribute("data-below");
    };
  }, [beside, edges]);

  return (
    <div
      className="column"
      style={share === undefined ? undefined : ({ "--column-share": share } as CSSProperties)}
      {...over}
    >
      <h3 id={count === undefined ? id : undefined}>
        {count === undefined ? (
          name
        ) : (
          <>
            {/* The space does not break, so that the count never stands on a line alone. */}
            <span id={id}>{name}</span>
            {"\u00a0"}
            <span className="column-count soft figures">{count}</span>
          </>
        )}
      </h3>
      {/* The keyboard has to reach what scrolls. */}
      <section ref={list} className="column-body" aria-labelledby={id} tabIndex={beside ? 0 : undefined}>
        {column.children}
      </section>
      {beside && <ColumnToTop name={name} list={list} />}
    </div>
  );
}

/** Calls `measure` now, and again whenever the box is scrolled or it or what is in it changes size. */
function watch(box: HTMLElement, measure: () => void): () => void {
  let frame = 0;
  const soon = (): void => {
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      measure();
    });
  };
  const sizes = new ResizeObserver(soon);
  const observe = (): void => {
    sizes.observe(box);
    for (const child of box.children) sizes.observe(child);
  };
  const changes = new MutationObserver(() => {
    observe();
    soon();
  });
  observe();
  changes.observe(box, { childList: true, subtree: true, characterData: true });
  box.addEventListener("scroll", soon, { passive: true });
  measure();
  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    changes.disconnect();
    box.removeEventListener("scroll", soon);
  };
}

/**
 * The way back to the top of one list, on a line of its own under it: among cards that can be dragged no free place
 * is left to float a button on. A list longer than twice its height has the line, which keeps its room while the
 * button is out of sight, so that nothing moves when it comes.
 */
function ColumnToTop({ name, list }: { name: string; list: RefObject<HTMLElement | null> }) {
  const line = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const box = list.current;
    const room = line.current;
    const self = button.current;
    if (!box || !room || !self) return;
    return watch(box, () => {
      // Measured with the line there, and the height the list would have without it.
      room.hidden = false;
      room.hidden = box.scrollHeight <= 2 * (box.clientHeight + room.offsetHeight);
      self.style.visibility = box.scrollTop > box.clientHeight ? "visible" : "hidden";
    });
  }, [list]);

  return (
    <div ref={line} className="column-top" hidden>
      <button
        ref={button}
        type="button"
        className="button bare"
        style={{ visibility: "hidden" }}
        aria-label={`Back to top of ${name}`}
        onClick={() => list.current && toStart(list.current)}
      >
        <span aria-hidden="true">↑</span> Back to top
      </button>
    </div>
  );
}

/** What makes a list a place to drop on, and marks it while something that may land there is over it. */
function useDrop({ onDrop, accepts }: ColumnItem) {
  const [marked, setMarked] = useState(false);
  // Going from one card to the next enters before it leaves: only the last leaving counts.
  const depth = useRef(0);
  const place = useRef<HTMLElement | null>(null);
  const clear = (): void => {
    depth.current = 0;
    setMarked(false);
  };

  useEffect(() => {
    if (!marked) return;
    const end = (): void => {
      depth.current = 0;
      setMarked(false);
    };
    // A card taken out while it is dragged over never says that it was left.
    const elsewhere = (event: Event): void => {
      if (!place.current?.contains(event.target as Node)) end();
    };
    document.addEventListener("dragover", elsewhere, true);
    document.addEventListener("dragend", end, true);
    document.addEventListener("drop", end, true);
    return () => {
      document.removeEventListener("dragover", elsewhere, true);
      document.removeEventListener("dragend", end, true);
      document.removeEventListener("drop", end, true);
    };
  }, [marked]);

  if (!onDrop) return {};
  const may = (event: DragEvent): boolean => accepts?.(event.dataTransfer) ?? true;
  return {
    "data-drop": marked ? "" : undefined,
    onDragEnter: (event: DragEvent<HTMLDivElement>): void => {
      depth.current += 1;
      place.current = event.currentTarget;
      if (!may(event)) return;
      event.preventDefault();
      setMarked(true);
    },
    onDragOver: (event: DragEvent<HTMLDivElement>): void => {
      if (!may(event)) return;
      event.preventDefault();
      place.current = event.currentTarget;
      depth.current ||= 1;
      setMarked(true);
    },
    onDragLeave: (): void => {
      depth.current -= 1;
      if (depth.current <= 0) clear();
    },
    onDrop: (event: DragEvent<HTMLDivElement>): void => {
      clear();
      if (!may(event)) return;
      event.preventDefault();
      onDrop(event);
    },
  };
}
