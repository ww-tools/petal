import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { move, still } from "./motion";
import "./effects.css";

/** The last letter starts this late at the most, however long the text, so that nobody waits for it. */
const SPREAD = 160;
const LETTER = 80;

interface Props {
  /** What the check came to, or nothing while it is still being checked. */
  result: string | undefined;
  /** What is shown meanwhile, such as "Checking your answer". */
  checking: string;
}

/** A result that was being checked appears letter by letter. One that was there from the start just stands there. */
export function Reveal({ result, checking }: Props) {
  const [shown, setShown] = useState({ result, arriving: false });
  if (shown.result !== result) setShown({ result, arriving: result !== undefined && !still() });
  const letters = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (!shown.arriving) return;
    const all = [...(letters.current?.querySelectorAll("[data-letter]") ?? [])];
    const step = Math.min(30, SPREAD / Math.max(1, all.length - 1));
    all.forEach((letter, i) => void move(letter, [{ opacity: 0 }, { opacity: 1 }], LETTER, i * step));
  }, [shown]);
  // Then it is plain text again, to select and copy like any other.
  useEffect(() => {
    if (!shown.arriving) return;
    const timer = setTimeout(() => setShown((last) => ({ ...last, arriving: false })), SPREAD + LETTER);
    return () => clearTimeout(timer);
  }, [shown]);

  const words = (shown.result ?? "").split(/(\s+)/);
  return (
    <p className="reveal" aria-live="polite">
      {shown.result === undefined ? (
        <span className="soft">{checking}</span>
      ) : shown.arriving ? (
        <>
          <span className="unseen">{shown.result}</span>
          <span ref={letters} aria-hidden="true">
            {words.map((word, w) =>
              /^\s*$/.test(word) ? (
                word
              ) : (
                // biome-ignore lint/suspicious/noArrayIndexKey: the words of one text never change places
                <span key={w} className="reveal-word">
                  {[...word].map((letter, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: as above
                    <span key={i} data-letter>
                      {letter}
                    </span>
                  ))}
                </span>
              ),
            )}
          </span>
        </>
      ) : (
        shown.result
      )}
    </p>
  );
}
