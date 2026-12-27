import { type ComponentType, useState, useSyncExternalStore } from "react";
import { Button, type Light, PageHead, Select, shine } from "../petal";
import { type Entry, entries, groups } from "./catalogue";
import { Buttons, Checks, Confirms, Fields, Holds, Selects } from "./demos/fields";
import { AvatarSets, Bands, Carousels, Lists, Openings, TabSets } from "./demos/lists";
import { Dialogs, Menus, Tooltips } from "./demos/menus";
import { Empties, Messages, Skeletons } from "./demos/messages";
import { Counts, IconSwaps, Reveals, Rollings } from "./demos/numbers";
import { Entrances, PageHeads } from "./demos/page";

const demos: Record<string, ComponentType> = {
  button: Buttons,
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
  "page-head": PageHeads,
  entrance: Entrances,
};

const colorSets = {
  "": "Pink and cream",
  "gold-and-rose": "Gold and rose",
  strawberries: "Strawberries",
  sage: "Sage",
  plum: "Plum",
  linen: "Linen",
};
type Colors = keyof typeof colorSets;

/** The light and color set chosen with the switches, kept in the address so that links and reloading keep them. */
function chosen(): string {
  const all = new URLSearchParams(location.search);
  const kept = new URLSearchParams();
  for (const name of ["light", "colors"]) {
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

/** The light the page is in now, whether it came from the computer or from the switch. */
function useLight(): Light {
  return useSyncExternalStore(
    (tell) => {
      const watch = new MutationObserver(tell);
      watch.observe(document.documentElement, { attributeFilter: ["data-light"] });
      return () => watch.disconnect();
    },
    () => document.documentElement.dataset.light as Light,
  );
}

function Switches({ onChange }: { onChange: () => void }) {
  const light = useLight();
  const [colors, setColors] = useState(() => (document.documentElement.dataset.colors ?? "") as Colors);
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
        words={colorSets}
        value={colors}
        onChoose={(next) => {
          if (next) document.documentElement.dataset.colors = next;
          else delete document.documentElement.dataset.colors;
          setColors(next);
          keep("colors", next);
          onChange();
        }}
      />
    </div>
  );
}

function Parts({ open, query }: { open: Entry | undefined; query: string }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="side">
      <div className="side-head">
        <a className="home" href={`/${query}`}>
          Petal
        </a>
        <button type="button" className="button choose" aria-expanded={shown} onClick={() => setShown(!shown)}>
          All parts
        </button>
      </div>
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
        <section key={group.name} className="stack">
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
  const [query, setQuery] = useState(chosen);
  const path = location.pathname.replace(/\/$/, "");
  const open = entries.find((entry) => path === `/parts/${entry.slug}`);
  const Demo = open && demos[open.slug];
  const title = open?.title ?? (path ? "No such part" : "All parts");
  document.title = `${title} · Petal`;
  return (
    <div className="catalogue">
      <Parts open={open} query={query} />
      <main className="page stack">
        <Switches onChange={() => setQuery(chosen())} />
        <PageHead title={title} />
        {open && <p>{open.use}</p>}
        {Demo && <Demo />}
        {!open && !path && <Start query={query} />}
        {!open && path && <p>There is no part at this address. Choose one from the list.</p>}
      </main>
    </div>
  );
}
