import {
  BackToTop,
  Button,
  Contents,
  type Light,
  Link,
  type Look,
  lookChoices,
  Menu,
  Select,
  SideList,
  Snippet,
  setLook,
  Tips,
  TopBar,
  Trail,
  useLook,
} from "petal";
import { type ComponentType, useEffect, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { about } from "./about";
import { type Entry, entries, groups } from "./catalogue";
import {
  Buttons,
  Checks,
  Confirms,
  DateFields,
  Fields,
  Holds,
  Selects,
  Sliders,
  SwitchSets,
  WritingBoxes,
} from "./demos/fields";
import { ChoiceSets, EditableTexts, Forms, Helps, Labels, RadioSets } from "./demos/forms";
import { AvatarSets, Bands, Carousels, Handles, Lists, Openings, TabSets } from "./demos/lists";
import { Looks } from "./demos/look";
import { Dialogs, Menus, Tooltips } from "./demos/menus";
import { Empties, Messages, Skeletons, Warnings } from "./demos/messages";
import { Counts, IconSwaps, Meters, Reveals, Rollings } from "./demos/numbers";
import { BackToTops, Entrances, PageHeads, ScrollColumnsDemo, TopBars } from "./demos/page";
import { previews } from "./demos/previews";
import { Tables } from "./demos/tables";
import { Folds, Links, TipSets, Whens, Workings } from "./demos/waiting";
import { ContentsDemo, SideLists, Snippets, Trails } from "./demos/wayfinding";
import { useMatches } from "./useMatches";

const demos: Record<string, ComponentType> = {
  button: Buttons,
  choices: ChoiceSets,
  "editable-text": EditableTexts,
  form: Forms,
  labeled: Labels,
  radios: RadioSets,
  help: Helps,
  tips: TipSets,
  link: Links,
  fold: Folds,
  when: Whens,
  working: Workings,
  look: Looks,
  field: Fields,
  "writing-box": WritingBoxes,
  "date-field": DateFields,
  select: Selects,
  slider: Sliders,
  check: Checks,
  switch: SwitchSets,
  hold: Holds,
  confirm: Confirms,
  menu: Menus,
  tooltip: Tooltips,
  dialog: Dialogs,
  list: Lists,
  handle: Handles,
  table: Tables,
  band: Bands,
  tabs: TabSets,
  opening: Openings,
  carousel: Carousels,
  avatars: AvatarSets,
  toast: Messages,
  empty: Empties,
  warning: Warnings,
  skeleton: Skeletons,
  rolling: Rollings,
  count: Counts,
  meter: Meters,
  reveal: Reveals,
  "icon-swap": IconSwaps,
  "top-bar": TopBars,
  "back-to-top": BackToTops,
  "scroll-columns": ScrollColumnsDemo,
  "page-head": PageHeads,
  entrance: Entrances,
  "side-list": SideLists,
  trail: Trails,
  contents: ContentsDemo,
  snippet: Snippets,
};

/** The light and look the address says, carried on by links. */
function chosen(): string {
  const all = new URLSearchParams(location.search);
  const kept = new URLSearchParams();
  for (const name of ["light", "colors", "type", "size"]) {
    const value = all.get(name);
    if (value) kept.set(name, value);
  }
  return kept.size ? `?${kept}` : "";
}

function keepColors(value: string): void {
  const url = new URL(location.href);
  url.searchParams.set("colors", value);
  history.replaceState(history.state, "", url);
}

/** What <html> says now, whether it came from the computer, a switch or what was remembered. */
function useRoot(name: "light" | "colors"): string | undefined {
  return useSyncExternalStore(
    (tell) => {
      const watch = new MutationObserver(tell);
      watch.observe(document.documentElement, { attributeFilter: [`data-${name}`] });
      return () => watch.disconnect();
    },
    () => document.documentElement.dataset[name],
  );
}

/** Day or lamplight and the colors: in sight where there is room, under one button where there is not. */
function Switches({ short, onChange }: { short: boolean; onChange: () => void }) {
  const light = useRoot("light") as Light;
  const colors = (useRoot("colors") ?? "pink-and-cream") as Look["colors"];
  const choose = (next: Light): void => {
    // Remembered, so the address no longer needs to say it, and must not say otherwise.
    const url = new URL(location.href);
    url.searchParams.delete("light");
    history.replaceState(history.state, "", url);
    setLook({ light: next });
    onChange();
  };
  const paint = (next: Look["colors"]): void => {
    setLook({ colors: next });
    keepColors(next);
    onChange();
  };
  if (short)
    return (
      <Menu
        name="Light ▾"
        label="Light and colors"
        items={[
          { name: "Day", act: () => choose("day") },
          { name: "Lamplight", act: () => choose("lamplight") },
          {
            name: "Colors",
            items: (Object.keys(lookChoices.colors) as Look["colors"][]).map((value) => ({
              name: lookChoices.colors[value],
              act: () => paint(value),
            })),
          },
        ]}
      />
    );
  return (
    <div className="switches">
      <fieldset className="across" aria-label="Light">
        <Button pressed={light === "day"} onPress={() => choose("day")}>
          Day
        </Button>
        <Button pressed={light === "lamplight"} onPress={() => choose("lamplight")}>
          Lamplight
        </Button>
      </fieldset>
      <Select label="Colors" words={lookChoices.colors} value={colors} onChoose={paint} />
    </div>
  );
}

const anchor = (name: string): string => name.toLowerCase().replaceAll(" ", "-");

/** Every part, small and working, by group. */
function Start({ query, go }: { query: string; go: (to: string) => void }) {
  return (
    <>
      <Tips />
      {groups.map((group) => (
        <section key={group.name} id={anchor(group.name)} className="stack">
          <h2>{group.name}</h2>
          <ul className="previews">
            {group.entries.map((entry) => {
              const Preview = previews[entry.slug];
              return (
                <li key={entry.slug}>
                  <Link className="preview-name" href={`/parts/${entry.slug}${query}`} go={go}>
                    {entry.title}
                  </Link>
                  {Preview && <Preview go={go} />}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

/** The states of the part on screen, read from what the demo drew. */
function useStates(path: string): readonly { id: string; name: string }[] {
  const [states, setStates] = useState<readonly { id: string; name: string }[]>([]);
  useLayoutEffect(() => {
    const drawn = [...document.querySelectorAll<HTMLElement>("main .state")];
    setStates(path ? drawn.map((state) => ({ id: state.id, name: state.dataset.name ?? "" })) : []);
    // The browser looked for it before the part was drawn.
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [path]);
  return states;
}

/** A part's page: its states, and beside them what it is for, how to write it and what to notice. */
interface PartProps {
  entry: Entry;
  states: readonly { id: string; name: string }[];
  /** Whether there is room for the list of states beside them. */
  roomy: boolean;
}

function Part({ entry, states, roomy }: PartProps) {
  const Demo = demos[entry.slug];
  const { code, details } = about[entry.slug] ?? { code: "", details: [] };
  return (
    <>
      <div className="part">
        <aside className="about-part" aria-label={`About ${entry.title}`}>
          <p className="use">{entry.use}</p>
          {roomy && <Contents label="States" items={states} />}
          <div className="code">
            <Snippet code={code} />
          </div>
          {details.length > 0 && (
            <ul className="details soft" aria-label="Details to notice">
              {details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          )}
        </aside>
        <div className="states">{Demo && <Demo />}</div>
      </div>
      <BackToTop />
    </>
  );
}

export function App() {
  // Drawn again when the address or the look changes, so that the page and its links follow.
  const [, setTurn] = useState(0);
  useLook();
  const narrow = useMatches("(max-width: 700px)");
  const roomy = useMatches("(min-width: 1100px)");
  const [listed, setListed] = useState(false);
  const redraw = (): void => setTurn((turn) => turn + 1);

  // Back and forward. Drawn at once, so that the browser can put the page back where it was.
  useEffect(() => {
    const back = (): void =>
      flushSync(() => {
        setListed(false);
        setTurn((turn) => turn + 1);
      });
    addEventListener("popstate", back);
    return () => removeEventListener("popstate", back);
  }, []);
  const go = (to: string): void => {
    const next = new URL(to, location.href);
    const same = next.href === location.href;
    history[same ? "replaceState" : "pushState"](null, "", next);
    flushSync(() => {
      setListed(false);
      redraw();
    });
    scrollTo(0, 0);
  };

  const query = chosen();
  const path = location.pathname.replace(/\/$/, "");
  const at = entries.findIndex((entry) => path === `/parts/${entry.slug}`);
  const open = entries[at];
  const states = useStates(open ? path : "");
  const title = open?.title ?? (path ? "No such part" : "All parts");
  document.title = `${title} · Petal`;
  const step = (entry: Entry | undefined) => entry && { href: `/parts/${entry.slug}${query}`, name: entry.title };

  return (
    <div className="app">
      <TopBar
        name="Petal"
        mark={<img src="/icon.svg" alt="" width="64" height="64" />}
        home={`/${query}`}
        go={go}
        where={
          <div className="where">
            <Trail
              name={title}
              group={open && groups.find((group) => group.entries.includes(open))?.name}
              before={step(open && entries[at - 1])}
              after={step(open && entries[at + 1])}
              go={go}
            />
            {!roomy && states.length > 1 && (
              <div className="where-states">
                <Contents key={path} label="States" items={states} short />
              </div>
            )}
          </div>
        }
      >
        <Switches short={!roomy} onChange={redraw} />
        {narrow && (
          <Button expanded={listed} onPress={() => setListed(!listed)}>
            All parts
          </Button>
        )}
      </TopBar>
      <div className="catalogue">
        <SideList
          label="Parts"
          find="Find a part"
          go={go}
          open={listed}
          onOpen={setListed}
          groups={groups.map((group) => ({
            name: group.name,
            items: group.entries.map((entry) => ({
              href: `/parts/${entry.slug}${query}`,
              name: entry.title,
              use: entry.use,
              current: entry === open,
            })),
          }))}
        />
        <main className="page stack">
          {open && <Part key={open.slug} entry={open} states={states} roomy={roomy} />}
          {!open && !path && <Start query={query} go={go} />}
          {!open && path && <p>There is no part at this address. Choose one from the list.</p>}
          {!open && <BackToTop />}
        </main>
      </div>
    </div>
  );
}
