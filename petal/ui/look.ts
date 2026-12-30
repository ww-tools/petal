import { useSyncExternalStore } from "react";
import { computerLight, type Light, shine } from "./light";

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
  light: { day: "Day", lamplight: "Lamplight", computer: "As the computer" },
} as const;

export interface Look {
  colors: keyof typeof lookChoices.colors;
  type: keyof typeof lookChoices.type;
  size: keyof typeof lookChoices.size;
  /** "computer" is day or lamplight as the computer says. */
  light: keyof typeof lookChoices.light;
  /** Stops all movement, like prefers-reduced-motion. */
  still: boolean;
}

const KEY = "look";
/** The families of each look that has fonts of its own, as fonts.css and even.css name them. */
const families: Record<Look["type"], string[]> = {
  averia: ["Averia Serif Libre", "Averia Sans Libre"],
  alegreya: ["Alegreya", "Alegreya Sans"],
  clear: ["Literata", "Atkinson Hyperlegible"],
  round: ["Fredoka", "Nunito"],
  system: [],
};
/** How long a font just picked is waited for before its look is shown anyway. */
const LIMIT = 2000;
/** The faces loaded for a pick, by address. */
const loading = new Map<string, Promise<unknown>>();
const usual: Look = { colors: "pink-and-cream", type: "averia", size: "regular", light: "computer", still: false };
const listeners = new Set<() => void>();
/** The choices made, and only those: one that was never made is not written on <html>. */
let chosen: Partial<Look> | undefined;
let shown: Look = usual;
/** The font picked last, while it is on its way to <html>. */
let coming: Look["type"] | undefined;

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

/**
 * Loads the fonts of a look as faces of their own, from what the style sheets say of them. Those of the sheets are
 * "optional": one that was late for a page is not used on it any more, and a face added here is.
 */
function load(type: Look["type"]): Promise<unknown> | undefined {
  // Where there are no fonts to load, as in a test without a browser, nothing is waited for.
  if (typeof FontFace === "undefined") return;
  const waits: Promise<unknown>[] = [];
  const walk = (rules: CSSRuleList, base: string): void => {
    for (const rule of rules) {
      if (rule instanceof CSSImportRule && rule.styleSheet) visit(rule.styleSheet);
      else if (rule instanceof CSSGroupingRule) walk(rule.cssRules, base);
      if (!(rule instanceof CSSFontFaceRule)) continue;
      const of = (name: string) => rule.style.getPropertyValue(name);
      const family = of("font-family").replace(/^["']|["']$/g, "");
      const file = /url\(["']?([^"')]+)/.exec(of("src"))?.[1];
      if (!file || !families[type].includes(family)) continue;
      const address = new URL(file, base).href;
      let wait = loading.get(address);
      if (!wait) {
        // The rule's own src, with the address as seen from its sheet and not from the page.
        const face = new FontFace(
          family,
          of("src").replace(file, () => address),
          {
            weight: of("font-weight") || "normal",
            style: of("font-style") || "normal",
          },
        );
        wait = face.load().then(
          // Added when it is there, also after the limit: then it shows as soon as it can.
          () => document.fonts.add(face),
          // Not to be had: ask again at the next pick.
          () => loading.delete(address),
        );
        loading.set(address, wait);
      }
      waits.push(wait);
    }
  };
  const visit = (sheet: CSSStyleSheet): void => {
    try {
      walk(sheet.cssRules, sheet.href ?? document.baseURI);
    } catch {
      // A sheet of another site, which may not be read: it has none of Petal's fonts.
    }
  };
  for (const sheet of document.styleSheets) visit(sheet);
  return waits.length ? Promise.all(waits) : undefined;
}

/** Writes data-type when the fonts of the look are there or have failed, or after the limit. The last pick wins. */
function turnTo(type: Look["type"]): void {
  const write = (): void => {
    coming = undefined;
    document.documentElement.dataset.type = type;
  };
  const fonts = load(type);
  if (!fonts) {
    write();
    return;
  }
  coming = type;
  void Promise.race([fonts, new Promise((done) => setTimeout(done, LIMIT))]).then(() => {
    if (coming === type) write();
  });
}

function show(next: Partial<Look>, picked?: Look["type"]): void {
  chosen = next;
  shown = { ...usual, ...next };
  const root = document.documentElement;
  for (const [name, value] of Object.entries(next)) {
    // data-light is only ever day or lamplight, and is written only when the light is what changes: a switch with
    // shine holds through other choices.
    if (name === "light") continue;
    // A font just picked, or still on its way, is written by turnTo.
    if (name === "type" && (picked || coming)) continue;
    if (value === false) delete root.dataset[name];
    else root.dataset[name] = String(value);
  }
  if (picked) turnTo(picked);
  for (const tell of listeners) tell();
}

/** Puts the remembered look on the page. Call it once at the start; DESIGN.md has the line for the page's head. */
export function applyLook(): void {
  const kept = read();
  show(kept);
  if (kept.light) document.documentElement.dataset.light = lightNow();
  addEventListener("storage", takeLight);
}

/** The light the page is to be in: the one chosen, else the computer's. For followLight; not handed out by index.ts. */
export function lightNow(): Light {
  const { light } = now();
  return light === "computer" ? computerLight() : light;
}

/** Takes the light chosen in another tab. The other choices come at the next load. */
export function takeLight(event: StorageEvent): void {
  if (event.key !== KEY && event.key !== null) return;
  const { light } = read();
  if (light === chosen?.light) return;
  const next: Partial<Look> = { ...chosen, light };
  if (!light) delete next.light;
  chosen = next;
  shown = { ...usual, ...next };
  for (const tell of listeners) tell();
  shine(lightNow());
}

/**
 * Changes some of the choices and remembers them for the next visit. All show at once, the light with a wipe; another font as soon as it is
 * loaded, so that its words are never drawn in a font of the computer first.
 */
export function setLook(change: Partial<Look>): void {
  const given = known(change);
  const next = { ...(chosen ?? read()), ...given };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Where nothing can be remembered, the choice still holds for this visit.
  }
  show(next, given.type);
  if (given.light) shine(lightNow());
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
