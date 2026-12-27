import type { ReactNode } from "react";
import { duration, useSeconds } from "./useSeconds";
import "./busy.css";
import "./waiting.css";

interface Props {
  /** What is running, such as "Copying the photos". */
  what: string;
  /** When it began, as a time in ms. Without it, the time counts from when this appears. */
  since?: number;
  /** How many seconds it usually takes, when that is known. */
  usual?: number;
  /** How much is done, from 0 to 1, when that is known. */
  progress?: number;
  /** Such as the step it is at. */
  detail?: ReactNode;
}

/** Without progress, a line filled by the time alone stops here: only the end of the work fills it. */
const ALMOST = 0.95;

/** Something that runs: what, for how long, and a line that fills when there is something to go by, else moves. */
export function Working({ what, since, usual, progress, detail }: Props) {
  const seconds = useSeconds(true, since);
  const part = progress ?? (usual ? Math.min(seconds / usual, ALMOST) : undefined);
  const percent = part === undefined ? undefined : Math.round(Math.max(0, Math.min(part, 1)) * 100);
  return (
    <div className="working">
      <div className="working-head">
        <span role="status">{what}</span>
        <span className="small soft figures">
          {duration(seconds)}
          {usual ? ` of about ${duration(usual).replace(/ 0 s$/, "")}` : ""}
        </span>
      </div>
      <span
        className="working-line"
        role="progressbar"
        aria-label={what}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        {percent === undefined ? (
          <span className="moving-line" />
        ) : (
          <span className="working-fill" style={{ width: `${percent}%` }} />
        )}
      </span>
      {detail && <div className="small soft">{detail}</div>}
    </div>
  );
}
