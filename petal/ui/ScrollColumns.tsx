import { type ReactNode, useId } from "react";
import { BackToTop } from "./BackToTop";
import { useMatches } from "./scroller";
import "./top.css";

interface Props {
  /** What the lists are together, for screen readers. */
  label: string;
  columns: readonly { id: string; name: string; children: ReactNode }[];
}

/**
 * Lists side by side, as on a board, each scrolling by itself with its name in sight. In a narrow window they follow
 * one another, the page scrolls, and the name of the list being read stays under the top bar.
 */
export function ScrollColumns({ label, columns }: Props) {
  const id = useId();
  const beside = useMatches("(min-width: 701px)");
  return (
    <section className="columns" aria-label={label}>
      {columns.map((column) => (
        <div key={column.id} className="column">
          <h3 id={`${id}-${column.id}`}>{column.name}</h3>
          {/* The keyboard has to reach what scrolls. */}
          <section className="column-body" aria-labelledby={`${id}-${column.id}`} tabIndex={beside ? 0 : undefined}>
            {column.children}
            {beside && <BackToTop />}
          </section>
        </div>
      ))}
    </section>
  );
}
