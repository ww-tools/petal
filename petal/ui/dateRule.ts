/** What a date box holds, and what has just happened to it. */
export interface DateBox {
  /** The saved day, YYYY-MM-DD, or "" for none. */
  old: string;
  /** The box's value. The browser says "" also while a date is half typed. */
  box: string;
  /** `validity.badInput`: something is in the box that is no date. */
  badInput: boolean;
  /** Picked: no key was pressed to get here, as with the browser's calendar. */
  how: "typed" | "picked";
  event: "change" | "enter" | "leave" | "escape";
  min?: string;
  max?: string;
}

/** Why what is in the box cannot be saved. */
export function wrongDate({ box, badInput, min, max }: Pick<DateBox, "box" | "badInput" | "min" | "max">) {
  if (badInput) return "half";
  if (box === "") return undefined;
  // A year being typed reads as 0002, 0020, 0202 on its way to 2027.
  if (!/^[1-9]\d{3}-\d\d-\d\d$/.test(box)) return "half";
  if (min && box < min) return "early";
  if (max && box > max) return "late";
  return undefined;
}

export function decideDate(now: DateBox): "save" | "keep" {
  const { old, box, how, event } = now;
  if (event === "escape" || wrongDate(now) || box === old) return "keep";
  // While the box is still being used, only a day that was picked is saved.
  if (event === "change") return how === "picked" && box !== "" ? "save" : "keep";
  return "save";
}
