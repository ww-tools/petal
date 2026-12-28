import type { ReactNode } from "react";

interface Props {
  title: string;
  /** A count or one short fact, shown beside the title and not part of the page's name. */
  note?: ReactNode;
  children?: ReactNode;
}

/** The top of a page: its name, and at the far side what can be done with all of it. */
export function PageHead({ title, note, children }: Props) {
  // false too, which is what `count > 1 && "…"` gives. A 0 is a note.
  const noted = note != null && note !== false && note !== "";
  return (
    <header className="head">
      {noted ? (
        <div className="head-title">
          <h1>{title}</h1>
          <p className="soft small">{note}</p>
        </div>
      ) : (
        <h1>{title}</h1>
      )}
      {children && <div className="across">{children}</div>}
    </header>
  );
}
