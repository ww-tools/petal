import { expect, test } from "vitest";
import { type DateBox, decideDate, wrongDate } from "../petal/ui/dateRule";

test("a date is saved when whole, kept when half typed, cleared only when emptied", () => {
  const day = "2027-05-03";
  const next = "2027-06-09";
  const min = "2027-01-01";
  const max = "2027-12-31";
  const events: DateBox["event"][] = ["change", "enter", "leave", "escape"];
  let cases = 0;
  for (const old of ["", day])
    for (const box of ["", day, next, min, max, "2026-12-31", "2028-01-01", "0202-06-09"])
      for (const badInput of [false, true]) {
        // A box with bad input has no value.
        if (badInput && box !== "") continue;
        for (const how of ["typed", "picked"] as const)
          for (const event of events) {
            const whole = !badInput && ["", day, next, min, max].includes(box);
            const due =
              event === "enter" || event === "leave" || (event === "change" && how === "picked" && box !== "");
            const want = whole && box !== old && due ? "save" : "keep";
            const now = { old, box, badInput, how, event, min, max };
            expect(decideDate(now), JSON.stringify(now)).toBe(want);
            cases++;
          }
      }
  expect(cases).toBe(144);

  expect(wrongDate({ box: "", badInput: true })).toBe("half");
  expect(wrongDate({ box: "", badInput: false })).toBeUndefined();
  expect(wrongDate({ box: "0020-05-03", badInput: false })).toBe("half");
  expect(wrongDate({ box: "2026-12-31", badInput: false, min })).toBe("early");
  expect(wrongDate({ box: "2028-01-01", badInput: false, max })).toBe("late");
  // With no limits any whole date will do.
  expect(decideDate({ old: day, box: "1900-01-01", badInput: false, how: "typed", event: "leave" })).toBe("save");
});
