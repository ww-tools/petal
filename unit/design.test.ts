import { expect, test } from "vitest";
import { lookChoices } from "../petal";
import { designTests } from "../petal/design/design.spec";

test("designTests opens every screen at the largest size in every font", () => {
  const titles: string[] = [];
  const note = (title: string): void => void titles.push(title);
  const addresses = ["/", "/things"];
  designTests({ test: Object.assign(note, { describe: { configure: () => {} } }), expect }, addresses);
  for (const address of addresses) {
    for (const type of Object.keys(lookChoices.type))
      expect(titles).toContain(`design: ${address} at 390 in ${type}, largest`);
    expect(titles).toContain(`design: ${address} at 1024 in averia, largest`);
  }
});
