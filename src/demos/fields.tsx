import { type FormEvent, useState } from "react";
import { Button, Check, Confirm, Field, Hold, Select, toast, useSaved } from "../../petal";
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
      <State name="Long words">
        <Button onPress={() => toast("Added")}>
          Add the electricity, water and heating bill for the whole of last winter
        </Button>
      </State>
    </>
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

const rounds = { week: "Every week", month: "Every month", year: "Every year" };
const places = {
  none: "No place",
  house: "The house by the lake",
  long: "The old bakery at the corner of the market square",
};

const people = [
  { id: "anna", name: "Anna Berg" },
  { id: "bo", name: "Bo Lind" },
  { id: "carla", name: "Carla Nyström" },
];

export function Selects() {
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
      <State name="Long words" note="The list shows each value in full.">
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
      <State name="Disabled" note="The second one is quiet.">
        <div className="stack narrow">
          <Select label="Currency" disabled words={{ eur: "Euro" }} value="eur" onChoose={() => {}} />
          <Select label="Language" disabled quiet words={{ en: "English" }} value="en" onChoose={() => {}} />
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
    </>
  );
}
