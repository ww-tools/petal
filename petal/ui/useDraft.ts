import { useState } from "react";

function read(key: string): string {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

/**
 * Words being written, kept in this browser so that a reload or leaving the page does not lose them. `name` says what
 * they are for, such as `reply:${thread.id}`. Set "" once they are sent. Where the browser keeps nothing, they are held
 * only while the page is open.
 */
export function useDraft(name: string): [words: string, set: (words: string) => void] {
  const key = `draft:${name}`;
  const [kept, setKept] = useState(() => ({ key, words: read(key) }));
  // Another name: its own words, from the first time they are drawn.
  const now = kept.key === key ? kept : { key, words: read(key) };
  if (now !== kept) setKept(now);
  const set = (words: string): void => {
    try {
      if (words) localStorage.setItem(key, words);
      else localStorage.removeItem(key);
    } catch {
      // Full or switched off: the words stay on the page.
    }
    setKept({ key, words });
  };
  return [now.words, set];
}
