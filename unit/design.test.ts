import { expect, test } from "vitest";
import { lookChoices } from "../petal";
import { designTests } from "../petal/design/design.spec";

/** The titles designTests makes for these addresses, each with the options of the `test.use` of its group. */
function made(addresses: string[]): [title: string, context: object | undefined][] {
  const tests: [string, object | undefined][] = [];
  let context: object | undefined;
  const note = (title: string): void => void tests.push([title, context]);
  const use = (options: object): void => {
    context = options;
  };
  // What a group asks of the browser ends with the group.
  const group = (body: () => void): void => {
    body();
    context = undefined;
  };
  const describe = Object.assign(group, { configure: () => {} });
  designTests({ test: Object.assign(note, { describe, use }), expect }, addresses);
  return tests;
}

const addresses = ["/", "/things"];

test("designTests opens every screen at the largest size in every font", () => {
  const titles = made(addresses).map(([title]) => title);
  for (const address of addresses) {
    for (const type of Object.keys(lookChoices.type))
      expect(titles).toContain(`design: ${address} at 390 in ${type}, largest`);
    expect(titles).toContain(`design: ${address} at 1024 in averia, largest`);
  }
});

test("designTests opens every screen once on a touch phone and once on a touch tablet", () => {
  const phone = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true };
  const tablet = { viewport: { width: 1024, height: 698 }, isMobile: true, hasTouch: true };
  const touched = made(addresses).filter(([, context]) => context);
  expect(touched).toEqual([
    ...addresses.map((address) => [`design: ${address} on a touch phone`, phone]),
    ...addresses.map((address) => [`design: ${address} on a touch tablet`, tablet]),
  ]);
});
