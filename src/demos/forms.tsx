import { useState } from "react";
import { Button, Choices, EditableText, Field, Form, Help, Labeled, Radios, toast } from "petal";
import { failing, State, slowly } from "./State";

const repeats = [
  { label: "Every month", effect: "The rent is added on the first of each month until you stop it." },
  { label: "Just this once", effect: "Only December is added. Next month you add it yourself." },
];

function Answers({ save, start, stacked }: { save: () => Promise<unknown>; start?: number; stacked?: boolean }) {
  const [chosen, setChosen] = useState(start);
  return (
    <Choices
      label="How often is the rent added?"
      choices={repeats}
      recommended={0}
      chosen={chosen}
      stacked={stacked}
      onChoose={(position) => save().then(() => setChosen(position))}
    />
  );
}

export function ChoiceSets() {
  return (
    <>
      <State name="Working" note="One press answers.">
        <div className="narrow">
          <Answers save={() => slowly(300)} />
        </div>
      </State>
      <State name="In a wide box" note="Names in one column, effects beside them." wide>
        <Answers save={() => slowly(300)} start={0} />
      </State>
      <State name="Stacked in a wide box" note="With stacked, one column at every width." wide>
        <Answers save={() => slowly(300)} start={0} stacked />
      </State>
      <State name="In a narrow box" note="Each effect stands under its name.">
        <div className="narrow">
          <Answers save={() => slowly(300)} />
        </div>
      </State>
      <State name="Chosen">
        <div className="narrow">
          <Answers save={() => slowly(300)} start={1} />
        </div>
      </State>
      <State name="Loading" note="While it is saved, none can be pressed.">
        <div className="narrow">
          <Answers save={() => slowly(2500)} />
        </div>
      </State>
      <State name="Error">
        <div className="narrow">
          <Answers save={failing} />
        </div>
      </State>
      <State name="Disabled">
        <div className="narrow">
          <Choices label="Who pays the deposit?" choices={repeats} chosen={0} busy onChoose={() => {}} />
        </div>
      </State>
      <State name="Long words">
        <div className="narrow">
          <Choices
            label="What happens to the old receipts?"
            choices={[
              {
                label: "Keep every receipt from the summer at the house by the lake, also the unreadable ones",
                effect: "Donaudampfschifffahrtsgesellschaftskapitänswitwenversicherungsbescheinigungen stay as well.",
              },
            ]}
            recommended={0}
            onChoose={() => toast("Kept")}
          />
        </div>
      </State>
    </>
  );
}

function Words({ label, start, long, wait }: { label: string; start: string; long?: boolean; wait?: number }) {
  const [text, setText] = useState({ words: start, version: 1 });
  return (
    <EditableText
      label={label}
      value={text.words}
      version={text.version}
      long={long}
      onSave={async (words, version) => {
        await slowly(wait ?? 300);
        setText({ words, version: version + 1 });
        return true;
      }}
    />
  );
}

export function EditableTexts() {
  return (
    <>
      <State name="One line" note="Change it, then press Enter or leave it. Escape brings back what was there.">
        <div className="narrow">
          <Words label="Name of the group" start="Summer by the lake" />
        </div>
      </State>
      <State name="Several lines" note="Leave it, or press Ctrl or Cmd with Enter.">
        <div className="narrow">
          <Words
            label="Note"
            long
            start={"The key is under the blue pot.\nThe boat has to be back by six on Sunday."}
          />
        </div>
      </State>
      <State name="Empty">
        <div className="narrow">
          <Words label="Note, still empty" long start="" />
        </div>
      </State>
      <State name="Loading" note="While it is saved, the words cannot be changed.">
        <div className="narrow">
          <Words label="Name that is saved slowly" start="Winter in the mountains" wait={2500} />
        </div>
      </State>
      <State name="Error" note="It cannot be saved: what you wrote stays.">
        <div className="narrow">
          <EditableText label="Name without a connection" value="Autumn walk" onSave={failing} />
        </div>
      </State>
      <State name="Changed meanwhile" note="Someone else saved first, so this is refused.">
        <div className="narrow">
          <EditableText label="Name changed by someone else" value="Spring cleaning" onSave={() => false} />
        </div>
      </State>
      <State name="Long words">
        <div className="narrow">
          <Words label="Very long name" start="Donaudampfschifffahrtsgesellschaftskapitänswitwenversicherung" />
        </div>
      </State>
    </>
  );
}

function Invite({ save }: { save: (email: string) => Promise<unknown> }) {
  const [email, setEmail] = useState("anna@example.org");
  const [note, setNote] = useState("");
  return (
    <Form
      label="Invite someone"
      send="Send invitation"
      kind="second"
      onSend={() => (email.includes("@") ? save(email) : "Write the whole address, such as anna@example.org.")}
    >
      <Field label="Email" type="email" value={email} onChange={setEmail} />
      <Field label="A few words with it" long value={note} onChange={setNote} />
    </Form>
  );
}

export function Forms() {
  return (
    <>
      <State name="Working" note="Enter sends it; in the large box, Ctrl or Cmd with Enter.">
        <div className="narrow">
          <Invite save={(email) => slowly(300).then(() => toast(`Invitation sent to ${email}`))} />
        </div>
      </State>
      <State name="Loading" note="It is sent once, however often you press.">
        <div className="narrow">
          <Invite save={() => slowly(2500).then(() => toast("Invitation sent"))} />
        </div>
      </State>
      <State name="Error" note="The reason is shown in the form.">
        <div className="narrow">
          <Invite save={failing} />
        </div>
      </State>
      <State name="Long words">
        <div className="narrow">
          <Form
            send="Send the invitation to everyone who was at the house by the lake last summer"
            kind="second"
            onSend={() => "Donaudampfschifffahrtsgesellschaftskapitänswitwe@example.org has already been invited."}
          >
            <p>Everyone gets the same words.</p>
          </Form>
        </div>
      </State>
    </>
  );
}

export function Helps() {
  return (
    <>
      <State name="Working" note="Press the question mark. Escape, or pressing elsewhere, closes it.">
        <div className="across">
          <span>Your share</span>
          <Help about="your share">
            <p>The bill is split evenly between everyone who was there that day.</p>
          </Help>
        </div>
      </State>
      <State name="Long words">
        <Help about="the electricity, water and heating bill">
          <p>
            Electricity, water and heating are billed once a year. Each month everyone pays a part in advance, and what
            was paid too much is given back in spring.
          </p>
          <p>Donaudampfschifffahrtsgesellschaftskapitänswitwenversicherung is not part of it.</p>
        </Help>
      </State>
    </>
  );
}

export function Labels() {
  const [day, setDay] = useState("Today");
  const [coming, setComing] = useState("Yes");
  return (
    <>
      <State name="Working">
        <div className="narrow">
          <Labeled name="Day" set>
            <div className="across">
              {["Today", "Yesterday"].map((one) => (
                <Button key={one} pressed={day === one} onPress={() => setDay(one)}>
                  {one}
                </Button>
              ))}
            </div>
          </Labeled>
        </div>
      </State>
      <State name="Empty">
        <div className="narrow">
          <Labeled name="Receipt">
            <input className="field" type="file" />
          </Labeled>
        </div>
      </State>
      <State
        name="Name beside the control"
        note="The words beside it name it, so only screen readers get its own name."
      >
        <div className="across">
          <span>Coming along?</span>
          <Labeled name="Coming along?" labelUnseen set>
            <div className="across">
              {["Yes", "No"].map((one) => (
                <Button key={one} pressed={coming === one} onPress={() => setComing(one)}>
                  {one}
                </Button>
              ))}
            </div>
          </Labeled>
        </div>
      </State>
      <State name="Disabled">
        <div className="narrow">
          <Labeled name="Group">
            <input className="field" value="Summer by the lake" disabled readOnly />
          </Labeled>
        </div>
      </State>
      <State name="Long words">
        <div className="narrow">
          <Labeled name="Who was there, with everyone who came along later and stayed until the very end">
            <input className="field" type="file" />
          </Labeled>
        </div>
      </State>
    </>
  );
}

const splits = { even: "Evenly", shares: "By shares", exact: "Exact amounts" };
// Short enough to stand on one line with the words beside them in the narrowest column.
const paid = { cash: "Cash", card: "Card" };
const reminded = {
  all: "Everyone who has not yet paid their share, once a week, until the whole bill is settled",
  none: "Donaudampfschifffahrtsgesellschaftskapitänswitwen",
};
const ways = { cash: "Cash", transfer: "Bank transfer", card: "Card" };
const doings = { play: "Play through", edit: "Edit position" };
const marks = { even: "1 : 1 : 1", shares: "2 : 1 : 1", exact: "12 + 8 + 4" };

export function RadioSets() {
  const [split, setSplit] = useState<keyof typeof splits>("even");
  const [drawn, setDrawn] = useState<keyof typeof splits>("shares");
  const [beside, setBeside] = useState<keyof typeof paid>("cash");
  const [way, setWay] = useState<keyof typeof ways>("cash");
  const [doing, setDoing] = useState<keyof typeof doings>("play");
  const [paidBy, setPaidBy] = useState<keyof typeof ways>("cash");
  return (
    <>
      <State name="Working">
        <Radios label="Split the bill" words={splits} value={split} onChoose={setSplit} />
      </State>
      <State name="Drawn" note="The caller draws each choice.">
        <Radios
          label="Split, shown as numbers"
          words={splits}
          value={drawn}
          onChoose={setDrawn}
          draw={(value) => <span className="figures">{marks[value]}</span>}
        />
      </State>
      <State
        name="Name beside the choices"
        note="The words beside them name them, so only screen readers get the group's own name."
      >
        <div className="across">
          <span>Paid in</span>
          <Radios label="Paid in" labelUnseen words={paid} value={beside} onChoose={setBeside} />
        </div>
      </State>
      <State name="Disabled">
        <Radios label="Split, already settled" words={splits} value="even" onChoose={() => {}} disabled />
      </State>
      <State name="One switched off" note="The group has no bank account yet, so no one can pay into it.">
        <Radios label="How you pay back" words={ways} value={way} onChoose={setWay} disabled={["transfer"]} />
      </State>
      <State name="Long words">
        <div className="narrow">
          <Radios label="Who is reminded" words={reminded} value="all" onChoose={() => {}} />
        </div>
      </State>
      <State name="Compact in a narrow column" note="With compact, short choices stay on one line, here in 240 px.">
        <div className="column-240">
          <Radios label="A press on the board" words={doings} value={doing} onChoose={setDoing} compact />
        </div>
      </State>
      <State name="Compact, one switched off" note="A broken edge marks the choice that cannot be taken.">
        <div className="column-240">
          <Radios
            label="How the share is paid"
            words={ways}
            value={paidBy}
            onChoose={setPaidBy}
            disabled={["transfer"]}
            compact
          />
        </div>
      </State>
    </>
  );
}
