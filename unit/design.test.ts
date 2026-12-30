import { expect, test } from "vitest";
import { lookChoices } from "../petal";
import { designTests } from "../petal/design/design.spec";

test("designTests opens every screen at the largest size in every font, and once on a touch phone", () => {
  const titles: string[] = [];
  const phones: object[] = [];
  const note = (title: string): void => void titles.push(title);
  const addresses = ["/", "/things"];
  const use = (options: object): void => void phones.push(options);
  const describe = Object.assign((group: () => void) => group(), { configure: () => {} });
  designTests({ test: Object.assign(note, { describe, use }), expect }, addresses);
  for (const address of addresses) {
    for (const type of Object.keys(lookChoices.type))
      expect(titles).toContain(`design: ${address} at 390 in ${type}, largest`);
    expect(titles).toContain(`design: ${address} at 1024 in averia, largest`);
    expect(titles.filter((title) => title === `design: ${address} on a touch phone`)).toHaveLength(1);
  }
  expect(phones).toEqual([{ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }]);
});
