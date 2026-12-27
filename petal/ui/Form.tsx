import { type FormEvent, type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import { Busy } from "./busyWords";
import "./feedback.css";
import "./forms.css";

interface Props {
  /** Names the form for a screen reader, where no heading around it does. */
  label?: string;
  /** The words on the button that sends it: what it does. */
  send: ReactNode;
  /** A refusal is a thrown Error, or a returned string, and its words are shown in the form. */
  onSend: () => unknown;
  /** "second" where the page's main button is another one. */
  kind?: "main" | "second";
  children: ReactNode;
}

/** Fields and the button that sends them. Enter sends too, without loading a page, and never twice at once. */
export function Form({ label, send, onSend, kind = "main", children }: Props) {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState("");

  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    // A form in a dialog opened from this one is not this one.
    event.stopPropagation();
    if (running.current) return;
    running.current = true;
    setRefusal("");
    try {
      let result = onSend();
      if (result instanceof Promise) {
        setBusy(true);
        result = await result;
      }
      if (typeof result === "string") setRefusal(result);
    } catch (problem) {
      setRefusal(problem instanceof Error ? problem.message : "That did not work. Please try again.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  };

  const key = (event: KeyboardEvent<HTMLFormElement>): void => {
    if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey) || event.defaultPrevented) return;
    if (!(event.target instanceof HTMLTextAreaElement)) return;
    event.preventDefault();
    event.currentTarget.requestSubmit();
  };

  return (
    <form className="form" aria-label={label} noValidate onSubmit={submit} onKeyDown={key}>
      {children}
      <p className="needs form-refusal" role="alert">
        {refusal}
      </p>
      <div>
        <button type="submit" className={`button ${kind}`} aria-busy={busy} aria-disabled={busy || undefined}>
          <Busy busy={busy}>{send}</Busy>
        </button>
      </div>
    </form>
  );
}
