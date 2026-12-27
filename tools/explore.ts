// Uses a page by itself and looks for things that must never happen. tests/explore.spec.ts runs it.
// Only types are imported, so that it can be loaded and tried on its own.
import type { ElementHandle, Page, Request } from "@playwright/test";

export interface Walk {
  /** Where the walk starts. Its origin is the product; nothing else is visited. */
  url: string;
  /** The same seed on the same product takes the same steps. */
  seed: number;
  actions?: number;
  /** After this long no further action is started. */
  within?: number;
  /**
   * How long the page may take to answer any one question before it counts as stopped. A page that was
   * just loaded may take as long to show something, and never less than 2 s.
   */
  answer?: number;
}

export interface Walked {
  steps: string[];
  /** What happened, with the seed and the steps that led there. Null when nothing did. */
  failure: string | null;
}

interface Control {
  at: number;
  name: string;
  how: "press" | "type" | "choose";
  /** The kind of box: text, number, date and so on. */
  box: string;
  options: string[];
}

// Only the browser writes these, one for every request that fails or is answered with 400 or higher.
const FROM_THE_BROWSER =
  /^(Failed to load resource|Access to .* has been blocked by CORS policy|WebSocket connection to |Fetch API cannot load|Connecting to .* violates|EventSource)/;

const TYPED: [value: string, words: string][] = [
  ["", "nothing"],
  ["a".repeat(5000), '5000 times "a"'],
  ["Zoë Ærø 日本 👩‍🚀🎉", '"Zoë Ærø 日本 👩‍🚀🎉"'],
  ["-1", '"-1"'],
];
const SPECIAL: Record<string, string[]> = {
  number: ["", "-7", "999999999999"],
  date: ["", "1900-01-01", "2999-12-31"],
  time: ["", "00:00", "23:59"],
  "datetime-local": ["", "1900-01-01T00:00", "2999-12-31T23:59"],
  month: ["", "1900-01", "2999-12"],
  week: ["", "1900-W01", "2999-W52"],
  color: ["#000000", "#ffffff"],
};

function random(seed: number): (below: number) => number {
  let a = seed >>> 0;
  return (below) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * below);
  };
}

class Stopped extends Error {}

function limited<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => {
    timer = setTimeout(() => no(new Stopped(`the page stopped answering for ${ms} ms`)), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Where controls() keeps what it found, for the next question to the page. */
type Kept = Window & { walked?: HTMLElement[] };

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const moved = (e: unknown) => /context was destroyed|navigat|Cannot find context/i.test(String(e));

/** Whether there is nothing at all to see or use. Runs in the page. */
function isEmpty(): boolean {
  const seen = (e: Element) => {
    const box = e.getBoundingClientRect();
    return box.width > 0 && box.height > 0 && e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  };
  const things = "a[href],button,input,select,textarea,img,picture,svg,canvas,video,audio,iframe,object,embed";
  const look = (root: Element | ShadowRoot): boolean =>
    [...root.childNodes].some((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        if (!node.textContent?.trim()) return false;
        const range = document.createRange();
        range.selectNodeContents(node);
        const holder = node.parentElement ?? (root as ShadowRoot).host;
        return range.getClientRects().length > 0 && holder.checkVisibility({ visibilityProperty: true });
      }
      if (!(node instanceof Element) || node.matches("script,style,noscript,template")) return false;
      if (seen(node) && (node.matches(things) || getComputedStyle(node).backgroundImage.includes("url("))) return true;
      return look(node) || (node.shadowRoot !== null && look(node.shadowRoot));
    });
  return !look(document.body ?? document.documentElement);
}

/** The visible, enabled controls, in the order of the page. Runs in the page. */
function controls(): Control[] {
  const all = [
    ...document.querySelectorAll<HTMLElement>(
      'a[href],button,input,textarea,select,summary,[onclick],[contenteditable=""],[contenteditable="true"],' +
        '[tabindex]:not([tabindex="-1"]),[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],' +
        "[role=radio],[role=switch],[role=option]",
    ),
  ].filter(
    (e) =>
      !e.closest('[data-explore="skip"],[inert],[aria-disabled="true"]') &&
      !e.matches(":disabled,input[type=hidden],input[type=file]") &&
      e.getClientRects().length > 0 &&
      e.checkVisibility({ visibilityProperty: true }),
  );
  (window as unknown as Kept).walked = all;
  const named = new Map<string, number>();
  return all.map((e, at) => {
    const input = e instanceof HTMLInputElement ? e : null;
    const typed =
      (input && !/^(button|submit|reset|checkbox|radio|image|range)$/.test(input.type) && !input.readOnly) ||
      (e instanceof HTMLTextAreaElement && !e.readOnly) ||
      e.isContentEditable;
    const how = e instanceof HTMLSelectElement ? "choose" : typed ? "type" : "press";
    const words =
      e.getAttribute("aria-label") ||
      (e as HTMLInputElement).labels?.[0]?.childNodes[0]?.textContent?.trim() ||
      (e as HTMLInputElement).labels?.[0]?.innerText ||
      (how === "press" ? e.innerText || input?.value : "") ||
      e.getAttribute("placeholder") ||
      e.getAttribute("title") ||
      e.querySelector("img")?.alt ||
      e.getAttribute("name") ||
      e.id;
    const kind = e.matches("a,[role=link]")
      ? "link"
      : how === "type"
        ? "field"
        : how === "choose"
          ? "list"
          : input && /checkbox|radio/.test(input.type)
            ? input.type
            : "button";
    let name = `${kind} "${(words ?? "").replace(/\s+/g, " ").trim().slice(0, 40)}"`;
    const before = named.get(name) ?? 0;
    named.set(name, before + 1);
    if (before) name += ` (number ${before + 1} of that name)`;
    const options = e instanceof HTMLSelectElement ? [...e.options] : [];
    return {
      at,
      name,
      how,
      box: input?.type ?? (e instanceof HTMLTextAreaElement ? "textarea" : "text"),
      options: options.map((o) => (o.matches(":disabled") ? "" : o.text.trim().slice(0, 40))),
    };
  });
}

/**
 * Scrolls to a control and gives the point where a press reaches it. "covered" when something lies over
 * it, "skipped" when a skipped part is there, "moved" when the page is not the one it was found on.
 */
function reach(at: number): { x: number; y: number } | "covered" | "skipped" | "moved" {
  const e = (window as unknown as Kept).walked?.[at];
  if (!e) return "moved";
  e.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
  const box = e.getClientRects()[0];
  if (!box) return "covered";
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const hit = document.elementFromPoint(point.x, point.y);
  const labels = [...((e as HTMLInputElement).labels ?? [])];
  if (hit?.closest('[data-explore="skip"]')) return "skipped";
  return hit && (e.contains(hit) || labels.some((l) => l.contains(hit))) ? point : "covered";
}

/**
 * Whether Enter may be pressed in a field: it is still there, and the button that Enter would press
 * for its form, the form's first one that sends, is not skipped. Runs in the page.
 */
function mayEnter(field: Element): boolean {
  const form = (field as HTMLInputElement).form;
  const sends = [...document.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button,input")].find(
    (b) => form && b.form === form && (b.type === "submit" || b.type === "image"),
  );
  return field.isConnected && !sends?.closest('[data-explore="skip"]');
}

/** Walks one page of its own context from `url`. It stops at the first thing that must never happen. */
export async function explore(page: Page, walk: Walk): Promise<Walked> {
  const { url, seed, actions = 40, within = 12_000, answer = 4000 } = walk;
  const origin = new URL(url).origin;
  const context = page.context();
  const next = random(seed);
  const steps: string[] = [];
  // The product's requests that are not answered yet, each with the time it was made.
  const open = new Map<Request, number>();
  // What was still open when a wait ran out, such as a long poll. It is not waited for again.
  const staying = new Set<string>();
  const address = (r: Request) => `${r.method()} ${new URL(r.url()).pathname}`;
  /** Whether a page was loaded since the last look. */
  let loaded = false;
  /** A control that was there and could not be used, the last time the walk looked for one. */
  let unused: string | undefined;
  let deadline = 0;
  let problem: string | null = null;
  const found = (what: string) => {
    problem ??= what.slice(0, 600);
  };

  page.on("pageerror", (e) => found(`an uncaught error: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    // What the product writes has arguments; what the browser writes by itself has none.
    if (m.args().length === 0 && FROM_THE_BROWSER.test(m.text())) return;
    found(`an error in the console: ${m.text()}`);
  });
  page.on("crash", () => found("the page crashed"));
  page.on("dialog", (d) => void d.accept(d.type() === "prompt" ? "Zoë" : undefined).catch(() => {}));
  context.on("page", (other) => {
    if (other !== page) void other.close().catch(() => {});
  });
  context.on("response", (r) => {
    if (r.status() >= 500 && new URL(r.url()).origin === origin) {
      found(`an answer of ${r.status()} from ${address(r.request())}`);
    }
  });
  page.on("request", (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) loaded = true;
    // An event stream stays open for as long as the page does.
    if (r.url().startsWith(origin) && r.resourceType() !== "eventsource") open.set(r, Date.now());
  });
  page.on("requestfinished", (r) => open.delete(r));
  page.on("requestfailed", (r) => open.delete(r));
  // Another address is never opened: "no content" leaves the page where it is.
  await context.route(
    (to) => to.origin !== origin,
    (route) => (route.request().isNavigationRequest() ? route.fulfill({ status: 204 }) : route.fallback()),
  );

  /** A question to the page, asked again when the page moved on meanwhile. */
  async function ask<T>(question: () => Promise<T>): Promise<T> {
    const until = Date.now() + answer;
    for (;;) {
      try {
        return await limited(question(), Math.max(1, until - Date.now()));
      } catch (e) {
        if (e instanceof Stopped) throw new Stopped(`the page stopped answering for ${answer} ms`);
        if (!moved(e) || Date.now() >= until) throw e;
        await pause(50);
      }
    }
  }

  /**
   * Uses a control that was found a moment ago. When it has gone or been switched off meanwhile, the
   * action is simply over: whether the page still answers and shows something is for look() to say.
   */
  async function attempt(use: () => Promise<unknown>): Promise<void> {
    try {
      await limited(use(), answer);
    } catch (e) {
      if (e instanceof Stopped) throw e;
    }
  }
  // Shorter than `answer`, so that a control that cannot be used is not taken for a page that stopped.
  const patience = { timeout: Math.min(1000, answer / 3) };

  // Without waiting for every picture: look() waits for something to see.
  const loading = { waitUntil: "domcontentloaded" } as const;

  async function look(): Promise<void> {
    // Until the product's own requests are answered, but only once for one that stays open.
    const until = Date.now() + 1500;
    const awaited = () => [...open.keys()].some((r) => !staying.has(address(r)));
    do await pause(50);
    while (awaited() && Date.now() < until);
    if (awaited()) for (const r of open.keys()) staying.add(address(r));
    await ask(() => page.evaluate(() => new Promise((done) => setTimeout(done, 0))));
    if (!page.url().startsWith(`${origin}/`)) {
      steps.push("(the page left the product; opened the start again)");
      await ask(() => page.goto(url, loading));
    }
    // A page that is loading or fading in gets a moment, one that was just loaded a longer one.
    const since = Date.now();
    while (!problem && (await ask(() => page.evaluate(isEmpty)))) {
      if (Date.now() - since >= (loaded ? Math.max(answer, 2000) : 2000)) found("an empty page");
      await pause(100);
    }
    loaded = false;
  }

  /**
   * The controls, once one of them can be used. They are looked for again for a while, as they may
   * appear or be uncovered a moment later. Nothing is drawn meanwhile: how often this looks depends on
   * time. Null when none could be used, "moved" when the page moved on.
   */
  async function usable(): Promise<Control[] | "moved" | null> {
    const until = Math.min(Date.now() + 3000, deadline);
    for (;;) {
      const all = await ask(() => page.evaluate(controls));
      const choices = all.filter((c) => c.how !== "choose" || c.options.some(Boolean));
      let first: string | undefined;
      for (const control of choices) {
        const point = await ask(() => page.evaluate(reach, control.at));
        if (point === "skipped") continue;
        first ??= control.name;
        if (point === "covered") continue;
        unused = first;
        return point === "moved" ? "moved" : choices;
      }
      unused = first;
      if (problem || Date.now() >= until) return null;
      await pause(100);
    }
  }

  /** One action. False when the page has no control to use. */
  async function act(): Promise<boolean> {
    const choices = await usable();
    if (!choices) return false;
    if (choices === "moved") return true;
    const other = next(100);
    if (
      other < 8 &&
      (await ask(() =>
        page.evaluate(() => (window as unknown as { navigation: { canGoBack: boolean } }).navigation.canGoBack),
      ))
    ) {
      steps.push("go back");
      await attempt(() => page.evaluate(() => history.back()));
      return true;
    }
    if (other >= 95) {
      steps.push("reload");
      await attempt(() => page.reload(loading));
      return true;
    }
    while (choices.length > 0) {
      const [control] = choices.splice(next(choices.length), 1) as [Control];
      const point = await ask(() => page.evaluate(reach, control.at));
      if (point === "moved") return true;
      if (point === "covered" || point === "skipped") continue;
      const element = async () => {
        const kept = await ask(() => page.evaluateHandle((at) => (window as unknown as Kept).walked?.[at], control.at));
        return kept.asElement() as ElementHandle<HTMLElement> | null;
      };
      if (control.how === "choose") {
        const offered = control.options.flatMap((text, index) => (text ? [{ text, index }] : []));
        const option = offered[next(offered.length)];
        if (!option) continue;
        steps.push(`choose "${option.text}" in ${control.name}`);
        const list = await element();
        if (list) await attempt(() => list.selectOption({ index: option.index }, patience));
      } else if (control.how === "type") {
        const special = SPECIAL[control.box];
        let [value, words] = TYPED[next(TYPED.length)] as [string, string];
        if (special) {
          value = special[next(special.length)] as string;
          words = value ? `"${value}"` : "nothing";
        }
        const enter = control.box !== "textarea" && next(3) === 0;
        steps.push(`type ${words} into ${control.name}`);
        const field = await element();
        if (field) {
          await attempt(async () => {
            await field.fill(value, patience);
            if (!enter || !(await field.evaluate(mayEnter))) return;
            steps[steps.length - 1] += ", then press Enter";
            await field.press("Enter", patience);
          });
        }
      } else {
        steps.push(`press ${control.name}`);
        await ask(() => page.mouse.click(point.x, point.y));
      }
      return true;
    }
    // What could be used a moment ago no longer can.
    return true;
  }

  try {
    deadline = Date.now() + within;
    await ask(() => page.goto(url, loading));
    await look();
    for (let n = 0; n < actions && !problem && Date.now() < deadline; n++) {
      if (!(await act())) break;
      await look();
    }
    // What the last actions set going may still fail: each request still open gets 1.8 s from when it
    // was made, also one that is no longer waited for after an action.
    const last = [...open];
    if (!problem) {
      do await pause(300);
      while (!problem && last.some(([r, made]) => open.has(r) && Date.now() - made < 1800));
    }
  } catch (e) {
    found(e instanceof Stopped ? e.message : `the page could not be used: ${String(e)}`);
  }

  // A walk that tried nothing says nothing about the controls. The remarks in brackets are no steps.
  if (unused && steps.every((step) => step.startsWith("("))) {
    found(`no step it could take: none was taken, although the page has controls, such as ${unused}`);
  }

  const list = steps.map((step, n) => `${n + 1}. ${step}`).join("\n");
  const failure = problem
    ? `The walk with seed ${seed} found ${problem}\nSteps, from ${new URL(url).pathname} with no saved data:\n${list || "(only opening the page)"}`
    : null;
  return { steps, failure };
}
