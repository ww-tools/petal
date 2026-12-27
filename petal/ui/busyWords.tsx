import type { ReactNode } from "react";
import { duration, useSeconds } from "./useSeconds";
import "./busy.css";

/**
 * The words of a button that may be busy. After one second they give way to the time passed and a moving line, in
 * the same space: the words stay where they are, unseen, and so keep the size and the button's name.
 */
export function Busy({ busy, children }: { busy: boolean; children: ReactNode }) {
  const seconds = useSeconds(busy);
  const late = busy && seconds >= 1;
  return (
    <>
      <span className="busy-words" data-late={late || undefined}>
        {children}
      </span>
      {late && (
        <span className="busy-time" aria-hidden="true">
          <span className="figures">{duration(seconds)}</span>
          <span className="busy-line" />
        </span>
      )}
    </>
  );
}
