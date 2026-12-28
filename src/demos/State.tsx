import type { ReactNode } from "react";

interface Props {
  name: string;
  note?: string;
  /** For what needs the whole width, such as a board. */
  wide?: boolean;
  children: ReactNode;
}

/** One state of a part, under its name. */
export function State({ name, note, wide, children }: Props) {
  // An address can lead to it (Contents).
  const id = `state-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section id={id} data-name={name} className={wide ? "state stack wide" : "state stack"}>
      <h2>{name}</h2>
      {note && <p className="soft">{note}</p>}
      <div>{children}</div>
    </section>
  );
}

/** Something that takes a moment, such as saving. */
export const slowly = (ms = 1500): Promise<void> => new Promise((done) => setTimeout(done, ms));

export const failing = async (): Promise<never> => {
  await slowly(600);
  throw new Error("That was not saved. Check your connection and try again.");
};
