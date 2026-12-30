import { type ReactNode, useEffect, useState } from "react";
import "./ui.css";

interface Props {
  /** What to know. The words carry it, not the color. */
  children: ReactNode;
  /** For one that appears after an action: a screen reader says it. */
  live?: boolean;
}

/** It worked, but for a detail, such as "Saved, but 2 rows had no date." */
export function Warning({ children, live }: Props) {
  // A screen reader says what appears in a live region, not what one arrives with: so the region comes first.
  const [there, setThere] = useState(!live);
  useEffect(() => setThere(true), []);
  return (
    <p className="warning warn" role={live ? "status" : undefined}>
      {there && (
        <>
          <span className="warning-dot" aria-hidden="true" />
          <span className="warning-words">{children}</span>
        </>
      )}
    </p>
  );
}
