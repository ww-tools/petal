import "./ui.css";

/** Ruled lines where the rows will be, while they are being fetched. */
export function Skeleton({ rows, height = 44 }: { rows: number; height?: number }) {
  return (
    <div className="skeleton" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={String(i)} style={{ height }}>
          <span style={{ width: `${72 - ((i * 17) % 40)}%` }} />
        </div>
      ))}
    </div>
  );
}
