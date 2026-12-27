import type { ReactNode } from "react";

/** One state of a part, under its name. */
export function State({ name, note, children }: { name: string; note?: string; children: ReactNode }) {
  return (
    <section className="state stack">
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
