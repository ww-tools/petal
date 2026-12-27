import { duration, useSeconds } from "./useSeconds";
import "./ui.css";

/**
 * Ruled lines where the rows will be, while they are being fetched. After one second the first one says for how long,
 * in the same space.
 */
export function Skeleton({ rows, height = 44 }: { rows: number; height?: number }) {
  const seconds = useSeconds();
  return (
    <div className="skeleton" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={String(i)} style={{ height }}>
          {i === 0 && seconds >= 1 ? (
            <p className="small soft">
              Fetching it
              {/* Not read out again every second. */}
              <time aria-hidden="true">, {duration(seconds)}</time>
            </p>
          ) : (
            <span style={{ width: `${72 - ((i * 17) % 40)}%` }} />
          )}
        </div>
      ))}
    </div>
  );
}
