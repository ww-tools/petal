import { useState } from "react";
import { Button, type Column, Empty, Table, toast } from "petal";
import { State } from "./State";

interface Cost {
  id: string;
  who: string;
  what: string;
  when: string;
  amount: string;
}

const costs: Cost[] = [
  { id: "wood", who: "Anna", what: "Firewood", when: "3 June", amount: "124.00" },
  { id: "boat", who: "Bo", what: "Boat for a day", when: "4 June", amount: "60.50" },
  { id: "salt", who: "Chloé", what: "Salt and coffee", when: "6 June", amount: "8.20" },
];

const long: Cost[] = [
  {
    id: "long",
    who: "Maximiliane Theodora",
    what: "Donaudampfschifffahrtsgesellschaftskapitänsmütze",
    when: "7 June",
    amount: "1,048.00",
  },
  {
    id: "wood",
    who: "Bo",
    what: "Two large sacks of firewood for the stove in the room upstairs, from the farm",
    when: "8 June",
    amount: "DE89370400440532013000",
  },
];

const id = (cost: Cost): string => cost.id;

const columns: Column<Cost>[] = [
  { id: "who", name: "Who", cell: (cost) => cost.who },
  { id: "what", name: "What", main: true, cell: (cost) => cost.what },
  { id: "when", name: "When", cell: (cost) => cost.when },
  { id: "amount", name: "Amount", number: true, cell: (cost) => cost.amount },
];

// A column name and a number that are each one long word must break too.
const longNames: Column<Cost>[] = columns.map((column) =>
  column.id === "when" ? { ...column, name: "Zahlungseingangsdatum" } : column,
);

const reminding: Column<Cost>[] = [
  ...columns,
  {
    id: "reminder",
    name: "Reminder",
    cell: (cost) => (
      <Button label={`Remind about ${cost.what}`} onPress={() => toast(`A reminder about ${cost.what} is sent`)}>
        Remind
      </Button>
    ),
  },
];

export function Tables() {
  const [added, setAdded] = useState<Cost[]>([]);
  return (
    <>
      <State name="Working" wide>
        <Table label="Shared costs" shown rows={costs} id={id} columns={columns} />
      </State>
      <State name="In a narrow box" note="The box decides, not the window.">
        <div className="narrow">
          <Table label="Shared costs" shown rows={costs} id={id} columns={columns} />
        </div>
      </State>
      <State name="Empty">
        <Table
          label="Costs in July"
          shown
          rows={added}
          id={id}
          columns={columns}
          empty={
            <Empty text="No costs yet.">
              <Button onPress={() => setAdded(costs)}>Add costs</Button>
            </Empty>
          }
        />
      </State>
      <State name="Long words" wide>
        <Table label="Long costs" rows={long} id={id} columns={longNames} />
      </State>
      <State name="With a button in each row" wide>
        <Table label="Costs to settle" rows={costs} id={id} columns={reminding} />
      </State>
    </>
  );
}
