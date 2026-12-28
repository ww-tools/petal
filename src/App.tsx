import { type ComponentType, useState, useSyncExternalStore } from "react";
import {
  BackToTop,
  Button,
  type Light,
  type Look,
  lookChoices,
  PageHead,
  Select,
  setLook,
  shine,
  TopBar,
  useLook,
} from "../petal";
import { useMatches } from "../petal/ui/scroller";
import { type Entry, entries, groups } from "./catalogue";
import { Buttons, Checks, Confirms, Fields, Holds, Selects } from "./demos/fields";
import { ChoiceSets, EditableTexts, Forms, Helps, Labels, RadioSets } from "./demos/forms";
import { AvatarSets, Bands, Carousels, Lists, Openings, TabSets } from "./demos/lists";
import { Looks } from "./demos/look";
import { Dialogs, Menus, Tooltips } from "./demos/menus";
import { Empties, Messages, Skeletons } from "./demos/messages";
import { Counts, IconSwaps, Reveals, Rollings } from "./demos/numbers";
import { BackToTops, Entrances, PageHeads, ScrollColumnsDemo, TopBars } from "./demos/page";
import { Folds, Links, TipSets, Whens, Workings } from "./demos/waiting";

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
  select: Selects,
  check: Checks,
  hold: Holds,
  confirm: Confirms,
  menu: Menus,
  tooltip: Tooltips,
  dialog: Dialogs,
  list: Lists,
  band: Bands,
  tabs: TabSets,
  opening: Openings,
  carousel: Carousels,
  avatars: AvatarSets,
  toast: Messages,
  empty: Empties,
  skeleton: Skeletons,
  rolling: Rollings,
  count: Counts,
  reveal: Reveals,
  "icon-swap": IconSwaps,
  "top-bar": TopBars,
  "back-to-top": BackToTops,
  "scroll-columns": ScrollColumnsDemo,
  "page-head": PageHeads,
  entrance: Entrances,
};

/** The light and look chosen with the switches, kept in the address so that links and reloading keep them. */
function chosen(): string {
  const all = new URLSearchParams(location.search);
  const kept = new URLSearchParams();
  for (const name of ["light", "colors", "type", "size"]) {
    const value = all.get(name);
    if (value) kept.set(name, value);
  }
  return kept.size ? `?${kept}` : "";
}

function keep(name: "light" | "colors", value: string): void {
  const url = new URL(location.href);
  if (value) url.searchParams.set(name, value);
  else url.searchParams.delete(name);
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

function Switches({ onChange }: { onChange: () => void }) {
  const light = useRoot("light") as Light;
  const colors = (useRoot("colors") ?? "pink-and-cream") as Look["colors"];
  const choose = (next: Light): void => {
    keep("light", next);
    shine(next);
    onChange();
  };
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
      <Select
        label="Colors"
        words={lookChoices.colors}
        value={colors}
        onChoose={(next) => {
          setLook({ colors: next });
          keep("colors", next);
          onChange();
        }}
      />
    </div>
  );
}

function Parts({ open, query, shown }: { open: Entry | undefined; query: string; shown: boolean }) {
  return (
    <div className="side">
      <nav className={shown ? "parts shown" : "parts"} aria-label="Parts">
        {groups.map((group) => (
          <div key={group.name}>
            <h2>{group.name}</h2>
            <ul>
              {group.entries.map((entry) => (
                <li key={entry.slug}>
                  <a href={`/parts/${entry.slug}${query}`} aria-current={entry === open ? "page" : undefined}>
                    {entry.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

function Start({ query }: { query: string }) {
  return (
    <>
      <p>The shared parts, each shown working. Choose one.</p>
      {groups.map((group) => (
        <section key={group.name} id={group.name.toLowerCase().replaceAll(" ", "-")} className="stack">
          <h2>{group.name}</h2>
          <ul className="ruled">
            {group.entries.map((entry) => (
              <li key={entry.slug} className="about">
                <a href={`/parts/${entry.slug}${query}`}>{entry.title}</a>
                <span className="soft">{entry.use}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

export function App() {
  // Drawn again when a switch or the look changes, so that the links carry what the address now says.
  const [, setTurn] = useState(0);
  useLook();
  const narrow = useMatches("(max-width: 700px)");
  const [listed, setListed] = useState(false);
  const query = chosen();
  const path = location.pathname.replace(/\/$/, "");
  const open = entries.find((entry) => path === `/parts/${entry.slug}`);
  const Demo = open && demos[open.slug];
  const title = open?.title ?? (path ? "No such part" : "All parts");
  document.title = `${title} · Petal`;
  const switches = <Switches onChange={() => setTurn((turn) => turn + 1)} />;
  return (
    <>
      {/* In a narrow window the bar has to stay low, so the switches are in the page there. */}
      <TopBar name="Petal" home={`/${query}`}>
        {narrow ? (
          <button type="button" className="button" aria-expanded={listed} onClick={() => setListed(!listed)}>
            All parts
          </button>
        ) : (
          switches
        )}
      </TopBar>
      <div className="catalogue">
        <Parts open={open} query={query} shown={narrow && listed} />
        <main className="page stack">
          {narrow && switches}
          <PageHead title={title} />
          {open && <p>{open.use}</p>}
          {Demo && <Demo />}
          {!open && !path && <Start query={query} />}
          {!open && path && <p>There is no part at this address. Choose one from the list.</p>}
          <BackToTop />
        </main>
      </div>
    </>
  );
}
