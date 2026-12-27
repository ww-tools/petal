import type { ReactNode } from "react";
import "./ui.css";

/** Nothing here yet: says so, with the button that fills it. Never shown while loading. */
export function Empty({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div className="stack empty">
      <p className="soft">{text}</p>
      {children}
    </div>
  );
}
