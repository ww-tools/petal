export interface Place {
  /** Counted from the right, so that 9 to 10 keeps the ones where they are. */
  key: number;
  now: string;
  /** What stood there before, when that was something else. */
  old: string | undefined;
}

/** The characters of a changed number, each with what it takes the place of. */
export function places(before: string, now: string): Place[] {
  const old = [...before].reverse();
  return [...now]
    .reverse()
    .map((char, key) => ({ key, now: char, old: old[key] === char ? undefined : (old[key] ?? "") }))
    .reverse();
}
