import { useState } from "react";
import { Button, Entrance, Menu, PageHead, toast } from "../../petal";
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
