import type { CSSProperties, ReactNode } from "react";
import "./table.css";

export interface Column<T> {
  id: string;
  /** Its head, and in a narrow box the words beside its value in each row. */
  name: string;
  cell: (row: T) => ReactNode;
  /** It stands at the far side, with digits of one width. */
  number?: boolean;
  /** The one column that names the row: its cells are row headers. Without it, the first column is that. */
  main?: boolean;
}

interface Props<T> {
  /** What the table is of, for screen readers. */
  label: string;
  /** Puts the label above as a visible caption. */
  shown?: boolean;
  rows: readonly T[];
  id: (row: T) => string;
  columns: readonly Column<T>[];
  /** Shown when there are no rows, with the button that fills it. */
  empty?: ReactNode;
  /** The width in rem of the box it is in, below which the rows stack. */
  stack?: number;
}

/* How it looks stacked. It is here and not in table.css because a container query takes no variable for its width.
   The column heads stay for screen readers, out of sight. */
const stacked = (width: number): string => `@container petal-table (width < ${width}rem) {
  .table[data-stack="${width}"] {
    &, & > caption, & > tbody { display: block; }
    & > thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    & > tbody > tr { display: flex; flex-direction: column; padding: var(--s2) 0; border-bottom: var(--light-rule); }
    & > tbody > tr > * { height: auto; padding: var(--s1) 0; border: 0; text-align: start; }
    & > tbody > tr > th { order: -1; }
    & > tbody > tr > td { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); align-items: baseline; gap: var(--s3); }
    & > tbody > tr > td > .table-name { display: block; }
    & > tbody > tr > .number > .table-value { text-align: end; }
  }
}`;

/** Things compared by column. In a narrow box each row becomes a block, and it is still a table. */
export function Table<T>({ label, shown, rows, id, columns, empty, stack = 36 }: Props<T>) {
  const main = columns.find((column) => column.main) ?? columns[0];
  const none = rows.length === 0 && Boolean(empty);
  const kind = (column: Column<T>): string | undefined => (column.number ? "number" : undefined);
  // The roles are written out: with display: block, browsers no longer take these elements for a table.
  return (
    <div className="table-box">
      <style href={`petal-table-${stack}`} precedence="petal">
        {stacked(stack)}
      </style>
      {/* biome-ignore lint/a11y/noRedundantRoles: see above */}
      <table className="table" role="table" data-stack={stack} style={{ "--columns": columns.length } as CSSProperties}>
        <caption className={shown ? undefined : "unseen"}>{label}</caption>
        {!none && (
          <>
            {/* biome-ignore lint/a11y/noRedundantRoles: see above */}
            <thead role="rowgroup">
              {/* biome-ignore lint/a11y/noRedundantRoles: see above */}
              <tr role="row">
                {columns.map((column) => (
                  // biome-ignore lint/a11y/noRedundantRoles: see above
                  <th key={column.id} role="columnheader" scope="col" className={kind(column)}>
                    {column.name}
                  </th>
                ))}
              </tr>
            </thead>
            {/* biome-ignore lint/a11y/noRedundantRoles: see above */}
            <tbody role="rowgroup">
              {rows.map((row) => (
                // biome-ignore lint/a11y/noRedundantRoles: see above
                <tr key={id(row)} role="row">
                  {columns.map((column) =>
                    column === main ? (
                      // biome-ignore lint/a11y/noRedundantRoles: see above
                      <th key={column.id} role="rowheader" scope="row" className={kind(column)}>
                        <div className="table-value">{column.cell(row)}</div>
                      </th>
                    ) : (
                      // biome-ignore lint/a11y/noRedundantRoles: see above
                      <td key={column.id} role="cell" className={kind(column)}>
                        {/* For the eye only: a screen reader has the column head. */}
                        <span className="table-name small soft" aria-hidden="true">
                          {column.name}
                        </span>
                        <div className="table-value">{column.cell(row)}</div>
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </>
        )}
      </table>
      {none && empty}
    </div>
  );
}
