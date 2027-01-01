/* For each part: how it is used, and the small touches it brings. Plain data, like catalogue.ts. */

interface About {
  code: string;
  details: readonly string[];
}

const hold = "What cannot be taken back, such as a delete, takes holding the button, with no popup.";
const grows = "The menu grows from the button that opened it.";
const digits = "Digits keep one width, so changing numbers stay still.";

export const about: Record<string, About> = {
  button: {
    code: `<Button onPress={save}>
  Save
</Button>

<Button
  current={page === 1 && "page"}
  picture={<img src={small} alt="" />}
  onPress={() => show(1)}
>
  Page 1
</Button>

<Button
  ref={opener}
  expanded={open}
  controls="more"
  onPress={() => setOpen(!open)}
>
  Show more
</Button>

// .underlined { text-decoration: underline; }
<Button kind="bare" className="underlined" onPress={read}>
  Read the house rules
</Button>`,
    details: ["A like shows at once, and is undone with a message if saving fails."],
  },
  choices: {
    code: `<Choices
  label="How often?"
  choices={[{ label: "Once", effect: "Now." }]}
  onChoose={choose}
/>`,
    details: [
      "In a wide box the effects stand beside the labels. With stacked, each stays under its label at every width.",
    ],
  },
  field: {
    code: `<Field
  label="Email"
  value={email}
  onChange={setEmail}
  error={wrong}
  placeholder="Such as anna@example.org"
  inputMode="email"
/>
<Field label="Ticket letters" maxLength={3} value={letters} onChange={setLetters} />
<span>Nights at the lake</span>
<Field label="Nights at the lake" labelUnseen value={nights} onChange={setNights} />`,
    details: ["A wrong entry shakes once and says why."],
  },
  "writing-box": {
    code: `const [words, setWords] = useDraft(\`reply:\${thread.id}\`);
const [files, setFiles] = useState<File[]>([]);

<Form send="Send reply" onSend={send}>
  <WritingBox
    label="Reply"
    value={words}
    onChange={setWords}
    files={files}
    onFiles={setFiles}
  />
</Form>`,
    details: ["The words are kept in this browser until they are sent; files are not."],
  },
  "date-field": {
    code: `<DateField
  key={trip.id}
  label="Leaving"
  value={trip.day}
  onSave={saveDay}
  min="2027-01-01"
/>`,
    details: ["A half typed date is never saved: the old day comes back."],
  },
  "editable-text": {
    code: `<EditableText
  label="Name"
  value={name}
  onSave={save}
/>`,
    details: [],
  },
  form: {
    code: `<Form send="Send invitation" onSend={invite}>
  <Field
    label="Email"
    value={email}
    onChange={setEmail}
  />
</Form>`,
    details: [],
  },
  labeled: {
    code: `<Labeled name="Receipt">
  <input className="field" type="file" />
</Labeled>`,
    details: [],
  },
  radios: {
    code: `<Radios
  label="Split"
  words={{ even: "Evenly", exact: "Exact" }}
  value={split}
  onChoose={setSplit}
/>`,
    details: [
      "Given a list of values, disabled switches off just those choices. Say why in words beside the group.",
      "compact puts two or three choices of one or two words on one line in a narrow column, without circles. Use the usual form, with circles, for everything else: longer words, more choices or a wide place.",
    ],
  },
  select: {
    code: `<Select
  label="Repeats"
  words={{ week: "Weekly", year: "Yearly" }}
  value={often}
  onChoose={setOften}
/>`,
    details: [],
  },
  slider: {
    code: `<Slider
  label="Move"
  max={40}
  value={move}
  onChange={setMove}
  onChangeEnd={save}
  words={(n) => \`Move \${n} of 40\`}
/>`,
    details: [
      "The words keep the room of the longest, so the slider stays put.",
      "onChangeEnd is called once per drag or run of key presses: for one undo step or one save.",
    ],
  },
  check: {
    code: `<Check
  label="Paid"
  checked={paid}
  onChange={setPaid}
/>`,
    details: ["The check mark draws itself when you tick it."],
  },
  switch: {
    code: `<Switch
  label="Email me about new expenses"
  checked={mail}
  onChange={setMail}
/>`,
    details: ["The knob slides to the other side when the setting changes."],
  },
  hold: {
    code: `<Hold onHeld={remove}>
  Delete photo
</Hold>`,
    details: [hold],
  },
  confirm: {
    code: `<Confirm
  name="Delete group"
  onYes={remove}
/>
<Confirm
  name="Start game"
  verb="start"
  onYes={start}
/>`,
    details: [hold, "When it is not a delete, verb says what holding does."],
  },
  menu: {
    code: `<Menu
  name="Photo"
  label="What to do with the photo"
  items={[{ name: "Rename", act: rename }]}
/>

// Without a button, at any element:
<Menu
  at={card}
  onClose={() => setCard(null)}
  label="What to do with the chore"
  items={items}
/>`,
    details: [grows, "A submenu stays open while the pointer travels to it.", hold],
  },
  tooltip: {
    code: `<Tooltip text="Only you see this">
  <Button onPress={keep}>Draft</Button>
</Tooltip>`,
    details: ["After the first tooltip, the next ones show at once."],
  },
  dialog: {
    code: `const submit = async (e) => {
  e.preventDefault();
  setSaving(true);
  try {
    await save();
    close();
  } finally {
    setSaving(false);
  }
};

<Dialog
  title="New expense"
  open={open}
  onClose={close}
  held={saving}
  first={amount}
>
  <form onSubmit={submit}>
    <Field
      label="What for"
      value={what}
      onChange={setWhat}
    />
    <Field
      ref={amount}
      label="Amount"
      value={sum}
      onChange={setSum}
    />
    <Button submit busy={saving}>
      Save
    </Button>
    <Button
      disabled={saving}
      onPress={close}
    >
      Cancel
    </Button>
  </form>
</Dialog>`,
    details: ["The rest of the page dims and blurs behind it."],
  },
  help: {
    code: `<Help about="your share">
  <p>The bill is split evenly.</p>
</Help>`,
    details: ["The explanation grows from its button."],
  },
  tips: {
    code: `<Tips />
<rect
  data-tip="Monday: 24"
  tabIndex={0}
  aria-label="Monday: 24"
/>`,
    details: [],
  },
  link: {
    code: `<Link href="/expenses" go={go}>
  Expenses
</Link>`,
    details: [],
  },
  list: {
    code: `<List
  label="Shopping"
  items={rows}
  id={(row) => row.id}
  name={(row) => row.name}
  onReorder={setRows}
>
  {(row) => row.name}
</List>`,
    details: [
      "A dragged row lifts and the others make room.",
      "On touch, swipe a row for its actions, which are also under a button.",
      "A deleted row closes up, so the list does not jump.",
      hold,
    ],
  },
  handle: {
    code: `const order = useReorder(rows, (row) => row.id, (row) => row.name, setRows);

<ul ref={order.list} className={order.held ? "list sorting" : "list"}>
  {rows.map((row) => (
    <li key={row.id} {...order.row(row.id)}>
      <div className="row-main">
        <Handle order={order} id={row.id} />
        <div className="row-body">{row.name}</div>
      </div>
    </li>
  ))}
</ul>
<p className="unseen" aria-live="assertive">{order.said}</p>`,
    details: [
      "A dragged row lifts and the others make room.",
      "On touch, a row is dragged once a finger has rested on its handle; a swipe scrolls the page.",
    ],
  },
  table: {
    code: `<Table
  label="Shared costs"
  shown
  rows={costs}
  id={(cost) => cost.id}
  columns={[
    {
      id: "what",
      name: "What",
      main: true,
      cell: (cost) => cost.what,
    },
    {
      id: "amount",
      name: "Amount",
      number: true,
      cell: (cost) => cost.amount,
    },
  ]}
  empty={nothingYet}
  stack={36}
/>`,
    details: ["In a narrow box each row becomes a block, with each column's name beside its value."],
  },
  fold: {
    code: `<Fold
  onRemove={save}
  onGone={takeOut}
>
  {(fold) => (
    <Button onPress={fold}>Remove</Button>
  )}
</Fold>`,
    details: ["A removed row folds away, so the list does not jump."],
  },
  band: {
    code: `<Band label="Diary">
  <ul className="ruled">{days}</ul>
</Band>`,
    details: ["Scrolling past the end gives a little and springs back."],
  },
  tabs: {
    code: `<Tabs
  name="bills"
  words={{ open: "Open", paid: "Paid" }}
>
  {(tab) => <Bills show={tab} />}
</Tabs>

<Tabs
  words={{ small: "Small", large: "Large" }}
  initial="large"
  above={(size) => <Picture size={size} />}
  keep
>
  {(size) => <Order size={size} />}
</Tabs>

<LinkTabs
  label="Settings"
  go={go}
  tabs={[
    { href: "/settings", name: "General", current: true },
    { href: "/settings/people", name: "People" },
  ]}
/>`,
    details: [
      "The highlight slides to the chosen tab.",
      "Home and End go to the first and the last tab.",
      "Link tabs are ordinary links: the back button returns, and each opens in a new tab.",
    ],
  },
  opening: {
    code: `<Opening
  name="trip"
  label="Trips"
  items={trips}
  id={(trip) => trip.id}
  title={(trip) => trip.name}
  card={(trip) => trip.when}
  page={(trip) => <p>{trip.story}</p>}
/>`,
    details: ["An opened card grows into its page."],
  },
  carousel: {
    code: `<Carousel
  label="Trips"
  items={trips}
  id={(trip) => trip.id}
  name={(trip) => trip.name}
>
  {(trip) => <p>{trip.name}</p>}
</Carousel>`,
    details: ["The items at the sides sit smaller behind the middle one.", digits],
  },
  avatars: {
    code: `<Avatars
  label="On the trip"
  people={[{ id: "1", name: "Anna Berg" }]}
/>`,
    details: ["The circles fan out when you point at them."],
  },
  toast: {
    code: `<Toasts />

toast("Expense added");
toast("That was not sent.", "problem");`,
    details: ["Several messages stack, and spread out when you point at them."],
  },
  empty: {
    code: `<Empty text="No expenses yet.">
  <Button onPress={add}>Add expense</Button>
</Empty>`,
    details: [],
  },
  warning: {
    code: `<Warning>
  Saved, but 2 rows had no date.
</Warning>

{/* One that appears after an action */}
{missing > 0 && (
  <Warning live>{note}</Warning>
)}`,
    details: [],
  },
  skeleton: {
    code: `<Skeleton rows={3} />`,
    details: [digits],
  },
  when: {
    code: `<When
  data={rows}
  error={error}
  onRetry={load}
  rows={3}
>
  {(all) => <Expenses rows={all} />}
</When>`,
    details: [],
  },
  working: {
    code: `<Working
  what="Copying photos"
  progress={0.4}
  detail="24 of 60 photos"
/>`,
    details: [digits],
  },
  rolling: {
    code: `<Rolling value={sum} />`,
    details: ["A changed number rolls up or down, so you see which way it went.", digits],
  },
  count: {
    code: `<Count value={open} label="open bills" />`,
    details: ["A count that went up pulses once.", "The number rolls up or down as it changes.", digits],
  },
  meter: {
    code: `<Meter
  label="Games won"
  value={0.54}
  named
/>

<Meter
  label="Decks played"
  value={12 / 40}
  words={() => "12 of 40"}
/>`,
    details: ["The line moves to a new value, and stays still with less movement.", digits],
  },
  reveal: {
    code: `<Reveal
  checking="Adding up"
  result={result}
/>`,
    details: ["The result of a check appears letter by letter."],
  },
  "icon-swap": {
    code: `<Button onPress={toggle}>
  <IconSwap
    swapped={playing}
    icons={[<Play />, <Pause />]}
    names={["Play", "Pause"]}
  />
</Button>`,
    details: ["One icon fades into the other with a soft blur."],
  },
  "top-bar": {
    code: `<TopBar
  name="Home"
  mark={<img src="/icon.svg" alt="" width="64" height="64" />}
  pages={[{ href: "/bills", name: "Bills" }]}
  go={go}
  status={<Select label="Shown" words={words} value={shown} onChoose={setShown} />}
/>`,
    details: [
      grows,
      "status says how things stand for the whole product: at the far right, on a row of its own in a narrow window.",
    ],
  },
  "back-to-top": {
    code: `<main>
  {rows}
  <BackToTop />
</main>

{/* Rows that are links as a whole */}
<div className="to-top-strip">{rows}</div>`,
    details: [
      "It stands above a footer that stays at the bottom, and beside a panel it is not in.",
      "Among rows that are links across the whole width, keep a strip for it with to-top-strip.",
    ],
  },
  "scroll-columns": {
    code: `<ScrollColumns
  label="Chores"
  className="board"
  narrowest={8}
  sideways
  fill
  edges
  columns={[
    {
      id: "todo",
      name: "To do",
      count: 12,
      share: 1.5,
      accepts: (data) => data.types.includes("text/x-chore"),
      onDrop: (event) => move(event.dataTransfer),
      children,
    },
  ]}
/>`,
    details: [
      "A list marks itself while something that may land there is dragged over it. Give another way to move too.",
      "Under a long list, a button comes that leads back to its top.",
    ],
  },
  look: {
    code: `applyLook();

const look = useLook();
setLook({ colors: "sage" });
setLook({ light: "lamplight" });

<div data-colors="pink-and-cream" data-light="day" className="sample">
  Pink and cream
</div>

.sample { background: var(--ground); color: var(--ink); }`,
    details: [
      'The light wipes across. "As the computer" follows the computer again.',
      "data-colors also works on a part of a page. It takes the page's light unless it has a data-light of its own.",
    ],
  },
  "page-head": {
    code: `<PageHead title="Expenses">
  <Button onPress={invite}>Invite</Button>
</PageHead>

<PageHead title="Cards" note={<span className="figures">214 cards</span>}>
  <Button onPress={add}>Add card</Button>
</PageHead>`,
    details: ["A note stands on the title's line, and goes under the title when there is no room."],
  },
  entrance: {
    code: `<Entrance view="home">
  <p>Welcome to the house.</p>
</Entrance>`,
    details: ["A first view fades in from top to bottom, only once."],
  },
  "side-list": {
    code: `<SideList
  label="Pages"
  find="Find a page"
  groups={groups}
  go={go}
/>`,
    details: [],
  },
  trail: {
    code: `<Trail
  name="Coffee"
  group="Food"
  after={{ href: "/lemons", name: "Lemons" }}
  go={go}
/>`,
    details: [],
  },
  contents: {
    code: `<Contents
  label="Rooms"
  items={[
    { id: "kitchen", name: "Kitchen" },
    { id: "attic", name: "Attic" },
  ]}
/>`,
    details: [grows],
  },
  snippet: {
    code: `// "Copy" calls copyText(code), which works over plain http too.
<Snippet code={code} />`,
    details: [],
  },
};
