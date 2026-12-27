import { useState } from "react";
import { Button, Empty, Skeleton, toast } from "../../petal";
import { State, slowly } from "./State";

export function Messages() {
  return (
    <>
      <State name="News" note="It goes away by itself. Several stack up and spread out on pointing.">
        <Button onPress={() => toast("Expense added")}>Show news</Button>
      </State>
      <State name="Error" note="A problem stays until it is closed.">
        <Button onPress={() => toast("That was not sent. Check your connection and try again.", "problem")}>
          Show a problem
        </Button>
      </State>
      <State name="Long words">
        <Button
          onPress={() =>
            toast(
              "Anna added the electricity, water and heating bill for the Donaudampfschifffahrtsgesellschaft and asks everyone to pay by Friday.",
            )
          }
        >
          Show a long message
        </Button>
      </State>
    </>
  );
}

export function Empties() {
  const [count, setCount] = useState(0);
  return (
    <>
      <State name="Working">
        {count === 0 ? (
          <Empty text="No expenses yet.">
            <Button kind="main" onPress={() => setCount(1)}>
              Add expense
            </Button>
          </Empty>
        ) : (
          <div className="stack start">
            <p>Firewood, 24.00</p>
            <Button onPress={() => setCount(0)}>Take it away</Button>
          </div>
        )}
      </State>
      <State name="Long words">
        <Empty text="Nothing has been written down for the Donaudampfschifffahrtsgesellschaft since we came back from the lake.">
          <Button onPress={() => toast("Added")}>Write the first thing down</Button>
        </Empty>
      </State>
    </>
  );
}

export function Skeletons() {
  const [loading, setLoading] = useState(false);
  return (
    <>
      <State name="Loading" note="Shaped like the rows that are coming. After a second it says for how long.">
        <Skeleton rows={4} />
      </State>
      <State name="Working" note="The rows take its place when they arrive.">
        <div className="stack start">
          <Button
            onPress={async () => {
              setLoading(true);
              await slowly(2000);
              setLoading(false);
            }}
          >
            Fetch again
          </Button>
          <div className="wide">
            {loading ? (
              <Skeleton rows={2} />
            ) : (
              <ul className="ruled">
                <li className="row">Firewood</li>
                <li className="row">Salt</li>
              </ul>
            )}
          </div>
        </div>
      </State>
    </>
  );
}
