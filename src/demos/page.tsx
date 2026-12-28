import { useState } from "react";
import { BackToTop, Band, Button, Entrance, Menu, PageHead, ScrollColumns, TopBar, toast } from "../../petal";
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

export function TopBars() {
  const [month, setMonth] = useState("June");
  return (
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
  );
}

export function BackToTops() {
  return (
    <State name="In a box" note="Scroll further than the box is high. This page's own does the same for the window.">
      <Band label="The days of June">
        <Days />
        <BackToTop />
      </Band>
    </State>
  );
}

const board = [
  ["todo", "To do", 24],
  ["doing", "Doing", 3],
  ["done", "Done", 16],
] as const;

export function ScrollColumnsDemo() {
  return (
    <State wide name="A board" note="Each list scrolls by itself. In a narrow window they follow one another.">
      <ScrollColumns
        label="Chores"
        columns={board.map(([id, name, count]) => ({
          id,
          name,
          children: (
            <ul className="ruled">
              {Array.from({ length: count }, (_, n) => `${name}: chore ${n + 1}`).map((chore) => (
                <li key={chore} className="row">
                  {chore}
                </li>
              ))}
            </ul>
          ),
        }))}
      />
    </State>
  );
}
