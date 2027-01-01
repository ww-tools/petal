import {
  Button,
  Check,
  Confirm,
  DateField,
  Field,
  Form,
  Hold,
  Select,
  Slider,
  Switch,
  toast,
  useDraft,
  useSaved,
  WritingBox,
} from "petal";
import { type FormEvent, type SyntheticEvent, useId, useRef, useState } from "react";
import { failing, State, slowly } from "./State";

function Like({ label, save }: { label: string; save: (next: boolean) => Promise<unknown> }) {
  const [liked, setLiked] = useSaved<boolean>(false, save);
  return (
    <Button pressed={liked} onPress={() => setLiked(!liked)}>
      {label}
    </Button>
  );
}

function SendsForm() {
  const [message, setMessage] = useState("The firewood has arrived.");
  const [busy, setBusy] = useState(false);
  const send = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    await slowly(3000);
    setBusy(false);
    toast("Message sent");
  };
  return (
    <form className="stack narrow" onSubmit={send}>
      <Field label="Message to the group" value={message} onChange={setMessage} />
      <div>
        <Button submit busy={busy}>
          Send message
        </Button>
      </div>
    </form>
  );
}

/** A small page, drawn. */
function SmallPage({ lines }: { lines: number }) {
  return (
    <svg className="small-page" width="48" height="64" viewBox="0 0 48 64" aria-hidden="true">
      <rect x="0.5" y="0.5" width="47" height="63" />
      {Array.from({ length: lines }, (_, line) => 12 + line * 9).map((y) => (
        <path key={y} d={`M8 ${y}h32`} />
      ))}
    </svg>
  );
}

const pages = [
  { words: "Page 1", lines: 5 },
  { words: "Page 2", lines: 3 },
  { words: "Page 3", lines: 4 },
];

const boxes = ["Name", "Everyone who shared the house by the lake with us during the whole of last summer"];

function CurrentOnes() {
  const [page, setPage] = useState(0);
  const [box, setBox] = useState(0);
  return (
    <div className="stack">
      <div className="across">
        {pages.map(({ words, lines }, index) => (
          <Button
            key={words}
            current={page === index && "page"}
            picture={<SmallPage lines={lines} />}
            onPress={() => setPage(index)}
          >
            {words}
          </Button>
        ))}
      </div>
      <div className="stack narrow">
        {boxes.map((words, index) => (
          <Button key={words} current={box === index && "step"} onPress={() => setBox(index)}>
            {words}
          </Button>
        ))}
      </div>
    </div>
  );
}

function Unfolds({ words, children }: { words: string; children: string }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const id = useId();
  const close = () => {
    setOpen(false);
    opener.current?.focus();
  };
  return (
    <div className="stack narrow">
      <div>
        <Button ref={opener} expanded={open} controls={id} onPress={() => setOpen(!open)}>
          {words}
        </Button>
      </div>
      <div id={id} className="stack" hidden={!open}>
        <p>{children}</p>
        <div>
          <Button kind="bare" onPress={close}>
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}

const dot = (
  <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden="true">
    <circle cx="4" cy="4" r="4" fill="currentColor" />
  </svg>
);

/** A made-up signature. */
const signature = (
  <svg className="signature" width="160" height="48" viewBox="0 0 160 48" aria-hidden="true">
    <path d="M8 36C14 14 24 4 27 10s-8 28-13 28 2-16 16-18 8 8 2 9 10 3 16-6-2 14 5 13 9-13 14-13-1 12 5 12 10-22 16-26-6 27 0 27 9-14 15-13 2 12 9 11 14-8 30-12" />
    <path d="M30 43c34-4 74-5 116-3" />
  </svg>
);

export function Buttons() {
  return (
    <>
      <State name="Kinds" note="One main button on a page; the others are second or bare.">
        <div className="across">
          <Button kind="main" onPress={() => toast("Expense added")}>
            Add expense
          </Button>
          <Button onPress={() => toast("Copied")}>Copy link</Button>
          <Button kind="bare" onPress={() => toast("Nothing changed")}>
            Cancel
          </Button>
        </div>
      </State>
      <State name="Stays pressed" note="It shows at once and is saved after. The second one cannot be saved.">
        <div className="across">
          <Like label="Like" save={() => slowly(500)} />
          <Like label="Like without a connection" save={failing} />
        </div>
      </State>
      <State name="Loading" note="While it works, pressing again does nothing.">
        <Button onPress={() => slowly(2500).then(() => toast("Saved"))}>Save slowly</Button>
      </State>
      <State name="Error">
        <Button onPress={failing}>Save without a connection</Button>
      </State>
      <State name="Sends a form" note="Press the button or Enter in the field. While it sends, neither sends again.">
        <SendsForm />
      </State>
      <State name="Disabled">
        <Button disabled onPress={() => {}}>
          Send again
        </Button>
      </State>
      <State name="The current one" note="It has the mark of a pressed button and keeps its width.">
        <CurrentOnes />
      </State>
      <State name="Unfolds something" note="“Close” gives the focus back to the button that opened.">
        <div className="stack">
          <Unfolds words="Show who paid">Anna paid for the firewood, Bo for the boat.</Unfolds>
          <Unfolds words="Show everything that was agreed about the house, the boat and the firewood">
            We share the firewood equally.
          </Unfolds>
        </div>
      </State>
      <State name="A picture above its name" note="The words name the button; the picture is only to look at.">
        <div className="across">
          <Button picture={signature} onPress={() => slowly(2500).then(() => toast("Signed"))}>
            Sign as Anna Berg
          </Button>
          <Button picture={signature} onPress={() => toast("Signed")}>
            Sign for the whole association of neighbours around the lake
          </Button>
        </div>
      </State>
      <State name="Long words">
        <Button onPress={() => toast("Added")}>
          Add the electricity, water and heating bill for the whole of last winter
        </Button>
      </State>
      <State name="Underlined" note="A class of the product's own sets the line, and it shows under the words.">
        <Button kind="bare" className="underlined" onPress={() => toast("The house rules are open")}>
          Read the house rules
        </Button>
      </State>
      <State name="One sign" note="On a touch screen each is wide enough for a finger.">
        <div className="across">
          <Button label="One less" onPress={() => toast("One less")}>
            −
          </Button>
          <Button label="One more" onPress={() => toast("One more")}>
            +
          </Button>
          <Button label="Move up" onPress={() => toast("Moved up")}>
            ↑
          </Button>
          <Button label="Move down" onPress={() => toast("Moved down")}>
            ↓
          </Button>
          <Button label="Add a dot" picture={dot} onPress={() => slowly(2500).then(() => toast("Dot added"))}>
            +
          </Button>
        </div>
      </State>
      <State name="Beside long text" note="In a row that does not wrap, the button is never narrower than its words.">
        <div className="beside">
          <p>Your changes to the house rules are kept on this phone until you save them for everyone in the house.</p>
          <Button onPress={() => toast("Saved")}>Save changes</Button>
        </div>
      </State>
    </>
  );
}

function Examples() {
  const [who, setWho] = useState("");
  const [what, setWhat] = useState("");
  return (
    <div className="stack narrow">
      <Field label="Who paid" placeholder="Such as Anna Berg" value={who} onChange={setWho} />
      <Field
        label="What was agreed"
        long
        placeholder="Such as: we share the firewood equally, and whoever uses the boat last brings it ashore."
        value={what}
        onChange={setWhat}
      />
    </div>
  );
}

function NumberKeys() {
  const [sum, setSum] = useState("");
  const [readings, setReadings] = useState("");
  return (
    <div className="stack narrow">
      <Field label="Sum" inputMode="decimal" placeholder="Such as 24.50" value={sum} onChange={setSum} />
      <Field
        label="Meter readings, one on each line, the oldest at the top"
        long
        inputMode="numeric"
        placeholder="Such as 10482"
        value={readings}
        onChange={setReadings}
      />
    </div>
  );
}

function Limit() {
  const [letters, setLetters] = useState("");
  return (
    <div className="narrow">
      <Field label="Ticket letters" maxLength={3} placeholder="Such as PET" value={letters} onChange={setLetters} />
    </div>
  );
}

function NameBeside() {
  const [nights, setNights] = useState("2");
  return (
    <div className="across">
      <span>Nights at the lake</span>
      <Field label="Nights at the lake" labelUnseen inputMode="numeric" value={nights} onChange={setNights} />
    </div>
  );
}

/** A person's document has a font of its own. */
const theirs = { fontFamily: "Georgia, serif", fontSize: "var(--head)" }; // design: the font of a document, not ours

function DocumentText() {
  const [title, setTitle] = useState("שלום לכולם");
  const [text, setText] = useState("אנחנו מחלקים את עצי ההסקה שווה בשווה.");
  const [cursor, setCursor] = useState("Click in a box to see where the cursor is.");
  const where = ({ currentTarget }: SyntheticEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { selectionStart: from, selectionEnd: to, value } = currentTarget;
    if (from === null || to === null) return;
    setCursor(
      from === to
        ? `The cursor is after ${from} of ${value.length} characters.`
        : `Characters ${from + 1} to ${to} of ${value.length} are selected.`,
    );
  };
  return (
    <div className="stack narrow">
      <Field label="Heading in the letter" dir="rtl" font={theirs} value={title} onChange={setTitle} onSelect={where} />
      <Field label="Text in the letter" long dir="rtl" font={theirs} value={text} onChange={setText} onSelect={where} />
      <p className="soft figures" role="status">
        {cursor}
      </p>
    </div>
  );
}

export function Fields() {
  const [name, setName] = useState("Anna Berg");
  const [amount, setAmount] = useState("24");
  const [day, setDay] = useState("2026-12-24");
  const [note, setNote] = useState("");
  const [email, setEmail] = useState("anna@example");
  const [long, setLong] = useState("Donaudampfschifffahrtsgesellschaftskapitänswitwe and a few friends");
  const [sent, setSent] = useState("");
  const [tried, setTried] = useState(true);
  const wrong = email.includes(".") ? undefined : "Write the whole address, such as anna@example.org.";
  const send = (event: FormEvent): void => {
    event.preventDefault();
    setTried(true);
    setSent(wrong ? "" : email);
  };
  return (
    <>
      <State name="Working">
        <div className="stack narrow">
          <Field label="Name" value={name} onChange={setName} />
          <Field label="Amount" type="number" value={amount} onChange={setAmount} />
          <Field label="Day" type="date" value={day} onChange={setDay} />
        </div>
      </State>
      <State name="Empty">
        <div className="narrow">
          <Field label="Note" long value={note} onChange={setNote} />
        </div>
      </State>
      <State name="With an example" note="The example goes once something is typed; the name stays.">
        <Examples />
      </State>
      <State name="With a limit" note="It takes three letters and no more.">
        <Limit />
      </State>
      <State name="Name beside the box" note="The words beside it name it, so only screen readers get its own name.">
        <NameBeside />
      </State>
      <State name="Number keyboard" note="On a phone, the keys are numbers.">
        <NumberKeys />
      </State>
      <State name="Text of a document" note="Its own font and size, written from right to left.">
        <DocumentText />
      </State>
      <State name="Error" note="It says what is wrong and how to put it right, and shakes on each new try.">
        <form className="stack narrow" noValidate onSubmit={send}>
          <Field label="Email" type="email" value={email} onChange={setEmail} error={tried ? wrong : undefined} />
          <div className="across">
            <Button submit>Send invitation</Button>
            <p role="status">{sent && `Invitation sent to ${sent}`}</p>
          </div>
        </form>
      </State>
      <State name="Disabled">
        <div className="stack narrow">
          <Field label="Paid by" disabled value="Anna Berg" onChange={() => {}} />
          <Field label="What was agreed" long disabled value="We share the firewood equally." onChange={() => {}} />
        </div>
      </State>
      <State name="Long words">
        <div className="narrow">
          <Field label="Who was there, with everyone who came along later" long value={long} onChange={setLong} />
        </div>
      </State>
    </>
  );
}

function Reply() {
  const [words, setWords] = useDraft("catalogue-reply");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!words.trim() && !files.length) return "Write something or add a file.";
    setBusy(true);
    await slowly();
    setWords("");
    setFiles([]);
    setBusy(false);
    toast("Reply sent");
    return undefined;
  };
  return (
    <Form send="Send reply" kind="second" onSend={send}>
      <WritingBox label="Reply" value={words} onChange={setWords} files={files} onFiles={setFiles} disabled={busy} />
    </Form>
  );
}

// A grey that shows by day and by lamplight: it is the picture's own, as in a photo.
const jug =
  '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><path d="M15 12h18l-3 6c6 6 6 18-1 20H19c-7-2-7-14-1-20z" fill="gray"/></svg>'; /* design: the made-up picture's own color */ // petal: the made-up picture's own color, not the product's

/** A made-up picture and list, to show files without picking any. */
const examples = (): File[] => [
  new File([jug], "Jug.svg", { type: "image/svg+xml" }),
  new File(["Bread\nMilk\nFirewood\n"], "Shopping list.txt", { type: "text/plain" }),
];

interface Start {
  label: string;
  words: string;
  files?: () => File[];
  disabled?: boolean;
  error?: string;
}

/** A writing box that starts with something in it. */
function Written({ words, files: start = () => [], ...rest }: Start) {
  const [value, setValue] = useState(words);
  const [files, setFiles] = useState(start);
  return (
    <div className="narrow">
      <WritingBox value={value} onChange={setValue} files={files} onFiles={setFiles} {...rest} />
    </div>
  );
}

export function WritingBoxes() {
  return (
    <>
      <State name="Working" note="Add files, drop them here or paste them. A reload keeps the words, not the files.">
        <div className="narrow">
          <Reply />
        </div>
      </State>
      <State name="With files">
        <Written label="Note to the group" files={examples} words="Here is what we still need." />
      </State>
      <State name="Error">
        <Written label="Answer" words="" error="Write an answer or add a file." />
      </State>
      <State name="Disabled">
        <Written label="Sent message" files={examples} words="The firewood has arrived." disabled />
      </State>
      <State name="Long words">
        <Written
          label="What happened, with everything that was noticed along the way"
          files={() => [new File(["x".repeat(2_400_000)], "Donaudampfschifffahrtsgesellschaftskapitänswitwe.pdf")]}
          words="Donaudampfschifffahrtsgesellschaftskapitänswitwe"
        />
      </State>
    </>
  );
}

type Limits = Partial<Pick<Parameters<typeof DateField>[0], "min" | "max" | "disabled" | "error">>;

/** A date box with what was saved beside it. */
function Saved({ label, start, fails, ...rest }: { label: string; start: string; fails?: boolean } & Limits) {
  const [day, setDay] = useState(start);
  const save = async (next: string) => {
    if (fails) return failing();
    await slowly(500);
    setDay(next);
  };
  const words = day && new Date(day).toLocaleDateString(undefined, { dateStyle: "long", timeZone: "UTC" });
  return (
    <div className="across">
      <DateField label={label} value={day} onSave={save} {...rest} />
      <p role="status">
        Saved: <span className="figures">{words || "no date"}</span>
      </p>
    </div>
  );
}

export function DateFields() {
  return (
    <>
      <State name="Working" note="Saved on leaving the box or on Enter, or once a day is picked. Escape puts it back.">
        <Saved label="Leaving" start="2027-05-03" />
      </State>
      <State name="Empty">
        <Saved label="Coming back" start="" />
      </State>
      <State name="Between two days" note="A day outside May 2027 is not saved.">
        <Saved label="Day in May" start="2027-05-14" min="2027-05-01" max="2027-05-31" />
      </State>
      <State name="Cannot be saved" note="The old day comes back and a message says why.">
        <Saved label="Without a connection" start="2027-05-03" fails />
      </State>
      <State name="Error">
        <Saved label="Paid on" start="2027-05-20" error="Choose a day before the trip ends, 17 May 2027." />
      </State>
      <State name="Disabled">
        <Saved label="Settled on" start="2027-05-03" disabled />
      </State>
      <State name="Long words">
        <div className="narrow">
          <Saved label="The day everyone who shared the house has to have paid their share" start="2027-09-30" />
        </div>
      </State>
    </>
  );
}

const rounds = { week: "Every week", month: "Every month", year: "Every year" };
const places = {
  none: "No place",
  house: "The house by the lake",
  long: "When the old bakery at the corner of the market square opens in the morning",
};

const people = [
  { id: "anna", name: "Anna Berg" },
  { id: "bo", name: "Bo Lind" },
  { id: "carla", name: "Carla Nyström" },
];

export function Selects() {
  const [beside, setBeside] = useState<keyof typeof rounds>("week");
  const [payer, setPayer] = useState("");
  const [often, setOften] = useState<keyof typeof rounds>("week");
  const [round, setRound] = useState<keyof typeof rounds>("month");
  const [place, setPlace] = useState<keyof typeof places>("house");
  return (
    <>
      <State name="Working">
        <div className="narrow">
          <Select label="Repeats" words={rounds} value={round} onChoose={setRound} />
        </div>
      </State>
      <State name="Long words" note="The box and the list show each value in full.">
        <div className="narrow">
          <Select label="Where it was" words={places} value={place} onChoose={setPlace} />
        </div>
      </State>
      <State name="Empty" note="Nothing can be chosen too. The names come from a list.">
        <div className="narrow">
          <Select label="Paid by" items={people} empty="Nobody yet" value={payer} onChoose={setPayer} />
        </div>
      </State>
      <State name="Quiet" note="No border until it is pointed at or focused.">
        <div className="narrow">
          <Select label="Reminder" words={rounds} value={often} onChoose={setOften} quiet />
        </div>
      </State>
      <State name="Name beside the box" note="The words beside it name it, so only screen readers get its own name.">
        <div className="across">
          <span>Rent is added</span>
          <Select label="Rent is added" labelUnseen words={rounds} value={beside} onChoose={setBeside} />
        </div>
      </State>
      <State name="Disabled" note="The second one is quiet.">
        <div className="stack narrow">
          <Select label="Currency" disabled words={{ eur: "Euro" }} value="eur" onChoose={() => {}} />
          <Select label="Language" disabled quiet words={{ en: "English" }} value="en" onChoose={() => {}} />
        </div>
      </State>
    </>
  );
}

export function Sliders() {
  const [move, setMove] = useState(12);
  const [share, setShare] = useState(50);
  const [beside, setBeside] = useState(3);
  const [leg, setLeg] = useState(1);
  const [kept, setKept] = useState(12);
  const [done, setDone] = useState<{ count: number; last?: number }>({ count: 0 });
  const moveWords = (n: number) => `Move ${n} of 40`;
  return (
    <>
      <State name="Working" note="Drag it, press on it, or use the arrow keys, Home and End.">
        <div className="narrow">
          <Slider label="Move" max={40} value={move} onChange={setMove} words={(n) => `Move ${n} of 40`} />
        </div>
      </State>
      <State name="Steps" note="In steps of 5.">
        <div className="narrow">
          <Slider label="Your share" max={100} step={5} value={share} onChange={setShare} words={(n) => `${n} %`} />
        </div>
      </State>
      <State name="Name beside the slider" note="The words beside it name it, so only screen readers get its own name.">
        <div className="narrow">
          <span>Nights at the house</span>
          <Slider label="Nights at the house" labelUnseen min={1} max={14} value={beside} onChange={setBeside} />
        </div>
      </State>
      <State name="Disabled" note="A game with no moves has nothing to move through.">
        <div className="stack narrow">
          <Slider label="Move" max={40} value={12} disabled onChange={() => {}} words={(n) => `Move ${n} of 40`} />
          <Slider label="New game" max={0} value={0} disabled onChange={() => {}} words={() => "No moves yet"} />
        </div>
      </State>
      <State name="Long words">
        <div className="narrow">
          <Slider
            label="How far along the walk around the lake that we took last summer"
            max={2}
            value={leg}
            onChange={setLeg}
            words={(n) =>
              [
                "At the house",
                "Halfway, at the boat shed where the oars are kept and the path turns uphill",
                "Donaudampfschifffahrtsgesellschaftskapitänswitwenversicherung",
              ][n] ?? ""
            }
          />
        </div>
      </State>
      <State name="When a change ends" note="A drag counts once when let go, a run of key presses a second after it.">
        <div className="stack narrow">
          <Slider
            label="Move"
            max={40}
            value={kept}
            onChange={setKept}
            onChangeEnd={(last) => setDone(({ count }) => ({ count: count + 1, last }))}
            words={moveWords}
          />
          <p className="small soft">Finished changes: {done.count}</p>
          <p className="small soft">Last: {done.last === undefined ? "none yet" : moveWords(done.last)}</p>
        </div>
      </State>
    </>
  );
}

export function Checks() {
  const [paid, setPaid] = useState(false);
  const [told, setTold] = useState(true);
  const [long, setLong] = useState(false);
  return (
    <>
      <State name="Not ticked" note="The mark draws itself when you tick it.">
        <Check label="Paid" checked={paid} onChange={setPaid} />
      </State>
      <State name="Ticked">
        <Check label="Tell the others" checked={told} onChange={setTold} />
      </State>
      <State name="Disabled">
        <Check label="Settled" disabled checked onChange={() => {}} />
        <Check label="Ask for a receipt" disabled checked={false} onChange={() => {}} />
      </State>
      <State name="Long words">
        <div className="narrow">
          <Check
            label="Remind everyone who has not yet paid their share, once a week, until the whole bill is settled"
            checked={long}
            onChange={setLong}
          />
        </div>
      </State>
    </>
  );
}

export function SwitchSets() {
  const [mail, setMail] = useState(false);
  const [dark, setDark] = useState(true);
  const [beside, setBeside] = useState(true);
  const [long, setLong] = useState(false);
  return (
    <>
      <State name="Working" note="Press the switch or its words, or the space bar.">
        <Switch label="Email me about new expenses" checked={mail} onChange={setMail} />
        <Switch label="Show settled expenses" checked={dark} onChange={setDark} />
      </State>
      <State
        name="Name beside the switch"
        note="The words beside it name it, so only screen readers get the switch's own name."
      >
        <div className="across">
          <span>Reminders</span>
          <Switch label="Reminders" labelUnseen checked={beside} onChange={setBeside} />
        </div>
      </State>
      <State name="Disabled">
        <Switch label="Count me in" disabled checked onChange={() => {}} />
        <Switch label="Let others add expenses" disabled checked={false} onChange={() => {}} />
      </State>
      <State name="Long words">
        <div className="narrow">
          <Switch
            label="Remind everyone who has not yet paid their share, once a week, until the whole bill is settled"
            checked={long}
            onChange={setLong}
          />
        </div>
      </State>
    </>
  );
}

export function Holds() {
  return (
    <>
      <State name="Working" note="Hold it for one second, with the mouse, a finger, Enter or Space.">
        <Hold onHeld={() => toast("Photo deleted")}>Delete photo</Hold>
      </State>
      <State name="Loading">
        <Hold onHeld={() => slowly(2500).then(() => toast("Album deleted"))}>Delete album slowly</Hold>
      </State>
      <State name="Error">
        <Hold onHeld={failing}>Delete without a connection</Hold>
      </State>
      <State name="Disabled">
        <Hold disabled onHeld={() => {}}>
          Delete the last photo
        </Hold>
      </State>
      <State name="Long words">
        <Hold onHeld={() => toast("Deleted")}>
          Delete every photo, note and receipt from the summer at the house by the lake
        </Hold>
      </State>
    </>
  );
}

export function Confirms() {
  return (
    <>
      <State name="Working" note="No question and no popup: the button is held.">
        <Confirm name="Delete group" onYes={() => toast("Group deleted")} />
      </State>
      <State name="Error">
        <Confirm name="Delete without a connection" onYes={failing} />
      </State>
      <State name="Long words">
        <Confirm name="Delete the group and everything that was ever written in it" onYes={() => toast("Deleted")} />
      </State>
      <State name="Start game" note="Not a delete, so the button is told what holding does.">
        <Confirm name="Start game" verb="start" onYes={() => toast("Game started")} />
      </State>
    </>
  );
}
