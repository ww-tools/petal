import type { ReactNode } from "react";
import "./overlays.css";

interface Props {
  swapped: boolean;
  /** The icon before and after. */
  icons: readonly [ReactNode, ReactNode];
  /** What the control is called with each icon. */
  names: readonly [string, string];
}

/** Two icons in one place that cross-fade. It names the control around it, so give that no label of its own. */
export function IconSwap({ swapped, icons, names }: Props) {
  return (
    <span className="icon-swap">
      <span aria-hidden="true" data-off={swapped || undefined}>
        {icons[0]}
      </span>
      <span aria-hidden="true" data-off={!swapped || undefined}>
        {icons[1]}
      </span>
      <span className="unseen">{names[swapped ? 1 : 0]}</span>
    </span>
  );
}
