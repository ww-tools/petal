import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { useRun } from "./useRun";
import "./feedback.css";

/** How long to hold, in milliseconds. A pause for safety, so it stays when less motion is asked for. */
const HOLD = 1000;

/** How long a second press is waited for, after a click that could not be held. */
const ARMED = 10_000;

type State = "idle" | "holding" | "hint" | "armed";

/** A button for what cannot be taken back: it acts only after being held, by mouse, finger, Enter or Space. */
export function Hold({
  onHeld,
  disabled,
  role,
  verb = "delete",
  children,
}: {
  onHeld: () => unknown;
  /** For a place that needs one, such as a menu. */
  role?: "menuitem";
  disabled?: boolean;
  /** What holding does, as it follows "to", in lower case: "start", "keep it". */
  verb?: string;
  children: ReactNode;
}) {
  const id = useId();
  const words = { holding: "Keep holding", hint: `Hold to ${verb}`, armed: `Press again to ${verb}` };
  const [busy, run] = useRun();
  const [state, setState] = useState<State>("idle");
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const holding = useRef(false);
  const held = useRef(false);
  /** When a click without holding armed the button. Kept apart from `state`, which such a click may pass through. */
  const armedAt = useRef(0);
  const latest = useRef(onHeld);
  latest.current = onHeld;

  const show = (next: State, back?: number): void => {
    clearTimeout(timer.current);
    holding.current = false;
    setState(next);
    if (back) timer.current = setTimeout(() => show("idle"), back);
  };
  const act = (): void => {
    held.current = true;
    armedAt.current = 0;
    show("idle");
    void run(() => latest.current());
  };
  const start = (): void => {
    held.current = false;
    if (busy || holding.current) return;
    show("holding");
    holding.current = true;
    timer.current = setTimeout(act, HOLD);
  };
  const cancel = (): void => {
    if (holding.current) show("idle");
  };

  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (disabled) show("idle");
  });
  useEffect(() => {
    if (state !== "holding") return;
    const scrolled = (event: Event): void => {
      if (event.target instanceof Node && event.target.contains(button.current)) show("idle");
    };
    addEventListener("scroll", scrolled, { capture: true, passive: true });
    return () => removeEventListener("scroll", scrolled, { capture: true });
  });

  const key = (event: KeyboardEvent): boolean => event.key === "Enter" || event.key === " ";
  const down = (event: KeyboardEvent): void => {
    if (event.key === "Escape") cancel();
    if (!key(event)) return;
    // Without this the key would also click the button.
    event.preventDefault();
    if (!event.repeat) start();
  };
  const up = (event: KeyboardEvent): void => {
    if (!key(event)) return;
    event.preventDefault();
    cancel();
  };
  const move = (event: PointerEvent): void => {
    // A finger that slides off sends no "leave", so the place is compared.
    const box = event.currentTarget.getBoundingClientRect();
    const { clientX: x, clientY: y } = event;
    if (x < box.left || x > box.right || y < box.top || y > box.bottom) cancel();
  };
  const click = (event: MouseEvent): void => {
    if (busy) return;
    // A screen reader and the like click without holding anything (detail is 0). They press twice instead.
    if (event.detail === 0) {
      const since = Date.now() - armedAt.current;
      if (since > ARMED) {
        armedAt.current = Date.now();
        show("armed", ARMED);
      } else if (since > 500) act();
      else show("armed", ARMED - since);
    } else if (!held.current) {
      armedAt.current = 0;
      show("hint", 3000);
    }
  };

  return (
    <span className="hold-box">
      <button
        ref={button}
        type="button"
        role={role}
        className="button second hold"
        style={{ "--hold": `${HOLD}ms` } as CSSProperties}
        data-state={state}
        aria-busy={busy}
        aria-describedby={`${id}-how`}
        disabled={disabled}
        onPointerDown={(event) => {
          if (event.button === 0 && event.isPrimary) start();
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onPointerLeave={cancel}
        onPointerMove={move}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={down}
        onKeyUp={up}
        onBlur={() => {
          armedAt.current = 0;
          show("idle");
        }}
        onClick={click}
      >
        <span className="hold-fill" aria-hidden="true" />
        {/* All the words share one place, so the button never changes size under the finger. */}
        <span className="hold-words">
          <span data-shown={state === "idle"}>{children}</span>
          {Object.entries(words).map(([name, text]) => (
            <span key={name} data-shown={state === name}>
              {text}
            </span>
          ))}
        </span>
      </button>
      <span id={`${id}-how`} className="unseen">
        Hold for one second to {verb}.
      </span>
      <span className="unseen" role="status">
        {state === "idle" ? "" : words[state]}
      </span>
    </span>
  );
}
