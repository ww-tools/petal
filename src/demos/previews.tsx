/* Each shared part, small and working, for the start page. */

import {
  Avatars,
  BackToTop,
  Band,
  Button,
  Carousel,
  Check,
  Choices,
  Confirm,
  Contents,
  Count,
  DateField,
  Dialog,
  EditableText,
  Empty,
  Entrance,
  Field,
  Fold,
  Form,
  Handle,
  Help,
  Hold,
  IconSwap,
  Labeled,
  Link,
  List,
  type Look,
  lookChoices,
  Menu,
  Meter,
  Opening,
  PageHead,
  Radios,
  Reveal,
  Rolling,
  ScrollColumns,
  Select,
  SideList,
  Skeleton,
  Slider,
  Switch,
  Snippet,
  setLook,
  Table,
  Tabs,
  Tooltip,
  TopBar,
  Trail,
  toast,
  useLook,
  useReorder,
  useSaved,
  Warning,
  When,
  Working,
  WritingBox,
} from "petal";
import { type ComponentType, useState } from "react";
import { slowly } from "./State";
import "./previews.css";

interface PreviewProps {
  /** The product's router (see Link). */
  go: (to: string) => void;
}

const say = (text: string) => () => toast(text);

function Buttons() {
  const [liked, setLiked] = useSaved<boolean>(false, () => slowly(500));
  return (
    <div className="across">
      <Button onPress={() => slowly(1800).then(say("Saved"))}>Save</Button>
      <Button pressed={liked} onPress={() => setLiked(!liked)}>
        Like
      </Button>
    </div>
  );
}

const repeats = [
  { label: "Every month", effect: "Added on the first." },
  { label: "Just once", effect: "Only this month." },
];

function ChoiceSet() {
  const [chosen, setChosen] = useState<number>();
  return <Choices label="How often?" choices={repeats} chosen={chosen} onChoose={setChosen} />;
}

function OneField() {
  const [email, setEmail] = useState("anna@example");
  const wrong = email.includes(".") ? undefined : "Add the ending, such as .org.";
  return <Field label="Email" type="email" value={email} onChange={setEmail} error={wrong} />;
}

function Day() {
  const [day, setDay] = useState("2027-05-03");
  return <DateField label="Leaving" value={day} onSave={setDay} />;
}

function Words() {
  const [words, setWords] = useState("Summer by the lake");
  return (
    <EditableText
      label="Name of the trip"
      value={words}
      onSave={(next) => {
        setWords(next);
        return true;
      }}
    />
  );
}

function ShortForm() {
  const [name, setName] = useState("");
  return (
    <Form
      label="Invite"
      send="Send invitation"
      kind="second"
      onSend={() => (name.trim() ? slowly(800).then(say("Invitation sent")) : "Write a name first.")}
    >
      <Field label="Name" value={name} onChange={setName} />
    </Form>
  );
}

function Days() {
  const [day, setDay] = useState("Today");
  return (
    <Labeled name="Day" set>
      <div className="across">
        {["Today", "Yesterday"].map((one) => (
          <Button key={one} pressed={day === one} onPress={() => setDay(one)}>
            {one}
          </Button>
        ))}
      </div>
    </Labeled>
  );
}

const splits = { even: "Evenly", shares: "Shares", exact: "Exact" };

function Split() {
  const [split, setSplit] = useState<keyof typeof splits>("even");
  return <Radios label="Split the bill" words={splits} value={split} onChoose={setSplit} />;
}

function Moves() {
  const [move, setMove] = useState(12);
  return <Slider label="Move" max={40} value={move} onChange={setMove} words={(n) => `Move ${n} of 40`} />;
}

const rounds = { week: "Every week", month: "Every month", year: "Every year" };

function Repeats() {
  const [round, setRound] = useState<keyof typeof rounds>("month");
  return <Select label="Repeats" words={rounds} value={round} onChoose={setRound} />;
}

function Note() {
  const [words, setWords] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  return <WritingBox label="Note" value={words} onChange={setWords} files={files} onFiles={setFiles} />;
}

function Paid() {
  const [paid, setPaid] = useState(false);
  return <Check label="Paid" checked={paid} onChange={setPaid} />;
}

function Reminders() {
  const [on, setOn] = useState(true);
  return <Switch label="Reminders" checked={on} onChange={setOn} />;
}

function PhotoMenu() {
  return (
    <Menu
      name="Photo ▾"
      label="What to do with the photo"
      items={[
        { name: "Rename", act: say("Renamed") },
        { name: "Share", items: [{ name: "Copy link", act: say("Link copied") }] },
        { name: "Delete", forever: true, act: say("Photo deleted") },
      ]}
    />
  );
}

function Tooltips() {
  return (
    <div className="across">
      <Tooltip text="Only you see this">
        <Button onPress={say("Kept as a draft")}>Draft</Button>
      </Tooltip>
      <Tooltip text="Out of the way, not gone">
        <Button onPress={say("Archived")}>Archive</Button>
      </Tooltip>
    </div>
  );
}

function Question() {
  const [open, setOpen] = useState(false);
  const close = (): void => setOpen(false);
  return (
    <>
      <Button onPress={() => setOpen(true)}>Leave group</Button>
      <Dialog title="Leave this group?" open={open} onClose={close}>
        <p>You can join again with a new invitation.</p>
        <div className="across">
          <Button onPress={close}>Stay</Button>
        </div>
      </Dialog>
    </>
  );
}

function Helps() {
  return (
    <div className="across">
      <span>Your share</span>
      <Help about="your share">
        <p>The bill is split between everyone who was there.</p>
      </Help>
    </div>
  );
}

const week = [
  ["Monday", 24],
  ["Tuesday", 8],
  ["Wednesday", 41],
  ["Thursday", 3],
  ["Friday", 60],
] as const;

function Chart() {
  return (
    // biome-ignore lint/a11y/useSemanticElements: an SVG cannot be a fieldset
    <svg viewBox="0 0 220 72" width="100%" height="72" role="group" aria-label="Spent each day">
      {week.map(([day, spent], i) => {
        const words = `${day}: ${spent}`;
        return (
          // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: a bar is a picture the keyboard reaches
          <g key={day} data-tip={words} tabIndex={0} role="img" aria-label={words}>
            <rect x={i * 44} width="44" height="72" fill="transparent" />
            <rect x={i * 44 + 8} y={72 - spent} width="28" height={spent} fill="var(--line)" />
          </g>
        );
      })}
    </svg>
  );
}

function Links({ go }: PreviewProps) {
  return (
    <Link className="button" href="/parts/list" go={go}>
      Open List
    </Link>
  );
}

interface Thing {
  id: string;
  name: string;
}
const things = (...names: string[]): Thing[] => names.map((name) => ({ id: name, name }));
const id = (thing: Thing): string => thing.id;
const name = (thing: Thing): string => thing.name;

function Shopping() {
  const [rows, setRows] = useState(() => things("Bread", "Coffee"));
  return (
    <List
      label="Shopping"
      items={rows}
      id={id}
      name={name}
      onReorder={setRows}
      actions={(thing) => [
        { name: "Delete", forever: true, act: () => setRows((all) => all.filter((t) => t.id !== thing.id)) },
      ]}
      empty={
        <Empty text="Nothing to buy.">
          <Button onPress={() => setRows(things("Bread", "Coffee"))}>Fill again</Button>
        </Empty>
      }
    >
      {name}
    </List>
  );
}

function Chores() {
  const [rows, setRows] = useState(() => things("Sweep", "Water"));
  const order = useReorder(rows, id, name, setRows);
  return (
    <ul ref={order.list} className={order.held ? "list sorting" : "list"} aria-label="Chores">
      {rows.map((thing) => (
        <li key={thing.id} {...order.row(thing.id)}>
          <div className="row-main">
            <Handle order={order} id={thing.id} />
            <div className="row-body">{thing.name}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

const bought = [
  { id: "wood", what: "Firewood", amount: "24.00" },
  { id: "salt", what: "Salt", amount: "1.20" },
];

function Costs() {
  return (
    <Table
      label="Costs in small"
      rows={bought}
      id={(cost) => cost.id}
      columns={[
        { id: "what", name: "What", cell: (cost) => cost.what },
        { id: "amount", name: "Amount", number: true, cell: (cost) => cost.amount },
      ]}
      // The tile is narrow, and two short columns fit all the same.
      stack={14}
    />
  );
}

const chores = ["Firewood", "Salt"];

function Folding() {
  const [items, setItems] = useState(chores);
  return (
    <>
      <ul className="ruled">
        {items.map((item) => (
          <Fold
            key={item}
            className="across"
            onRemove={() => slowly(500)}
            onGone={() => setItems((all) => all.filter((other) => other !== item))}
          >
            {(remove) => (
              <>
                <span>{item}</span>
                <Button kind="bare" label={`Remove ${item}`} onPress={remove}>
                  Remove
                </Button>
              </>
            )}
          </Fold>
        ))}
      </ul>
      {items.length === 0 && <Button onPress={() => setItems(chores)}>Fill again</Button>}
    </>
  );
}

const june = Array.from({ length: 16 }, (_, n) => `${n + 1} June`);

function Dates() {
  return (
    <ul className="ruled">
      {june.map((day) => (
        <li key={day}>{day}</li>
      ))}
    </ul>
  );
}

function Diary() {
  return (
    <div className="preview-band">
      <Band label="Diary">
        <Dates />
      </Band>
    </div>
  );
}

function TabSet() {
  return (
    <Tabs name="preview-tabs" words={{ open: "Open", paid: "Paid", all: "All" }}>
      {(open) => <p>{{ open: "Two bills are open.", paid: "Five are paid.", all: "Seven bills." }[open]}</p>}
    </Tabs>
  );
}

const trips = [
  { id: "lake", name: "The lake", when: "June", story: "Four days and one boat." },
  { id: "hills", name: "The hills", when: "August", story: "Up on foot, down by bus." },
];
type Trip = (typeof trips)[number];
const tripId = (trip: Trip): string => trip.id;
const tripName = (trip: Trip): string => trip.name;

function Cards() {
  return (
    <Opening
      name="preview-trip"
      label="Trips"
      items={trips}
      id={tripId}
      title={tripName}
      card={(trip) => <span className="soft">{trip.when}</span>}
      page={(trip) => <p>{trip.story}</p>}
    />
  );
}

function Leafing() {
  return (
    <div className="preview-carousel">
      <Carousel label="Trips to leaf through" items={trips} id={tripId} name={tripName}>
        {(trip) => (
          <>
            <p>
              <strong>{trip.name}</strong>
            </p>
            <p className="soft">{trip.when}</p>
          </>
        )}
      </Carousel>
    </div>
  );
}

const people = things("Anna Berg", "Ben Costa", "Chloé Dubois");

function Together() {
  return <Avatars label="On the trip" people={people} />;
}

function Messages() {
  return (
    <div className="across">
      <Button onPress={say("Expense added")}>Show news</Button>
      <Button onPress={() => toast("That was not sent. Try again.", "problem")}>Show a problem</Button>
    </div>
  );
}

function Nothing() {
  const [count, setCount] = useState(0);
  if (count)
    return (
      <div className="across">
        <span>Firewood, 24.00</span>
        <Button onPress={() => setCount(0)}>Take it away</Button>
      </div>
    );
  return (
    <Empty text="No expenses yet.">
      <Button onPress={() => setCount(1)}>Add expense</Button>
    </Empty>
  );
}

function Partly() {
  return <Warning>Saved, but 2 rows had no date.</Warning>;
}

function Rows() {
  return <Skeleton rows={3} height={36} />;
}

const expenses = ["Firewood, 24.00", "Salt, 1.20"];

function Fetched() {
  const [data, setData] = useState<string[] | undefined>(expenses);
  return (
    <div className="stack">
      <When data={data} rows={2} height={36}>
        {(rows) => (
          <ul className="ruled">
            {rows.map((row) => (
              <li key={row} className="across">
                {row}
              </li>
            ))}
          </ul>
        )}
      </When>
      <div>
        <Button
          onPress={async () => {
            setData(undefined);
            await slowly(1800);
            setData(expenses);
          }}
        >
          Fetch again
        </Button>
      </div>
    </div>
  );
}

function Running() {
  const [began] = useState(() => Date.now() - 8000);
  return <Working what="Copying photos" since={began} progress={0.4} detail="24 of 60 photos" />;
}

function Sum() {
  const [sum, setSum] = useState(96);
  return (
    <div className="across">
      <Button onPress={() => setSum((n) => n - 7)}>Take 7</Button>
      <span className="big">
        <Rolling value={sum} />
      </span>
      <Button onPress={() => setSum((n) => n + 7)}>Add 7</Button>
    </div>
  );
}

function Bills() {
  const [open, setOpen] = useState(3);
  return (
    <div className="across">
      <span>
        Open bills <Count value={open} label="open bills" />
      </span>
      <Button onPress={() => setOpen((n) => n + 1)}>Add a bill</Button>
    </div>
  );
}

function Share() {
  return <Meter label="Games won" value={0.54} named />;
}

function Sums() {
  const [result, setResult] = useState<string>();
  const [checking, setChecking] = useState(false);
  const check = async (): Promise<void> => {
    setChecking(true);
    setResult(undefined);
    await slowly(1200);
    setResult("All seven bills add up.");
    setChecking(false);
  };
  return (
    <div className="stack">
      <div>
        <Button disabled={checking} onPress={check}>
          Check the sums
        </Button>
      </div>
      <Reveal checking={checking ? "Adding up" : "Not checked yet"} result={result} />
    </div>
  );
}

const icon = (path: string) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d={path} />
  </svg>
);
const icons = [icon("M4 2l10 6-10 6z"), icon("M3 2h4v12H3zM9 2h4v12H9z")] as const;

function Player() {
  const [playing, setPlaying] = useState(false);
  return (
    <Button onPress={() => setPlaying(!playing)}>
      <IconSwap swapped={playing} icons={icons} names={["Play", "Pause"]} />
    </Button>
  );
}

function Bar() {
  const [page, setPage] = useState("/preview/bills");
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to reach what scrolls
    <section className="preview-window" aria-label="A page with a top bar" tabIndex={0}>
      <TopBar
        name="Home"
        home="/preview/bills"
        go={setPage}
        pages={["Bills", "People"].map((shown) => {
          const href = `/preview/${shown.toLowerCase()}`;
          return { href, name: shown, current: page === href };
        })}
      />
      <Dates />
    </section>
  );
}

function Upward() {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to reach what scrolls
    <section className="preview-window" aria-label="A long list of days" tabIndex={0}>
      <Dates />
      <BackToTop />
    </section>
  );
}

const board = [
  ["todo", "To do", 9],
  ["done", "Done", 7],
] as const;

function Board() {
  return (
    <div className="preview-columns">
      <ScrollColumns
        label="Chores"
        columns={board.map(([key, title, count]) => ({
          id: key,
          name: title,
          children: (
            <ul className="ruled">
              {Array.from({ length: count }, (_, n) => (
                <li key={`${key}-${String(n)}`}>Chore {n + 1}</li>
              ))}
            </ul>
          ),
        }))}
      />
    </div>
  );
}

/** What is chosen here goes over what the address says, so it is taken out of the address. */
function Colors() {
  const look = useLook();
  const choose = (colors: Look["colors"]): void => {
    const url = new URL(location.href);
    url.searchParams.delete("colors");
    history.replaceState(history.state, "", url);
    setLook({ colors });
  };
  return <Select label="Colors of every page" words={lookChoices.colors} value={look.colors} onChoose={choose} />;
}

function Head() {
  return (
    <PageHead title="Expenses">
      <Button onPress={say("Invitation sent")}>Invite</Button>
    </PageHead>
  );
}

const view = "preview entrance";

function FirstView() {
  const [turn, setTurn] = useState(0);
  const again = (): void => {
    // Entrance remembers on this device that the view was seen.
    localStorage.removeItem(`entered ${view}`);
    setTurn((n) => n + 1);
  };
  return (
    <div className="stack">
      <Entrance key={turn} view={view}>
        <p>Welcome to the house.</p>
        <p>The key is under the blue pot.</p>
      </Entrance>
      <div>
        <Button onPress={again}>Show it again</Button>
      </div>
    </div>
  );
}

const shelves = [
  { name: "Food", items: ["Bread", "Coffee"] },
  { name: "House", items: ["Firewood", "Matches"] },
];
const shelfHref = (item: string): string => `/preview/${item.toLowerCase()}`;

function Beside() {
  const [page, setPage] = useState(shelfHref("Bread"));
  return (
    <div className="preview-side">
      <SideList
        held
        label="Things at home"
        find="Find a thing"
        go={setPage}
        groups={shelves.map((shelf) => ({
          name: shelf.name,
          items: shelf.items.map((item) => ({
            href: shelfHref(item),
            name: item,
            current: page === shelfHref(item),
          })),
        }))}
      />
    </div>
  );
}

const stops = ["Bread", "Coffee", "Lemons"];

function Steps() {
  const [at, setAt] = useState(1);
  const to = (step: number) => {
    const stop = stops[at + step];
    return stop === undefined ? undefined : { href: `/preview/${at + step}`, name: stop };
  };
  return (
    <Trail
      name={stops[at] ?? ""}
      group="Food"
      before={to(-1)}
      after={to(1)}
      go={(path) => setAt(Number(path.split("/").pop()))}
    />
  );
}

const rooms = [
  { id: "preview-contents-kitchen", name: "Kitchen", holds: "A stove and six cups." },
  { id: "preview-contents-attic", name: "Attic", holds: "Two beds." },
  { id: "preview-contents-shed", name: "Shed", holds: "The boat's oars." },
];

function Places() {
  return (
    <div className="stack">
      <Contents label="Rooms in small" items={rooms} />
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard has to reach what scrolls */}
      <section className="preview-window preview-rooms" aria-label="What the rooms hold" tabIndex={0}>
        {rooms.map((room) => (
          <p key={room.id} id={room.id}>
            {room.holds}
          </p>
        ))}
      </section>
    </div>
  );
}

function Code() {
  return <Snippet code={'<Check label="Paid" />'} />;
}

export const previews: Record<string, ComponentType<PreviewProps>> = {
  button: Buttons,
  choices: ChoiceSet,
  field: OneField,
  "date-field": Day,
  "writing-box": Note,
  "editable-text": Words,
  form: ShortForm,
  labeled: Days,
  radios: Split,
  select: Repeats,
  slider: Moves,
  check: Paid,
  switch: Reminders,
  hold: () => <Hold onHeld={say("Photo deleted")}>Delete photo</Hold>,
  confirm: () => <Confirm name="Delete group" onYes={say("Group deleted")} />,
  menu: PhotoMenu,
  tooltip: Tooltips,
  dialog: Question,
  help: Helps,
  tips: Chart,
  link: Links,
  list: Shopping,
  handle: Chores,
  table: Costs,
  fold: Folding,
  band: Diary,
  tabs: TabSet,
  opening: Cards,
  carousel: Leafing,
  avatars: Together,
  toast: Messages,
  empty: Nothing,
  warning: Partly,
  skeleton: Rows,
  when: Fetched,
  working: Running,
  rolling: Sum,
  count: Bills,
  meter: Share,
  reveal: Sums,
  "icon-swap": Player,
  "top-bar": Bar,
  "back-to-top": Upward,
  "scroll-columns": Board,
  look: Colors,
  "page-head": Head,
  entrance: FirstView,
  "side-list": Beside,
  trail: Steps,
  contents: Places,
  snippet: Code,
};
