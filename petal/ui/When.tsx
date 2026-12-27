import type { ReactNode } from "react";
import { Button } from "./Button";
import { Skeleton } from "./Skeleton";

interface Props<T> {
  /** `undefined` until it has been fetched. */
  data: T | undefined;
  /** Why fetching failed, and what to do. */
  error?: Error | string | null;
  /** With it, the error comes with "Try again". */
  onRetry?: () => unknown;
  /** The shape of what is coming, for the skeleton. */
  rows: number;
  height?: number;
  children: (data: T) => ReactNode;
}

/** The skeleton, the error or the data. Data that is there stays when fetching it anew fails. */
export function When<T>({ data, error, onRetry, rows, height, children }: Props<T>) {
  if (!error) return data === undefined ? <Skeleton rows={rows} height={height} /> : children(data);
  return (
    <div className="stack">
      <div className="across">
        <p className="needs" role="alert">
          {error instanceof Error ? error.message : error}
        </p>
        {onRetry && <Button onPress={onRetry}>Try again</Button>}
      </div>
      {data !== undefined && children(data)}
    </div>
  );
}
