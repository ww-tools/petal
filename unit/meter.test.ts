import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Meter } from "../petal/ui/Meter";

type Props = Parameters<typeof Meter>[0];

/** What a screen reader is told, and what is written beside the line. */
function read(value: number, rest: Partial<Props> = {}) {
  const html = renderToStaticMarkup(createElement(Meter, { label: "Games won", value, ...rest }));
  const attribute = (name: string): string | undefined => new RegExp(` ${name}="([^"]*)"`).exec(html)?.[1];
  return {
    role: attribute("role"),
    name: attribute("aria-label"),
    now: attribute("aria-valuenow"),
    text: attribute("aria-valuetext"),
    shown: /<span class="meter-words figures" aria-hidden="true">([^<]*)</.exec(html)?.[1],
    width: /style="width:([^"]*)"/.exec(html)?.[1],
  };
}

test("a meter shows and says its share", () => {
  const cases: [value: number, now: string | undefined, words: string, width: string][] = [
    [0.54, "54", "54\u00a0%", "54%"],
    [0, "0", "0\u00a0%", "0%"],
    [0.002, "0.2", "under 1\u00a0%", "0.2%"],
    [0.005, "0.5", "1\u00a0%", "0.5%"],
    [0.998, "99.8", "99\u00a0%", "99.8%"],
    [0.99999, "100", "99\u00a0%", "99.999%"],
    [1, "100", "100\u00a0%", "100%"],
    [-0.2, "0", "0\u00a0%", "0%"],
    [1.7, "100", "100\u00a0%", "100%"],
    [Number.NaN, undefined, "unknown", "0%"],
    [undefined as unknown as number, undefined, "unknown", "0%"],
  ];
  for (const [value, now, words, width] of cases) {
    const found = read(value);
    expect(found, String(value)).toMatchObject({ role: "meter", name: "Games won", now, text: words, shown: words });
    expect(Number.parseFloat(found.width ?? ""), String(value)).toBeCloseTo(Number.parseFloat(width));
  }

  // A caller's own words are given the share as it is drawn, and are not asked about what is unknown.
  const words = (share: number): string => `${share * 40} of 40`;
  expect(read(0.5, { words })).toMatchObject({ text: "20 of 40", shown: "20 of 40" });
  expect(read(3, { words }).text).toBe("40 of 40");
  expect(read(Number.NaN, { words }).text).toBe("unknown");
});
