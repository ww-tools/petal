import { type FormEvent, type MouseEvent, useRef, useState } from "react";
import { Button, Dialog, Field, Menu, Snippet, Tooltip, toast } from "petal";
import { State } from "./State";

const say = (text: string) => () => toast(text);

export function Menus() {
  return (
    <>
      <State name="Working" note="“Delete” has to be held, and “Share” opens a second list.">
        <Menu
          name="Photo"
          label="What to do with the photo"
          items={[
            { name: "Rename", act: say("Renamed") },
            {
              name: "Share",
              items: [
                { name: "Copy link", act: say("Link copied") },
                { name: "Send by email", act: say("Sent") },
              ],
            },
            { name: "Delete", forever: true, act: say("Photo deleted") },
          ]}
        />
      </State>
      <State name="At a card" note="Press the card, right-click it, or use the menu key on it.">
        <CardMenu />
      </State>
      <State name="Disabled" note="What cannot be done now is faded and passed over.">
        <Menu
          name="Album"
          label="What to do with the album"
          items={[
            { name: "Print", disabled: true, act: say("Printing") },
            { name: "Rename", act: say("Renamed") },
            { name: "Move to", disabled: true, items: [{ name: "Archive", act: say("Moved") }] },
            { name: "Share", items: [{ name: "Copy link", act: say("Link copied") }] },
            { name: "Delete", forever: true, disabled: true, act: say("Album deleted") },
            { name: "Leave", forever: true, act: say("You left the album") },
          ]}
        />
      </State>
      <State name="Long words">
        <Menu
          name="More about this long bill"
          label="What to do with the bill"
          items={[
            { name: "Send a friendly reminder to everyone who has not paid yet", act: say("Reminder sent") },
            { name: "Donaudampfschifffahrtsgesellschaft", act: say("Chosen") },
          ]}
        />
      </State>
    </>
  );
}

function CardMenu() {
  const [at, setAt] = useState<HTMLElement | null>(null);
  const open = (event: MouseEvent<HTMLButtonElement>): void => {
    event.preventDefault();
    setAt(event.currentTarget);
  };
  return (
    <>
      <button type="button" className="button second" aria-haspopup="menu" onClick={open} onContextMenu={open}>
        Water the plants
      </button>
      <Menu
        at={at}
        onClose={() => setAt(null)}
        label="What to do with the chore"
        items={[
          { name: "Start", act: say("Started") },
          { name: "Move to", items: [{ name: "Done", act: say("Moved to Done") }] },
          { name: "Remove", forever: true, act: say("Chore removed") },
        ]}
      />
    </>
  );
}

export function Tooltips() {
  return (
    <>
      <State name="Working" note="Point at it, move the keyboard to it, or press it long.">
        <div className="across">
          <Tooltip text="Only you see this">
            <Button onPress={() => {}}>Draft</Button>
          </Tooltip>
          <Tooltip text="The next tooltip comes at once">
            <Button onPress={() => {}}>Archive</Button>
          </Tooltip>
        </div>
      </State>
      <State name="Long words">
        <Tooltip text="Everyone in the group gets a message the next time they open it, but no email and no sound.">
          <Button onPress={() => {}}>Tell the group</Button>
        </Tooltip>
      </State>
    </>
  );
}

type Open = "question" | "form" | "long" | "saving" | "copy";

export function Dialogs() {
  // Kept in the address by name only, so that a test can open each one.
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).get("open") as Open | null);
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const [what, setWhat] = useState("Firewood");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const amountField = useRef<HTMLInputElement>(null);
  const save = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setSaving(true);
    try {
      // Stands in for a server.
      await new Promise((done) => setTimeout(done, 3000));
      toast("Expense saved");
      setAmount("");
      close();
    } finally {
      // Also after a failure, so that the dialog lets go again.
      setSaving(false);
    }
  };
  const close = (): void => {
    setOpen(null);
    setTried(false);
  };
  const create = (event: FormEvent): void => {
    event.preventDefault();
    setTried(true);
    if (!name.trim()) return;
    toast(`${name.trim()} created`);
    setName("");
    close();
  };
  return (
    <>
      <State name="A question" note="Escape closes it.">
        <Button onPress={() => setOpen("question")}>Leave group</Button>
      </State>
      <State name="A short form, with an error" note="Create it with an empty name to see what is said.">
        <Button onPress={() => setOpen("form")}>New group</Button>
      </State>
      <State name="Long words">
        <Button onPress={() => setOpen("long")}>Read the rules</Button>
      </State>
      <State name="Held while saving" note="While it saves, about three seconds, Escape does not close it.">
        <Button onPress={() => setOpen("saving")}>Add expense</Button>
      </State>
      <State name="Copying from it">
        <Button onPress={() => setOpen("copy")}>Invite someone</Button>
      </State>
      <Dialog title="Leave this group?" open={open === "question"} onClose={close}>
        <p>You can join again with a new invitation.</p>
        <div className="across">
          <Button
            kind="main"
            onPress={() => {
              toast("You left the group");
              close();
            }}
          >
            Leave group
          </Button>
          <Button onPress={close}>Stay</Button>
        </div>
      </Dialog>
      <Dialog title="New group" open={open === "form"} onClose={close}>
        <form className="stack" noValidate onSubmit={create}>
          <Field
            label="Name"
            value={name}
            onChange={setName}
            error={tried && !name.trim() ? "Give the group a name." : undefined}
          />
          <div className="across">
            <Button submit kind="main">
              Create group
            </Button>
            <Button onPress={close}>Cancel</Button>
          </div>
        </form>
      </Dialog>
      <Dialog title="How we share costs in the house by the lake" open={open === "long"} onClose={close}>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <p key={n}>
            {n}. Whoever pays writes it down the same day, with the receipt, so that nobody has to remember it at the
            end of the summer.
          </p>
        ))}
        <div className="across">
          <Button onPress={close}>Close the rules</Button>
        </div>
      </Dialog>
      <Dialog title="Invite someone" open={open === "copy"} onClose={close}>
        <p>Send them these words.</p>
        <Snippet label="Copy the invitation" code={"Group: The house by the lake\nInvitation code: LAKE-4821"} />
        <div className="across">
          <Button onPress={close}>Done</Button>
        </div>
      </Dialog>
      <Dialog title="New expense" open={open === "saving"} onClose={close} held={saving} first={amountField}>
        <form className="stack" onSubmit={save}>
          <Field label="What for" value={what} onChange={setWhat} />
          <Field ref={amountField} label="Amount" type="number" value={amount} onChange={setAmount} />
          <div className="across">
            <Button submit kind="main" busy={saving}>
              Save
            </Button>
            <Button disabled={saving} onPress={close}>
              Cancel
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
