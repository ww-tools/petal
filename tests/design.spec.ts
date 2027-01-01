// Every screen listed in design-pages.json is held to petal/DESIGN.md. Add each new screen there.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { designTests } from "../petal/design/design.spec";

designTests({ test, expect }, JSON.parse(readFileSync(new URL("design-pages.json", import.meta.url), "utf8")));

// An address with no part behind it keeps every rule too, so it would pass as if the part's page were there.
test.afterEach(async ({ page }) => {
  await expect(page.getByText("There is no part at this address")).toHaveCount(0);
});

// A page without the state a rule is to judge keeps that rule as well. So what must be on a page to be judged is named
// here: on Radios a choice that is off in a group that is on, whose words the contrast rule does not pass over;
// on Button the narrowest there is, a small picture over one sign, for the width a finger needs; on Switch one with
// its name unseen, for the same.
const judged: Record<string, string[]> = {
  "/parts/button": ["#state-one-sign .button.pictured"],
  "/parts/switch": ["#state-name-beside-the-switch .switch-row"],
  "/parts/radios": [
    "#state-one-switched-off .radio:has(input:disabled)",
    "#state-compact-one-switched-off .radios-compact .radio:has(input:disabled)",
  ],
};
test.afterEach(async ({ page }) => {
  const { pathname } = new URL(page.url(), "http://none");
  for (const what of judged[pathname] ?? [])
    await expect(page.locator(what), `${pathname} does not show what its rules are to judge`).toBeVisible();
});
