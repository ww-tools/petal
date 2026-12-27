import { useSyncExternalStore } from "react";

/** The choices for how every page looks. Each is an attribute on <html>: data-colors, data-type, and so on. */
export const lookChoices = {
  colors: {
    "pink-and-cream": "Pink and cream",
    "gold-and-rose": "Gold and rose",
    strawberries: "Strawberries",
    sage: "Sage",
    plum: "Plum",
    linen: "Linen",
  },
  type: { averia: "Averia", alegreya: "Alegreya", clear: "Clear", round: "Round", system: "System" },
  size: { small: "Small", regular: "Regular", large: "Large", largest: "Largest" },
} as const;

export interface Look {
  colors: keyof typeof lookChoices.colors;
  type: keyof typeof lookChoices.type;
  size: keyof typeof lookChoices.size;
  /** Stops all movement, like prefers-reduced-motion. */
  still: boolean;
}

const KEY = "look";
const usual: Look = { colors: "pink-and-cream", type: "averia", size: "regular", still: false };
const listeners = new Set<() => void>();
/** The choices made, and only those: one that was never made is not written on <html>. */
let chosen: Partial<Look> | undefined;
let shown: Look = usual;

/** What of a remembered or given value is a choice that exists. */
function known(value: unknown): Partial<Look> {
  const given = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const kept: Record<string, unknown> = {};
  for (const [name, choices] of Object.entries(lookChoices))
    if (typeof given[name] === "string" && Object.hasOwn(choices, given[name])) kept[name] = given[name];
  if (typeof given.still === "boolean") kept.still = given.still;
  return kept as Partial<Look>;
}

function read(): Partial<Look> {
  try {
    return known(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    // Nothing remembered, or nothing can be: the usual look.
    return {};
  }
}

function show(next: Partial<Look>): void {
  chosen = next;
  shown = { ...usual, ...next };
  const root = document.documentElement;
  for (const [name, value] of Object.entries(next)) {
    if (value === false) delete root.dataset[name];
    else root.dataset[name] = String(value);
  }
  for (const tell of listeners) tell();
}

/** Puts the remembered look on the page. Call it once at the start; DESIGN.md has the line for the page's head. */
export function applyLook(): void {
  show(read());
}

/** Changes some of the choices, at once, and remembers them for the next visit. */
export function setLook(change: Partial<Look>): void {
  const next = { ...(chosen ?? read()), ...known(change) };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Where nothing can be remembered, the choice still holds for this visit.
  }
  show(next);
}

const listen = (tell: () => void): (() => void) => {
  listeners.add(tell);
  return () => listeners.delete(tell);
};
const now = (): Look => {
  if (!chosen) {
    chosen = read();
    shown = { ...usual, ...chosen };
  }
  return shown;
};

/** The look as chosen, for a settings screen. */
export function useLook(): Look {
  return useSyncExternalStore(listen, now);
}
