import { useState } from "react";
import { Band, Contents, SideList, Snippet, Trail } from "../../petal";
import { State } from "./State";

const chapters = [
  ["House", "The keys", "Where the keys are kept"],
  ["House", "The stove", "How to light the fire"],
  ["House", "The boat", "Who may take it out"],
  ["Money", "Expenses", "What was paid and by whom"],
  ["Money", "Shares", "Who owes how much"],
  ["Money", "Donaudampfschifffahrtsgesellschaft", "The long name on the landing fee"],
] as const;

export function SideLists() {
  const [here, setHere] = useState("The keys");
  const groups = ["House", "Money"].map((group) => ({
    name: group,
    items: chapters
      .filter(([of]) => of === group)
      .map(([, name, use]) => ({ href: `/book/${encodeURIComponent(name)}`, name, use, current: name === here })),
  }));
  return (
    <State name="Working" note="Type a name or a use, such as “fire”. It stays beside the page.">
      <div className="held narrow">
        <SideList
          held
          label="Chapters"
          find="Find a chapter"
          groups={groups}
          go={(to) => setHere(decodeURIComponent(to.split("/").at(-1) ?? ""))}
        />
      </div>
    </State>
  );
}

const names = ["The keys", "The stove", "Donaudampfschifffahrtsgesellschaftskapitänswitwenversicherung"];

export function Trails() {
  const [at, setAt] = useState(0);
  const step = (to: number) => (names[to] ? { href: `/book/${to}`, name: names[to] } : undefined);
  return (
    <State name="Working, with long words" note="The buttons stay where they are, whatever the name.">
      <Trail
        name={names[at] ?? ""}
        group="The house by the lake"
        before={step(at - 1)}
        after={step(at + 1)}
        go={(to) => setAt(Number(to.split("/").at(-1)))}
      />
    </State>
  );
}

const rooms = [
  { id: "room-kitchen", name: "Kitchen" },
  { id: "room-attic", name: "Attic" },
  { id: "room-shed", name: "The shed behind the house by the lake" },
];

export function ContentsDemo() {
  return (
    <>
      <State name="Working" note="The one on screen is marked. Press another to go there.">
        <div className="stack">
          <Contents label="Rooms" items={rooms} />
          <Band label="The rooms">
            {rooms.map((room) => (
              <section key={room.id} id={room.id} className="stack">
                <h3>{room.name}</h3>
                <p>Sweep the floor.</p>
                <p>Close the windows.</p>
                <p>Take the sheets off the beds.</p>
                <p>Empty the bin.</p>
                <p>Turn off the light.</p>
                <p>Lock the door.</p>
              </section>
            ))}
          </Band>
        </div>
      </State>
      <State name="Short" note="One button, for the top bar of a small window.">
        <Contents label="Rooms of the house" items={rooms} short />
      </State>
    </>
  );
}

export function Snippets() {
  return (
    <>
      <State name="Working">
        <Snippet code={'<Check label="Paid" checked={paid} />'} />
      </State>
      <State name="Several lines">
        <Snippet
          label="Copy the form"
          code={'<Form send="Save" onSend={save}>\n  <Field label="Name" value={name} />\n</Form>'}
        />
      </State>
      <State name="Long words">
        <div className="narrow">
          <Snippet
            label="Copy the long line"
            code={'const name = "Donaudampfschifffahrtsgesellschaftskapitänswitwenversicherung";'}
          />
        </div>
      </State>
    </>
  );
}
