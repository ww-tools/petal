import { useState } from "react";
import { Button, Count, IconSwap, Reveal, Rolling, toast } from "../../petal";
import { State, slowly } from "./State";

const money = (value: number): string => `€ ${value.toLocaleString("en", { minimumFractionDigits: 2 })}`;

export function Rollings() {
  const [sum, setSum] = useState(96);
  const [big, setBig] = useState(1234567890);
  return (
    <>
      <State name="Working" note="The changed digits roll up when it grew, down when it shrank.">
        <div className="across">
          <Button onPress={() => setSum((n) => n - 7)}>Take 7 away</Button>
          <p className="big">
            <Rolling value={sum} format={money} />
          </p>
          <Button onPress={() => setSum((n) => n + 7)}>Add 7</Button>
        </div>
      </State>
      <State name="Empty">
        <Rolling value={0} format={money} />
      </State>
      <State name="Long words">
        <div className="stack start">
          <Rolling value={big} format={(n) => `${n.toLocaleString("en")} grains of sand`} />
          <Button onPress={() => setBig((n) => n + 1111)}>Add some sand</Button>
        </div>
      </State>
    </>
  );
}

export function Counts() {
  const [open, setOpen] = useState(3);
  return (
    <>
      <State name="Working" note="It pulses once when it goes up.">
        <div className="across">
          <p>
            Open bills <Count value={open} label="open bills" />
          </p>
          <Button onPress={() => setOpen((n) => n + 1)}>Add a bill</Button>
          <Button disabled={open === 0} onPress={() => setOpen((n) => n - 1)}>
            Pay a bill
          </Button>
        </div>
      </State>
      <State name="Empty">
        <p>
          Unread notes <Count value={0} label="unread notes" />
        </p>
      </State>
      <State name="Long words">
        <p>
          Photos from the summer at the house by the lake <Count value={12480} label="photos" />
        </p>
      </State>
    </>
  );
}

export function Reveals() {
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
    <>
      <State name="Working" note="The result appears letter by letter.">
        <div className="stack start">
          <Button disabled={checking} onPress={check}>
            Check the sums
          </Button>
          <Reveal checking={checking ? "Adding up" : "Not checked yet"} result={result} />
        </div>
      </State>
      <State name="Loading">
        <Reveal checking="Checking your answer" result={undefined} />
      </State>
      <State name="Error">
        <Reveal checking="Checking" result="The sums could not be checked. Try again in a minute." />
      </State>
      <State name="Long words">
        <Reveal
          checking="Checking"
          result="Donaudampfschifffahrtsgesellschaft paid twice for the same firewood, so everyone gets a little back."
        />
      </State>
    </>
  );
}

const icon = (path: string) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d={path} />
  </svg>
);
const icons = [icon("M4 2l10 6-10 6z"), icon("M3 2h4v12H3zM9 2h4v12H9z")] as const;

export function IconSwaps() {
  const [playing, setPlaying] = useState(false);
  const [long, setLong] = useState(false);
  return (
    <>
      <State name="Working" note="The two icons cross-fade, and the button’s name changes with them.">
        <Button onPress={() => setPlaying(!playing)}>
          <IconSwap swapped={playing} icons={icons} names={["Play", "Pause"]} />
        </Button>
      </State>
      <State name="Disabled">
        <Button disabled onPress={() => toast("Played")}>
          <IconSwap swapped={false} icons={icons} names={["Play", "Pause"]} />
        </Button>
      </State>
      <State name="Long words" note="The names are read out, not shown, so length takes no room.">
        <Button onPress={() => setLong(!long)}>
          <IconSwap
            swapped={long}
            icons={icons}
            names={["Play the whole recording from the lake", "Pause the whole recording from the lake"]}
          />
        </Button>
      </State>
    </>
  );
}
