import { useState } from "react";
import { Button, Empty, Fold, Link, Tips, When, Working } from "../../petal";
import { failing, State, slowly } from "./State";

export function Links() {
  const [went, setWent] = useState("");
  return (
    <>
      <State
        name="Working"
        note="Followed without loading the page. With Ctrl, Cmd or the middle button, in a new tab."
      >
        <div className="stack start">
          <div className="across">
            <Link className="button" href="/parts/list" go={setWent}>
              Shopping list
            </Link>
            <Link className="button" href="/parts/avatars" go={setWent}>
              Who is coming
            </Link>
          </div>
          <p role="status">{went ? `The router was asked for ${went}` : "Nothing followed yet."}</p>
        </div>
      </State>
      {/* The last two are skipped by the walk: it stays on this site and downloads nothing. */}
      <State name="Left to the browser" note="A new tab, a download and another site are not the router's.">
        <div className="across">
          <Link className="button" href="/parts/list" target="_blank" go={setWent}>
            Open the list in a new tab
          </Link>
          <Link className="button" href="/favicon.ico" download go={setWent} data-explore="skip">
            Download the icon
          </Link>
          <Link className="button" href="https://example.org/" go={setWent} data-explore="skip">
            Visit example.org
          </Link>
        </div>
      </State>
      <State name="Long words">
        <p className="narrow">
          Everything about the summer is in{" "}
          <Link href="/parts/opening" go={setWent}>
            the notes from the house by the lake and the Donaudampfschifffahrtsgesellschaft
          </Link>
          .
        </p>
      </State>
    </>
  );
}

export function Workings() {
  const [began] = useState(() => Date.now());
  return (
    <>
      <State name="Time unknown" note="The line moves.">
        <div className="narrow">
          <Working what="Looking for new receipts" />
        </div>
      </State>
      <State name="Usual time known" note="The line fills with the time and waits just short of the end.">
        <div className="narrow">
          <Working what="Making the yearly summary" since={began - 45_000} usual={120} detail="Adding up March" />
        </div>
      </State>
      <State name="Progress known">
        <div className="narrow">
          <Working what="Copying photos" since={began - 8000} progress={0.4} detail="24 of 60 photos" />
        </div>
      </State>
      <State name="Longer than usual">
        <div className="narrow">
          <Working what="Sending invitations" since={began - 200_000} usual={90} detail="The mail server is slow." />
        </div>
      </State>
      <State name="Long words">
        <div className="narrow">
          <Working
            what="Putting together every photo, note and receipt from the summer at the house by the lake"
            usual={600}
            detail="Donaudampfschifffahrtsgesellschaftskapitaenswitwenrentenbescheid.pdf"
          />
        </div>
      </State>
    </>
  );
}

const expenses = ["Firewood, 24.00", "Salt, 1.20", "Boat rental, 60.00"];
const listed = (rows: readonly string[]) => (
  <ul className="ruled">
    {rows.map((row) => (
      <li key={row} className="row">
        {row}
      </li>
    ))}
  </ul>
);
const offline = "The expenses could not be fetched. Check your connection and try again.";

export function Whens() {
  const [data, setData] = useState<string[] | undefined>(expenses);
  const [error, setError] = useState<string>();
  return (
    <>
      <State name="Loading" note="After a second it says for how long.">
        <When data={undefined as string[] | undefined} rows={3}>
          {listed}
        </When>
      </State>
      <State name="Error">
        <When data={data} error={error} rows={3} onRetry={() => slowly(600).then(() => setError(undefined))}>
          {listed}
        </When>
        <div className="across">
          <Button
            onPress={async () => {
              setError(undefined);
              setData(undefined);
              await slowly(2000);
              setError(offline);
            }}
          >
            Fetch without a connection
          </Button>
          <Button
            onPress={async () => {
              setError(undefined);
              setData(undefined);
              await slowly(2000);
              setData(expenses);
            }}
          >
            Fetch again
          </Button>
        </div>
      </State>
      <State name="Working">
        <When data={expenses} rows={3}>
          {listed}
        </When>
      </State>
    </>
  );
}

const week = [
  { day: "Monday", spent: 24 },
  { day: "Tuesday", spent: 8 },
  { day: "Wednesday", spent: 41 },
  { day: "Thursday", spent: 3 },
  { day: "Friday", spent: 60 },
  { day: "Saturday", spent: 52 },
  { day: "Sunday", spent: 17 },
];

const rental = "Anna paid for the boat, the life jackets and the Donaudampfschifffahrtsgesellschaft's landing fee.";

export function TipSets() {
  return (
    <>
      <Tips />
      <State name="A chart" note="Point at a day, tap it, or reach it with Tab. Escape hides the words.">
        <div className="narrow">
          {/* biome-ignore lint/a11y/useSemanticElements: an SVG cannot be a fieldset */}
          <svg
            viewBox="0 0 308 120"
            width="100%"
            role="group"
            aria-label="Spent each day"
            style={{ touchAction: "pan-y" }}
          >
            {week.map(({ day, spent }, i) => {
              const words = `${day}: ${spent}.00`;
              return (
                // biome-ignore lint/a11y/noInteractiveElementToNoninteractiveRole: a bar is a picture the keyboard reaches
                <g key={day} data-tip={words} tabIndex={0} role="img" aria-label={words}>
                  <rect x={i * 44} width="44" height="120" fill="transparent" />
                  <rect x={i * 44 + 6} y={120 - spent * 1.8} width="32" height={spent * 1.8} fill="var(--line)" />
                </g>
              );
            })}
          </svg>
        </div>
      </State>
      <State name="Long words">
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: a bar is a picture the keyboard reaches */}
        <svg viewBox="0 0 44 120" width="44" role="img" aria-label="Boat rental" tabIndex={0} data-tip={rental}>
          <rect x="6" y="12" width="32" height="108" fill="var(--line)" />
        </svg>
      </State>
    </>
  );
}

const shopping = ["Firewood", "Salt", "Matches"];

function Shopping({ save, first = shopping }: { save: () => Promise<unknown>; first?: string[] }) {
  const [items, setItems] = useState(first);
  return (
    <>
      <ul className="ruled">
        {items.map((item) => (
          <Fold
            key={item}
            className="row"
            onRemove={save}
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
      {items.length === 0 && (
        <Empty text="Nothing left to buy.">
          <Button onPress={() => setItems(first)}>Fill the list again</Button>
        </Empty>
      )}
    </>
  );
}

export function Folds() {
  return (
    <>
      <State name="Working" note="The row folds away while its removal is saved.">
        <Shopping save={() => slowly(800)} />
      </State>
      <State name="Saved at once" note="The saving answers immediately, and the row still folds away first.">
        <Shopping save={async () => {}} />
      </State>
      <State name="Error" note="The removal is refused, so the row comes back.">
        <Shopping save={failing} />
      </State>
      <State name="Long words">
        <div className="narrow">
          <Shopping
            save={() => slowly(800)}
            first={["Enough firewood for the whole winter at the house by the lake, and some to spare"]}
          />
        </div>
      </State>
    </>
  );
}
