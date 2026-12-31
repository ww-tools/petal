import { BackToTop, Band, Button, Entrance, Menu, PageHead, ScrollColumns, Select, TopBar, toast } from "petal";
import { useRef, useState } from "react";
import { State } from "./State";

export function PageHeads() {
  return (
    <>
      <State name="Name only">
        <PageHead title="Expenses" />
      </State>
      <State name="With actions">
        <PageHead title="The house by the lake">
          <Button onPress={() => toast("Invitation sent")}>Invite</Button>
          <Menu name="More" label="More for the house" items={[{ name: "Rename", act: () => toast("Renamed") }]} />
        </PageHead>
      </State>
      <State name="Long words">
        <PageHead title="Everything we bought for the Donaudampfschifffahrtsgesellschaft last summer">
          <Button onPress={() => toast("Exported")}>Export as a table</Button>
        </PageHead>
      </State>
      <State name="With a note">
        <PageHead
          title="Cards"
          note={
            <>
              <span className="figures">214</span> cards
            </>
          }
        >
          <Button onPress={() => toast("Card added")}>Add card</Button>
        </PageHead>
      </State>
      <State name="Long title and note">
        <PageHead
          title="Everything we learned on the trip along the Donau"
          note="Last practised on Saturday with the Donaudampfschifffahrtsgesellschaftskapitänsprüfung"
        >
          <Button onPress={() => toast("Practice started")}>Practise</Button>
        </PageHead>
      </State>
    </>
  );
}

const view = "catalogue entrance";

export function Entrances() {
  const [turn, setTurn] = useState(0);
  const again = (): void => {
    // Entrance remembers on this device that the view was seen.
    localStorage.removeItem(`entered ${view}`);
    setTurn((n) => n + 1);
  };
  return (
    <State name="Working" note="The parts fade in from top to bottom the first time only.">
      <div className="stack start">
        <Button onPress={again}>Show it as if for the first time</Button>
        <Entrance key={turn} view={view}>
          <h3>Welcome to the house</h3>
          <p>The key is under the blue pot.</p>
          <p>The boat is shared, so write down when you take it.</p>
          <p>Donaudampfschifffahrtsgesellschaftskapitäne are welcome too.</p>
        </Entrance>
      </div>
    </State>
  );
}

const days = Array.from({ length: 30 }, (_, n) => `${n + 1} June`);

function Days() {
  return (
    <ul className="ruled">
      {days.map((day) => (
        <li key={day} className="row">
          {day}
        </li>
      ))}
    </ul>
  );
}

const pages = [
  { href: "#expenses", name: "Expenses", current: true },
  { href: "#people", name: "People" },
];

const flower = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="5" r="4.5" />
    <circle cx="19" cy="10" r="4.5" />
    <circle cx="16" cy="18" r="4.5" />
    <circle cx="8" cy="18" r="4.5" />
    <circle cx="5" cy="10" r="4.5" />
  </svg>
);

const shownWords = {
  all: "All expenses",
  mine: "Mine",
  open: "Not yet paid back, also from earlier months",
};

export function TopBars() {
  const [month, setMonth] = useState("June");
  const [shown, setShown] = useState<keyof typeof shownWords>("all");
  return (
    <>
      <State
        wide
        name="Working"
        note="Scroll inside: the bar stays. In a low or narrow window the line under it scrolls away."
      >
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to reach what scrolls */}
        <section className="window" aria-label="A page with a top bar" tabIndex={0}>
          <TopBar
            name="Home"
            home="#home"
            pages={pages}
            under={
              <fieldset className="across" aria-label="Month">
                {["June", "July"].map((name) => (
                  <Button key={name} pressed={month === name} onPress={() => setMonth(name)}>
                    {name}
                  </Button>
                ))}
              </fieldset>
            }
          >
            <Button onPress={() => toast("Expense added")}>Add expense</Button>
          </TopBar>
          <div className="stack">
            <Days />
          </div>
        </section>
      </State>
      <State name="With a mark" note="It stays one line high, beside the first line of a long name.">
        {/* A box that scrolls, so that this bar tells its height to the box and not to the page. */}
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to reach what scrolls */}
        <section className="window narrow" aria-label="A top bar with a mark" tabIndex={0}>
          <TopBar name="The house by the lake and everything in it" home="#home" mark={flower} />
          <div className="stack">
            <Days />
          </div>
        </section>
      </State>
      <State wide name="Actions and status" note="In a narrow window the status has a row of its own.">
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to reach what scrolls */}
        <section className="window" aria-label="A top bar with a status" tabIndex={0}>
          <TopBar
            name="Home"
            home="#home"
            pages={pages}
            status={
              <>
                <Select label="Shown" words={shownWords} value={shown} onChoose={setShown} />
                <p className="small soft">Saved a minute ago</p>
              </>
            }
          >
            <Button onPress={() => toast("Expense added")}>Add expense</Button>
          </TopBar>
          <div className="stack">
            <Days />
          </div>
        </section>
      </State>
    </>
  );
}

/** Made up, to show what the button keeps clear of. */
const reports = Array.from({ length: 40 }, (_, n) => ({ name: `Week ${n + 1}`, spent: `${120 + ((n * 37) % 90)} €` }));
const chores = Array.from({ length: 24 }, (_, n) => `Chore ${n + 1}`);
const entries = Array.from({ length: 60 }, (_, n) => `Entry ${n + 1}`);

export function BackToTops() {
  const [panel, setPanel] = useState<"wide" | "narrow" | null>(null);
  return (
    <>
      <State name="In a box" note="Scroll further than the box is high. This page's own does the same for the window.">
        <Band label="The days of June">
          <Days />
          <BackToTop />
        </Band>
      </State>
      <State
        name="Rows that are links"
        note="Each row opens its report wherever it is pressed. A strip at the right is kept for the button."
      >
        <div className="to-top-strip">
          <ul className="ruled">
            {reports.map(({ name, spent }, n) => (
              <li key={name} className="row link-row">
                <a href={`#report-${n + 1}`}>{name}</a>
                <span className="figures">{spent}</span>
              </li>
            ))}
          </ul>
        </div>
      </State>
      <State name="Above a footer" note="Scroll inside: the button stays above the line at the bottom.">
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to reach what scrolls */}
        <section className="window" aria-label="A list with a footer" tabIndex={0}>
          <div className="stack">
            <Days />
          </div>
          <BackToTop />
          <p className="demo-foot soft">30 days, last changed today</p>
        </section>
      </State>
      <State
        name="Over cards"
        note="A panel at the side has its own button. The page's own stays off the panel, and the cards under it do not count."
      >
        <div className="stack">
          <div className="across">
            <Button onPress={() => setPanel("wide")}>Open the panel</Button>
            <Button onPress={() => setPanel("narrow")}>Open a narrow panel</Button>
          </div>
          <ul className="chore-cards">
            {chores.map((chore) => (
              <li key={chore} draggable>
                <Button onPress={() => toast(`${chore} done`)}>{chore}</Button>
              </li>
            ))}
          </ul>
        </div>
        {panel && (
          <aside className={`demo-panel ${panel}`} aria-label="Log">
            <div className="stack">
              <Button onPress={() => setPanel(null)}>Close</Button>
              <ul className="ruled">
                {entries.map((entry) => (
                  <li key={entry} className="row">
                    {entry}
                  </li>
                ))}
              </ul>
            </div>
            <BackToTop />
          </aside>
        )}
      </State>
    </>
  );
}

/** Its name, its width beside the others and how many chores it has at first. */
const board = [
  ["To do", 1.2, 40],
  ["Shopping", 1, 4],
  ["Doing", 1.5, 3],
  ["Waiting for an answer", 1, 2],
  ["Ready to check", 1, 2],
  ["Done", 1.1, 16],
] as const;

const CHORE = "text/x-chore";

export function ScrollColumnsDemo() {
  const [chores, setChores] = useState(() =>
    board.flatMap(([column, , count]) =>
      Array.from({ length: count }, (_, n) => ({ name: `${column}: chore ${n + 1}`, column: column as string })),
    ),
  );
  const dragged = useRef("");
  const move = (name: string, to: string): void =>
    setChores((all) => [
      ...all.filter((chore) => chore.name !== name),
      ...all.filter((chore) => chore.name === name).map((chore) => ({ ...chore, column: to })),
    ]);
  return (
    <State
      wide
      name="A board"
      note="Drag a chore to another list, or press it to move it. In a narrow window the lists follow one another."
    >
      <ScrollColumns
        label="Chores"
        className="chore-board"
        narrowest={8}
        sideways
        fill
        edges
        columns={board.map(([column, share]) => {
          const inIt = chores.filter((chore) => chore.column === column);
          return {
            id: column.toLowerCase().replaceAll(" ", "-"),
            name: column,
            share,
            count: inIt.length,
            accepts: (data) => data.types.includes(CHORE) && !inIt.some((chore) => chore.name === dragged.current),
            onDrop: (event) => move(event.dataTransfer.getData(CHORE), column),
            children: (
              <ul>
                {inIt.map(({ name }) => (
                  <li
                    key={name}
                    draggable
                    onDragStart={(event) => {
                      dragged.current = name;
                      event.dataTransfer.setData(CHORE, name);
                    }}
                  >
                    <Menu
                      name={name}
                      label={`Move ${name}`}
                      items={board
                        .filter(([to]) => to !== column)
                        .map(([to]) => ({ name: to, act: () => move(name, to) }))}
                    />
                  </li>
                ))}
              </ul>
            ),
          };
        })}
      />
    </State>
  );
}
