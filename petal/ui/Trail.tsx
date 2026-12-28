import { Link } from "./Link";
import "./wayfinding.css";

interface Place {
  href: string;
  name: string;
}

interface Props {
  /** The page's name. It is the page's title, so give it here and not to a PageHead too. */
  name: string;
  /** What the page belongs to. */
  group?: string;
  before?: Place;
  after?: Place;
  /** The product's router (see Link). */
  go: (to: string) => void;
}

/** A step to a neighbor. Without one its place is kept, so that nothing beside it moves. */
function Step({ to, word, sign, go }: { to: Place | undefined; word: string; sign: string; go: (to: string) => void }) {
  if (!to)
    return (
      <span className="trail-step" aria-hidden="true">
        {sign}
      </span>
    );
  return (
    <Link className="trail-step" href={to.href} go={go} aria-label={`${word}: ${to.name}`}>
      {sign}
    </Link>
  );
}

/** Where one is, for the top bar: the pages before and after, then the name and what it belongs to. */
export function Trail({ name, group, before, after, go }: Props) {
  return (
    <div className="trail">
      {(before || after) && (
        <div className="trail-steps">
          <Step to={before} word="Previous" sign="‹" go={go} />
          <Step to={after} word="Next" sign="›" go={go} />
        </div>
      )}
      <div className="trail-where">
        <h1>{name}</h1>
        {group && <p className="small soft">{group}</p>}
      </div>
    </div>
  );
}
