import { Check, type Look, lookChoices, Radios, setLook, useLook } from "petal";
import { State } from "./State";

/** What the address says goes over what is remembered, so a choice made here takes it out of the address. */
function choose(change: Partial<Look>): void {
  const url = new URL(location.href);
  for (const name of Object.keys(change)) url.searchParams.delete(name);
  history.replaceState(history.state, "", url);
  setLook(change);
}

export function Looks() {
  const look = useLook();
  return (
    <>
      <State name="Working" note="Each choice shows at once on every page, and is kept for the next visit.">
        <div className="stack">
          <Radios label="Light" words={lookChoices.light} value={look.light} onChoose={(light) => choose({ light })} />
          <Radios
            label="Colors"
            words={lookChoices.colors}
            value={look.colors}
            onChoose={(colors) => choose({ colors })}
          />
          <Radios label="Font" words={lookChoices.type} value={look.type} onChoose={(type) => choose({ type })} />
          <Radios label="Text size" words={lookChoices.size} value={look.size} onChoose={(size) => choose({ size })} />
          <Check label="Keep everything still" checked={look.still} onChange={(still) => choose({ still })} />
        </div>
      </State>
      <State name="Numbers that change" note="Their digits have one width in every font.">
        <p className="figures">1111111111</p>
        <p className="figures">0000000000</p>
      </State>
    </>
  );
}
