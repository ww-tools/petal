import { expect, test } from "vitest";
import { places } from "../petal/ui/roll";

const changed = (before: string, now: string) => places(before, now).map((p) => [p.now, p.old]);

test("only the digits that changed roll, matched from the right", () => {
  expect(changed("19", "20")).toEqual([
    ["2", "1"],
    ["0", "9"],
  ]);
  expect(changed("9", "19")).toEqual([
    ["1", ""],
    ["9", undefined],
  ]);
});
