import { useState } from "react";
import {
  Avatars,
  Band,
  Button,
  Carousel,
  Empty,
  Field,
  Handle,
  LinkTabs,
  List,
  Opening,
  Skeleton,
  Tabs,
  toast,
  useReorder,
} from "petal";
import { State, slowly } from "./State";

interface Thing {
  id: string;
  name: string;
}

const things = (...names: string[]): Thing[] => names.map((name) => ({ id: name, name }));
const id = (thing: Thing): string => thing.id;
const name = (thing: Thing): string => thing.name;

export function Lists() {
  const [rows, setRows] = useState(() => things("Bread", "Coffee", "Lemons"));
  const [long, setLong] = useState(() =>
    things(
      "Two large sacks of firewood for the stove in the room upstairs, from the farm",
      "Donaudampfschifffahrtsgesellschaftskapitänsmütze",
    ),
  );
  const [none, setNone] = useState<Thing[]>([]);
  const [failed, setFailed] = useState(true);
  const actions = (change: typeof setRows) => (thing: Thing) => [
    { name: "Mark as bought", act: () => toast(`${thing.name} is bought`) },
    { name: "Delete", forever: true, act: () => change((all) => all.filter((t) => t.id !== thing.id)) },
  ];
  const add = (): void =>
    setNone((all) => [...all, { id: String(Date.now()), name: `Thing number ${all.length + 1}` }]);
  return (
    <>
      <State name="Working" note="Drag a row by its grip. On touch, swipe it for its actions.">
        <List
          label="Shopping"
          items={rows}
          id={id}
          name={name}
          onReorder={setRows}
          actions={actions(setRows)}
          empty={
            <Empty text="Nothing to buy.">
              <Button onPress={() => setRows(things("Bread", "Coffee", "Lemons"))}>Fill the list again</Button>
            </Empty>
          }
        >
          {name}
        </List>
      </State>
      <State name="Empty">
        <List
          label="Wishes"
          items={none}
          id={id}
          name={name}
          actions={actions(setNone)}
          empty={
            <Empty text="No wishes yet.">
              <Button onPress={add}>Add a wish</Button>
            </Empty>
          }
        >
          {name}
        </List>
      </State>
      <State name="Disabled" note="What cannot be done with a row now is faded.">
        <List
          label="Already bought"
          items={things("Flour")}
          id={id}
          name={name}
          actions={() => [
            { name: "Mark as bought", disabled: true, act: () => toast("Bought again") },
            { name: "Delete", forever: true, disabled: true, act: () => toast("Deleted") },
          ]}
        >
          {name}
        </List>
      </State>
      <State name="Loading">
        <Skeleton rows={3} />
      </State>
      <State name="Error" note="What went wrong and what to do stands where the rows would be.">
        {failed ? (
          <div className="stack start">
            <p className="needs">The list could not be fetched. Check your connection and try again.</p>
            <Button onPress={() => slowly(800).then(() => setFailed(false))}>Try again</Button>
          </div>
        ) : (
          <List label="Fetched" items={things("Butter", "Salt")} id={id} name={name}>
            {name}
          </List>
        )}
      </State>
      <State name="Long words">
        <List label="Long things" items={long} id={id} name={name} onReorder={setLong} actions={actions(setLong)}>
          {name}
        </List>
      </State>
    </>
  );
}

/** Rows of a product's own, each moved by its Handle. */
function Ordered({ label, start, later }: { label: string; start: readonly Thing[]; later?: boolean }) {
  const [rows, setRows] = useState(start);
  const order = useReorder(rows, id, name, setRows);
  const places = (thing: Thing) => [
    {
      name: "Move to Later",
      act: () => {
        setRows((all) => all.filter((t) => t.id !== thing.id));
        toast(`${thing.name} is in Later`);
      },
    },
  ];
  return (
    <>
      <ul ref={order.list} className={order.held ? "list sorting" : "list"} aria-label={label}>
        {rows.map((thing) => (
          <li key={thing.id} {...order.row(thing.id)}>
            <div className="row-main">
              <Handle order={order} id={thing.id} places={later ? places(thing) : undefined} />
              <div className="row-body">{thing.name}</div>
            </div>
          </li>
        ))}
      </ul>
      {rows.length === 0 && <p className="soft">Nothing left for now.</p>}
      <p className="unseen" aria-live="assertive">
        {order.said}
      </p>
    </>
  );
}

export function Handles() {
  return (
    <>
      <State name="Working" note="Press a handle for its menu, or drag it. With a finger, rest on it first.">
        <Ordered
          label="Chores"
          start={things("Water the plants", "Sweep the stairs", "Buy stamps", "Air the cellar")}
        />
      </State>
      <State name="Other places" note="A product adds places of its own to the menu.">
        <Ordered label="Today" start={things("Call the baker", "Mend the gate")} later />
      </State>
      <State name="Long words">
        <Ordered
          label="Long chores"
          start={things(
            "Two large sacks of firewood for the stove in the room upstairs, from the farm",
            "Donaudampfschifffahrtsgesellschaftskapitänsmütze",
          )}
        />
      </State>
    </>
  );
}

const days = Array.from({ length: 30 }, (_, i) => `${i + 1} June: swimming, then dinner outside`);

export function Bands() {
  return (
    <>
      <State name="Working" note="Scroll past its end: it gives a little and springs back.">
        <Band label="Diary">
          <ul className="ruled">
            {days.map((day) => (
              <li key={day} className="row">
                {day}
              </li>
            ))}
          </ul>
        </Band>
      </State>
      <State name="Short" note="With little in it, nothing scrolls.">
        <Band label="This week">
          <ul className="ruled">
            {days.slice(0, 2).map((day) => (
              <li key={day} className="row">
                {day}
              </li>
            ))}
          </ul>
        </Band>
      </State>
      <State name="Long words">
        <Band label="Long notes">
          <p>Donaudampfschifffahrtsgesellschaftskapitänswitwenversicherungsgesellschaft came by for coffee.</p>
        </Band>
      </State>
    </>
  );
}

const jugs = { small: ["A small jug", 56], medium: ["A medium jug", 80], large: ["A large jug", 112] } as const;

/** A drawing that stands on one line in every size, so that the tabs below it do not move. */
function Jug({ size }: { size: keyof typeof jugs }) {
  const [name, height] = jugs[size];
  return (
    <svg role="img" aria-label={name} viewBox="0 0 120 112" width="120" height="112">
      <g
        transform={`translate(60 112) scale(${height / 112}) translate(-60 -112)`}
        fill="var(--tab)"
        stroke="var(--line)"
        strokeWidth="3"
        strokeLinejoin="round"
      >
        <path d="M84 40c26 0 26 44 0 48" fill="none" />
        <path d="M34 8h52l-6 22c14 20 16 58 2 80H38c-14-22-12-60 2-80L34 14 24 8z" />
      </g>
    </svg>
  );
}

/** Holds its own words: they last only as long as it stays in the page. */
function Wish({ label }: { label: string }) {
  const [words, setWords] = useState("");
  return <Field label={label} value={words} onChange={setWords} />;
}

interface ViewsProps {
  label: string;
  /** What the view is called in the address. */
  name: string;
  views: Record<string, string>;
  initial?: string;
}

/** Links to views of this page, which the address tells apart. Back and forward draw the whole catalogue anew. */
function Views({ label, name, views, initial }: ViewsProps) {
  const [, setTurn] = useState(0);
  const address = new URL(location.href);
  const open = address.searchParams.get(name) ?? initial ?? Object.keys(views)[0];
  const to = (key: string): string => {
    address.searchParams.set(name, key);
    return `${address.pathname}${address.search}`;
  };
  return (
    <LinkTabs
      label={label}
      tabs={Object.entries(views).map(([key, words]) => ({ href: to(key), name: words, current: key === open }))}
      go={(next) => {
        const same = new URL(next, location.href).href === location.href;
        history[same ? "replaceState" : "pushState"](history.state, "", next);
        setTurn((turn) => turn + 1);
      }}
    />
  );
}

export function TabSets() {
  return (
    <>
      <State name="Working" note="The open tab is kept in the address.">
        <Tabs name="money" words={{ open: "Open", paid: "Paid", all: "All" }}>
          {(open) => <p>{{ open: "Two bills are open.", paid: "Five bills are paid.", all: "Seven bills." }[open]}</p>}
        </Tabs>
      </State>
      <State name="Long words" note="A row of long names scrolls sideways.">
        <Tabs
          name="house"
          words={{
            a: "Everything we still have to buy",
            b: "Who sleeps in which room",
            c: "What broke and who will mend it",
          }}
        >
          {(open) => <p>{{ a: "Firewood and salt.", b: "Anna has the attic.", c: "The gate. Ben." }[open]}</p>}
        </Tabs>
      </State>
      <State name="A picture above" note="It follows the chosen tab, which is not kept in the address.">
        <Tabs
          words={{ small: "Small", medium: "Medium", large: "Large" }}
          initial="medium"
          above={(size) => <Jug size={size} />}
        >
          {(size) => (
            <p>{{ small: "Holds two cups.", medium: "Holds four cups.", large: "Holds eight cups." }[size]}</p>
          )}
        </Tabs>
      </State>
      <State name="Keeps what was typed" note="Type in one tab, open the other and come back.">
        <Tabs words={{ bread: "Bread", drinks: "Drinks" }} keep>
          {(open) => <Wish label={{ bread: "Which bread", drinks: "Which drinks" }[open]} />}
        </Tabs>
      </State>
      <State name="Links to views" note="Each view has its own address, so the back button returns to the one before.">
        <Views label="House" name="view" views={{ rooms: "Rooms", people: "People", money: "Money" }} />
      </State>
      <State name="Links with long words" note="The current one is brought into sight.">
        <div className="narrow">
          <Views
            label="Around the house"
            name="chore"
            initial="mend"
            views={{
              buy: "Everything we still have to buy",
              sleep: "Who sleeps in which room",
              mend: "What broke and who will mend it",
            }}
          />
        </div>
      </State>
    </>
  );
}

const trips = [
  { id: "lake", name: "The lake", when: "June", story: "Four days, one boat and a great deal of rain." },
  { id: "hills", name: "The hills", when: "August", story: "We walked up twice and came down by bus." },
  {
    id: "long",
    name: "Donaudampfschifffahrtsgesellschaft and the long way home by night",
    when: "October",
    story: "The ferry did not run, so we went round the whole lake and arrived at breakfast.",
  },
];

export function Openings() {
  return (
    <>
      <State name="Working, with long words" note="The open card is kept in the address; going back closes it.">
        <Opening
          name="trip"
          label="Trips"
          items={trips}
          id={(trip) => trip.id}
          title={(trip) => trip.name}
          card={(trip) => <span className="soft">{trip.when}</span>}
          page={(trip) => <p>{trip.story}</p>}
        />
      </State>
      <State name="Empty">
        <Empty text="No trips yet.">
          <Button onPress={() => toast("A trip would be added here")}>Add a trip</Button>
        </Empty>
      </State>
    </>
  );
}

const slide = (thing: (typeof trips)[number]) => (
  <div className="stack">
    <h3>{thing.name}</h3>
    <p>{thing.story}</p>
  </div>
);

export function Carousels() {
  return (
    <>
      <State name="Working, with long words" note="Use the buttons, the arrow keys or a swipe.">
        <Carousel label="Trips" items={trips} id={(t) => t.id} name={(t) => t.name}>
          {slide}
        </Carousel>
      </State>
      <State name="One only">
        <Carousel label="Last trip" items={trips.slice(0, 1)} id={(t) => t.id} name={(t) => t.name}>
          {slide}
        </Carousel>
      </State>
      <State name="Empty" note="With nothing to show it takes no room, so say so in its place.">
        <Empty text="No trips to leaf through.">
          <Button onPress={() => toast("A trip would be added here")}>Add a trip</Button>
        </Empty>
      </State>
    </>
  );
}

const people = things(
  "Anna Berg",
  "Ben Costa",
  "Chloé Dubois",
  "Deniz Ekin",
  "Emil Fors",
  "Farah Gill",
  "Gus Holm",
  "Hana Ito",
);

export function AvatarSets() {
  return (
    <>
      <State name="Working" note="Point at them, tab to them or tap them to read the names.">
        <Avatars label="On the trip" people={people.slice(0, 3)} />
      </State>
      <State name="More than fit">
        <Avatars label="In the group" people={people} />
      </State>
      <State name="Long words">
        <Avatars
          label="Guests"
          people={things(
            "Maximiliane Theodora von Donaudampfschifffahrtsgesellschaft",
            "Bartholomew Featherstonehaugh",
          )}
        />
      </State>
      <State name="Empty" note="With nobody, say so in words.">
        <p className="soft">Nobody has joined yet.</p>
      </State>
    </>
  );
}
