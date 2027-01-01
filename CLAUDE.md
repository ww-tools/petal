# Working on this product

Notes, not orders that outrank a brief.

## Where things are
- `petal/`: what other products receive (the package "petal"): parts in `ui/`, tokens,
  base styles, fonts, design checks, `move.mjs`.
- `tools/package.mjs`: makes that package, into node_modules/petal for `src/` and into the .tgz others install.
- `src/`: Petal's own app, the catalogue. `catalogue.ts` lists the pages; add their addresses to `tests/design-pages.json`,
  and give each a demo (`App.tsx`), a small one for "/" (`demos/previews.tsx`) and its code (`about.ts`).
- `server.js`: serves the built pages; saved data belongs in `DATA_DIR`.
- `petal/DESIGN.md`: how it looks and behaves.
- `tests/`: browser tests. `unit/` and `design/`: the rest.
- `docs/map/README.md`: the map of what a person can do here.

## Learned here
- Add a line only for something that cost time and cannot be seen in the code.
- When a check or lint rule can catch it, add that instead of a line.
- Remove lines that are no longer true.
- At most 40 lines below, grouped under a heading per area. Put a line in its area, not at the end, so that two changes rarely clash.

### Changing petal/
- A change in petal/ reaches every product. Keep names and props working.
- When one has to change, keep the old way for as long as a product may use it, and say in the summary what to do.
- Nothing in petal/ imports from outside it except react and react-dom, fetches anything, or knows a product.

### Package
- `src/` imports "petal" from node_modules, made anew by vite.config.ts and the type check: after a change in petal/,
  `node tools/package.mjs` before `tsc` alone, and restart `npx vite`.
- The `exports` in petal/package.json name the sources, not the compiled files. tools/package.mjs turns them into the
  compiled ones.
- `"shares"` in mandalia.json is what makes Petal a library to mandalia, not only what copied it into products. Keep it
  until mandalia is known to hand out the package without it.
- A new export makes the drift check fail products with a function of their own by that name. For a common word, add it
  to `COMMON` in petal/design/drift.mjs.

### Design check
- A color written in `src/` on purpose needs two exceptions on its line: `/* design: why */` for check.mjs and, after
  it, `// petal: why` for drift.mjs.
- `uncomment` turns comments into as many blanks, so a look back over a fixed number of characters may see nothing
  else. Use `behind` in check.mjs.
- What a quote or `/` means cannot be told from the characters beside it (`=> /`/`, `{a}'s`): a wrong guess hides every
  style up to the next quote, in silence. Ask `read` in check.mjs. After changing it, compare it with `parseSync` of
  `rolldown/utils` over src, petal and node_modules; cases made up by hand missed this twice.

- rules.ts runs on well over a thousand pages in one check, which has 15 minutes on a busy computer. A question to
  Playwright per control took half of it: ask inside the page (`look`), and Playwright only what stays in doubt.
- All browser tests as one check outgrew that, so mandalia.json runs two shards. Add a third when one nears the limit.

### Select
- A native select cannot wrap its chosen words: `.select-value` shows them over it. What styles the words of `.select`
  (font, padding) has to style it too, and design/rules.ts measures it instead of the select.

### Button
- `.button.main:hover` and `.button.bare:hover` outrank a plain state rule and bring a ground made for other words. Try
  a new state hovered, on every kind, by day and by lamplight.
- A button's underline crosses its inner boxes only while the button is a flex or grid box, and the button's computed
  style says underline either way. Test the inner span, or the pixels with `display: block`.
- A `min-width` on `.button` replaces a flex item's automatic minimum (its longest word), seen only on touch. The floor
  for a finger is therefore on what is inside (base.css).

### Popovers
- Chrome closes a `popover="auto"` opened during a press when a left button or finger lets go (a long press), though
  not after a right click: trying only that hides it.

### Dragging
- A finger's scroll is stopped only by a `touchmove` listener that is not passive and was on the element before the touch: React's `onTouchMove` cannot, and `touch-action` is read when the finger lands. Try by real touches (CDP `Input.dispatchTouchEvent`); Playwright's mouse shows none of it.
- A pointer's `isPrimary` is about the whole screen, not the part: with a thumb resting anywhere, the finger that drags is not primary.

### Catalogue
- A part's page with `.chore-board` in it is laid out as a board, over the whole width: give another demo's cards a
  class of their own.

- Beside the list of states a column can be as narrow as a phone's (380 px at 1440, wide at 1024), and `.across` wraps a
  fieldset or group whole. Try a state at 390 and 1440.
- Tests find a demo's group or button by name over the whole page: give a new state words of its own.

### Colors
- A variable that names a color with var() (--light-rule) is worked out where it is declared: declare it in the color
  block of tokens.css, or a part with data-colors keeps the page's.
- No design check measures a control's edge or mark. --rule-2 on --field is under 3:1 (sage by lamplight): Switch uses
  --soft, and tests/switch.spec.ts measures every set.

### Light
- `shine` changes `data-light` a moment later (view transition): a write right after it is undone by it. main.tsx puts
  the page right before `followLight` for this.
- A test of a movement stops it from inside the page, armed before the action (`stopAt` in tests/effects.spec.ts): most
  last 200 ms. What a part ends by a timer (Reveal, Band) also needs `page.clock`.

### TopBar
- A second TopBar outside a box that scrolls takes over the page's `--top-bar-height`: give a demo its own box, with `isolation: isolate`, or its bar
  lies over the page's (both have z-index 10).
- A part of the bar with `flex-basis: 0` and `min-width: 0` counts as nothing when the row breaks, so its words lie under
  the next part. Try `where`, `pages`, an action and `status` together from 701 px up, with a long option in the Select.

### ScrollColumns
- A strip that scrolls sideways is a scroll box, so its sticky names stick to it, not to the page: the part tells CSS
  where the strip is (`--columns-at`). Try names with the page scrolled, at a width where the strip is too narrow.

### Table
- A container query takes no variable, so the stacked look is written per `stack` width in Table.tsx.
- Only `overflow-wrap: anywhere` keeps a table inside its box (`break-word` lets it grow), and it lets one long column
  squeeze the others: hence the floors in table.css, capped by the box. Try long words in heads and numbers too.

### Containers
- A `container-type` element has no width from its words, and its `contain-intrinsic-inline-size` is also its smallest
  width, which holds a grid item, flex item or fieldset around it open. For a width only wished for, see `.choices`.

### Date boxes
- Writing `value = ""` over `""` leaves a half typed date showing. `blur()` from a test does nothing while the focus is on
  the calendar button inside the box: leave by clicking elsewhere.

### Unit tests
- `import from "petal"` fails for a part with CSS ("Unknown file extension"): import its file in petal/ui.

### Dialog
- A closed dialog stays in sight while it leaves, so `toBeVisible` passes on one that Escape just closed. Tests of
  staying open look for `dialog[open]`.

### Fonts
- No stand-in font breaks lines as the real one does (it matches the average width, and differs by computer). So the
  looks' fonts are `font-display: optional`; do not make them `swap`.
- In Chrome an `optional` face that was late once stays unused until reload, also after `document.fonts.load` or writing
  its rule anew. A `new FontFace` of the same file is used: `load` in ui/look.ts.
- @fontsource packages of version 6 have no .woff files, which tools/even-digits.mjs reads: keep its sources at 5.

### Tests
- Under `NODE_ENV=production` `npm install` leaves out devDependencies in silence: a test that installs a product says
  `--include=dev`.
- A fresh checkout has no node_modules: `npm ci` first. `npx biome` then fetches an unrelated package of that name.
- The browser tests are served from `dist/`: `npm run build` before `npx playwright test`, or they try the old code.
- What must stay in sight is tried by scrolling the page as well as the box: past the end of a list the wheel moves the
  page, which a test that only sets the box's scrollTop never does.
- After `setViewportSize`, wait for something the new width shows before measuring: what asks `matchMedia` in script is
  drawn a moment later.
- A narrow window is not a phone: it keeps a mouse, so `(pointer: coarse)` styles and the 44 px rules show only with
  `isMobile` and `hasTouch`.
- What a test must prove goes in no file named like a test (`*.spec.ts`, `*.test.ts`): mandalia keeps those when it
  takes a change out to see the new test fail. So designTests is in `petal/design/screens.ts`.
- A design test passes on a page that lacks the new state. For a state that a design test must prove, name it in
  `judged` in tests/design.spec.ts.
- Only the browser knows `product.localhost`: Playwright's `request` fails there with EAI_AGAIN, so fetch from the page.
- tests/parts.spec.ts compares where buttons of /parts/button are on screen: a state added above theirs makes the click
  scroll and fails it. Add new states after them.
