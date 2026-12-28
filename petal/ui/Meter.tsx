import "./waiting.css";

interface Props {
  /** What the share is of, such as "Games won". */
  label: string;
  /** The share, from 0 to 1. */
  value: number;
  /** How the number is written. Without it, a whole percentage. */
  words?: (share: number) => string;
  /** Shows the label above. */
  named?: boolean;
}

/** A whole percentage that never says none or all of what is only nearly that. */
function percent(share: number): string {
  if (share > 0 && share < 0.005) return "under 1\u00a0%";
  const whole = Math.round(share * 100);
  return `${share < 1 ? Math.min(whole, 99) : whole}\u00a0%`;
}

/** A share that is a result, such as of games won: a still line with its number beside it. */
export function Meter({ label, value, words = percent, named }: Props) {
  const share = typeof value === "number" && !Number.isNaN(value) ? Math.max(0, Math.min(value, 1)) : undefined;
  const shown = share === undefined ? "unknown" : words(share);
  return (
    // biome-ignore lint/a11y/useSemanticElements: <meter> is drawn by each browser in its own colors
    <span
      className="meter"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      // Left out when unknown: any number would be a wrong one.
      aria-valuenow={share === undefined ? undefined : Math.round(share * 1000) / 10}
      aria-valuetext={shown}
    >
      {named && (
        <span className="meter-name" aria-hidden="true">
          {label}
        </span>
      )}
      <span className="working-line">
        <span className="working-fill" style={{ width: `${(share ?? 0) * 100}%` }} />
      </span>
      <span className="meter-words figures" aria-hidden="true">
        {shown}
      </span>
    </span>
  );
}
