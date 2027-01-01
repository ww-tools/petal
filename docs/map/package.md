## Give Petal to a product, or keep it up to date
- What is there? `npm run pack` writes petal-<version>.tgz (the version of package.json): compiled parts with types, CSS, fonts, DESIGN.md, SKILL.md and the commands `petal-check`, `petal-drift`, `petal-move`. No screen.
- How does the person get to it? `npm run pack` in Petal at a release; the file is added to the product's ticket (or copied by mandalia), since a step there cannot reach this repository. It lies beside the product's package.json, is committed and is named `file:petal-<version>.tgz`, never a bare version. A published release may be named by its GitHub address instead, which `petal-drift` accepts (petal/DESIGN.md, "Use it").
- How to update? Put the newer file there, then `npm exec petal-move -- petal-<newer>.tgz` and `npm install`.
- How to try it with Playwright? tests/package.spec.ts installs it into an empty product, offline, and opens the page.
- What easily goes wrong? A new kind of file in petal/ is left out until `SHARED` in tools/package.mjs names it; a part that is not exported from petal/ui/index.ts cannot be imported at all; npm's public registry has another package "petal".

## Read every word in another color set
- What is there? The sets of `lookChoices.colors` (petal/ui/look.ts), each by day and by lamplight, in petal/tokens.css.
- How does the person get to it? "Colors" on /parts/look; a product sets `data-colors` on <html> or on a part of a page.
- How to try it with Playwright? tests/contrast.spec.ts measures the pairs of words and ground in its list; tests/warning.spec.ts the amber words.
- What easily goes wrong? A changed color is too weak in one set only; a new pair of words and ground that is not added to the list is not measured.

## Use a helper in a product's own code
- What is there? Helpers that show nothing, among them `useMatches(query)` and `moved(list, from, to)` (`helpers` in src/catalogue.ts; petal/DESIGN.md, "Shared parts"). No screen.
- How does the person get to it? A product imports it from "petal".
- How to try it with Playwright? Not a page of its own: unit/catalogue.test.ts; `useMatches` lays out the catalogue below 701 px.
- What easily goes wrong? The drift check reports a product's own function under an exported name (`COMMON` in design/drift.mjs spares common words).

## Make the Even digit fonts
- What is there? `npm run fonts` writes petal/fonts/even-*.woff2 from the @fontsource packages listed in `FONTS` in tools/even-digits.mjs; `npm run fonts -- --check` only checks them. No screen.
- How does the person get to it? A terminal in Petal after `npm ci`. Another typeface: the steps at the top of the script.
- How to try it with Playwright? Not a page: unit/even-digits.test.ts. /parts/look shows the fonts.
- What easily goes wrong? @fontsource 6 has no .woff files (5.3.1 is pinned). A new made file may differ in header tables from the shipped one, which is no reason to replace it. even.css, LICENSE-even and tokens.css are written by hand.

## Move a product from vendor/petal
- What is there? `petal-move <petal-<version>.tgz | version | address of a GitHub release's .tgz>` in the product root; it lists what it could not change and, when vendor/ is gone, the lines of code that name `"vendor"`. It also updates a product that has moved and removes older packed files.
- How does the person get to it? `npm exec --package=./petal-<version>.tgz -- petal-move petal-<version>.tgz`.
- How to try it with Playwright? tests/package.spec.ts builds and opens a small product before and after.
- What easily goes wrong? Imports of files of ui/ that "petal" does not hand out; a unit test in Node reading the parts' CSS; another library that imports the copy; running it twice must change nothing; a version whose file is not there changes nothing; a newer file than the one named is kept and listed; a command quoted in code becomes `petal-check` or `petal-drift`, but not on a line that runs it (`RUNS`); vendor/ with anything else in it stays, and then its name is not listed; a release address is not opened, so no packed file is removed; any other address changes nothing; what petal-move takes and petal-drift accepts is one pattern (`RELEASE` in design/drift.mjs).

## Hide words from sight in a tilted part of a product
- What is there? `.unseen` (petal/base.css): the design check takes its words as hidden, also inside a rotated element (`unseen` in petal/design/rules.ts). No screen.
- How does the person get to it? A product puts the class on words for screen readers only.
- How to try it with Playwright? tests/design-rules.spec.ts, "tilted".
- What easily goes wrong? A turned box of 1 px measures more than 1 px by `getBoundingClientRect`.

## Let a wide grid or table scroll in a product's design check
- What is there? `data-design-sideways="what scrolls"` on the box that scrolls (petal/design/rules.ts; petal/DESIGN.md, "Checked automatically"). No screen.
- How does the person get to it? A product writes it in its own markup, once it has a Petal that knows it.
- How to try it with Playwright? tests/design-rules.spec.ts, "named frame".
- What easily goes wrong? The mark on a box around the scroller does nothing; a frame wider than the window still fails as the page; an empty name or a mark around the page is a finding.

## Move among a product's buttons with the arrow keys
- What is there? `Button` passes `tabIndex`, `onFocus`, `onKeyDown`, `onBlur` and `ref` to the `<button>` (petal/ui/Button.tsx); the grid and its arrow keys are the product's own. No screen in Petal.
- How does the person get to it? A product gives `tabIndex={0}` to one button and `-1` to the others.
- How to try it with Playwright? tests/passed-on.spec.ts, "tabIndex": Tab goes past a button with -1.
- What easily goes wrong? If no button keeps 0, Tab skips them all, such as after the one that had it is removed.

## Keep a picture's own colors in a product's design check
- What is there? Literal and named colors in an .svg file are no finding (`report` in `check()`, petal/design/check.mjs; petal/DESIGN.md, "Checked automatically"). No screen.
- How does the person get to it? A product puts its approved picture in public/ or src/ as it is.
- How to try it with Playwright? Not a page: design/check.test.mjs, or `node petal/design/check.mjs public`.
- What easily goes wrong? Gradients, shadows, fonts, sparkles and button words are still findings there; a drawing inside code is still held to the colors.

## Show a changing number without it jiggling
- What is there? `.figures` (petal/base.css), which `table`, `time`, `output`, `progress` and `input[type="number"]` have by themselves: digits of one width, in headings and code too. No screen.
- How does the person get to it? A product uses one of those elements, or puts the class on its own.
- How to try it with Playwright? tests/figures.spec.ts builds its own page; /parts/look shows two lines of `.figures` in the chosen font.
- What easily goes wrong? An element not on that list needs the class; `document.fonts.load` of an Even font gives no face unless the text it is given has digits.

## Which products have left vendor/petal
PTL-74 was set to wait for each product's own ticket. Petal's repository cannot see the products, so none of this is checked from here.

| Product | Moved by | State |
| --- | --- | --- |
| mandalia and the template | MAND-142 | moved, going by PTL-74's wait |
| not named in PTL-74 | PAPER-83 | moved, going by PTL-74's wait |
| Porophet / Rift Study | RIFT-79 | moved, going by PTL-74's wait |
| not named in PTL-74 | NASH-98 | moved, going by PTL-74's wait |
| not named in PTL-74 | RIFT2-77 | moved, going by PTL-74's wait |
| Poroscope | PSC-35 | moved, going by PTL-74's wait |
