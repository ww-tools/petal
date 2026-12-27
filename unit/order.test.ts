import { describe, expect, it } from "vitest";
import { merge, moved, neighbour, placeAt, shift } from "../petal/ui/order";

const boxes = [
  { top: 0, height: 40 },
  { top: 40, height: 80 },
  { top: 120, height: 40 },
];

describe("order", () => {
  it("moves one item", () => {
    expect(moved(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moved(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
  });

  it("finds the place under a dragged row of another height", () => {
    expect(placeAt(boxes, 0, 30)).toBe(0);
    expect(placeAt(boxes, 0, 50)).toBe(1);
    expect(placeAt(boxes, 0, 120)).toBe(2);
    expect(placeAt(boxes, 2, -70)).toBe(1);
    expect(placeAt(boxes, 2, -120)).toBe(0);
  });

  it("makes room", () => {
    expect([0, 1, 2].map((i) => shift(boxes, 0, 2, i))).toEqual([120, -40, -40]);
    expect([0, 1, 2].map((i) => shift(boxes, 2, 0, i))).toEqual([40, 40, -120]);
    expect([0, 1, 2].map((i) => shift(boxes, 1, 1, i))).toEqual([0, 0, 0]);
  });

  it("keeps removed rows where they were", () => {
    const id = (s: string) => s;
    const before = merge([], ["a", "b", "c", "d"], id, true);
    const after = merge(before, ["b", "d"], id, true);
    expect(after.map((r) => `${r.id}${r.gone ? "-" : ""}`)).toEqual(["a-", "b", "c-", "d"]);
    expect(merge(before, ["b"], id, false).map((r) => r.id)).toEqual(["b"]);
  });

  it("chooses a neighbour", () => {
    expect(neighbour(["a", "b", "c"], ["a", "c"], "b")).toBe("c");
    expect(neighbour(["a", "b", "c"], ["a"], "c")).toBe("a");
    expect(neighbour(["a"], [], "a")).toBeUndefined();
  });
});
