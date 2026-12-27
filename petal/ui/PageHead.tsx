import type { ReactNode } from "react";

/** The top of a page: its name, and at the far side what can be done with all of it. */
export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="head">
      <h1>{title}</h1>
      {children && <div className="across">{children}</div>}
    </header>
  );
}
