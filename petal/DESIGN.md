# The look and behaviour of every mandalia product

mandalia's own look is the design system. Numbers are borrowed from Apple HIG, Material 3, Fluent 2, Carbon, Atlassian and Ant Design; their styles are not mixed in.
Petal is the source of truth: the values are in tokens.css and base.css, the parts in ui/. Use them; do not invent new ones. Paths here are inside Petal's folder: `petal/` in Petal itself, `node_modules/petal/` in a product.

## Use it

A product has Petal as a dependency: the packed file petal-<version>.tgz, which lies in the product root beside package.json, is committed there (a .gitignore that lists `*.tgz` has to let it through) and is named in package.json as `"petal": "file:petal-<version>.tgz"`. A product may instead name a published release by its address, `"petal": "https://github.com/<owner>/petal/releases/download/v<version>/petal-<version>.tgz"`, with the same version in both places; no file lies in the product then. Never a bare version: npm would fetch the unrelated "petal" of its public registry. No registry has this Petal, and the package is marked private so that nobody publishes it.

A step in a product cannot reach Petal's repository. The file is made in Petal by `npm run pack` at a release and added to the product's ticket, or copied into the product by mandalia.

To add it to a product, put the file there and run `npm install ./petal-<version>.tgz`. To update, put the newer file beside the old one and run:

```sh
npm exec petal-move -- petal-<newer>.tgz
npm install
```

It names the newer file in package.json and removes the older petal-<version>.tgz files from the product root; running it again changes nothing. Commit the new file, the removal, package.json and package-lock.json together.

For a release address, npm has to reach GitHub to install. To move to one or update it:

```sh
npm exec petal-move -- <address>
npm install
```

Only an address of the form above is taken. It is written as given and not opened. Packed files in the product root stay and are listed; remove them once `npm install` has worked.

It needs react and react-dom of its own, no font package. Import `petal/base.css` once, parts from `petal` (`import { Button } from "petal"`; `petal/tokens.css` is the colors and measures alone), have `<Toasts />` (and, for charts, `<Tips />`) once at the root, and call `followLight()` and `applyLook()` once at the start. So that a page never opens by day or in the usual look and then turns, its `<head>` has this:

```html
<script>
  document.documentElement.dataset.light = matchMedia("(prefers-color-scheme: dark)").matches ? "lamplight" : "day";
  try {
    const look = JSON.parse(localStorage.getItem("look"));
    for (const name of ["colors", "type", "size"]) if (look?.[name]) document.documentElement.dataset[name] = look[name];
    if (look?.light === "day" || look?.light === "lamplight") document.documentElement.dataset.light = look.light;
    if (look?.still === true) document.documentElement.dataset.still = "true";
  } catch {}
  const type = document.documentElement.dataset.type || "averia";
  for (const link of document.querySelectorAll("link[data-look]")) if (link.dataset.look === type) link.rel = "preload";
</script>
```

The looks' fonts are `font-display: optional`: one that is not there at the first paint is not used on that load, which stays in a font of the computer sized to it, so that no text moves. So that it is there, the script above asks early for the files of the chosen look. It finds them in links that come **before** it in the `<head>`, four for each look, with no `rel` (nothing is fetched until the script gives one) and the address the build knows the file by (in a product `/node_modules/petal/fonts/…`):

```html
<link data-look="averia" as="font" type="font/woff2" crossorigin href="…/fonts/averia-sans-libre-latin-400-normal.woff2">
```

| `data-look` | files in `fonts/`, each as `…-latin-400-normal.woff2` and `…-latin-700-normal.woff2` |
| --- | --- |
| averia | averia-sans-libre, averia-serif-libre |
| alegreya | alegreya, alegreya-sans |
| clear | literata, atkinson-hyperlegible |
| round | fredoka, nunito |

A product with an earlier head still works. Without the `look?.light` line, a page whose chosen light is not the computer's opens in the computer's and then turns; without such links (or with plain `rel="preload"` links for Averia), only the early loading of the chosen look is missing.

A unit test that runs in Node (Vitest) and loads parts needs `test: { server: { deps: { inline: ["petal"] } } }` in its settings, since Node cannot read the parts' CSS.

### Move from vendor/petal
From the product root, with the packed file beside package.json (it stays there, and is committed):

```sh
npm exec --package=./petal-<version>.tgz -- petal-move petal-<version>.tgz
npm install
```

It takes out vendor/petal, puts petal in package.json, and changes imports, CSS imports, paths, the checks in mandalia.json and scripts in package.json. A check's command quoted in a test becomes `petal-check` or `petal-drift` too, except on a line that runs it (`execSync` and the like), where it points into node_modules/petal. vendor/ goes too when nothing else is in it; then the lines of code that name only the folder (`"vendor"`) are listed, for you to change as each test means. It lists what it could not change; running it again changes nothing. `petal-move` also takes a release address: `npm exec --package=<address> -- petal-move <address>`. A version alone (`petal-move 1.2.3`) means the file petal-1.2.3.tgz in the product root; when that is not there, nothing is changed.

The checks no longer support a copy in vendor/petal: `petal-drift` reports one, and the move above takes it out.

## Tokens (the only values allowed)
- Color: only the names in tokens.css (--ground, --aside, --field, --ink, --soft, --rule, --rule-2, --btn, --on-btn, --btn-hover, --btn-2, --need, --accent-text, --tab, --tab-hover, --line, --cold, --leaf-text, --warn-text). Default set pink-and-cream; day or lamplight follows the computer unless the person chose one (`data-light` on <html>, never a `prefers-color-scheme` rule of your own). No literal colors, gradients, glows or shadows.
- Type: Averia Serif Libre for headings, Averia Sans Libre for text, Courier Prime only for code and identifiers, or the fonts the person chose (Look, below): write `var(--serif)` and `var(--sans)`, never a font's name. Sizes: --small, 1rem, --head, --title, and h3 1.0625rem. Weights 400 and 700.
- Space (4 px base, Fluent and Carbon): --s1 4, --s2 8, --s3 16, --s4 24, --s5 32, and 48 and 64 between page sections. 12 px inside fields.
- Controls 44 px high (Apple and Fluent touch target); rows 36 px; menu items 40 px. On a touch screen (`(pointer: coarse)`) rows and menu items are 44 px too: `--row` does it, so write rows with it, never 36 px.
- Radius: 3 px for fields, menus and dialogs, 5 px (--round) for buttons. Nested corners: outer radius = inner radius + padding (`.nest`, `.nest.buttons` in base.css).
- Numbers that change keep digits of one width: tables, `time`, `output` and number fields do by themselves, anything else gets `.figures`. The font that does it is `--figures`: Averia has no such digits, so `font-variant-numeric` alone changes nothing. It follows the chosen fonts. Text outside h1 to h3 that is set in --serif also sets `--figures: var(--figures-serif)`. A product with fonts of its own changes `--figures-sans` and `--figures-serif` with them. The Even fonts behind them (fonts/even.css, digits only) are made in Petal's own repository by tools/even-digits.mjs (`npm run fonts`).
- Lines: --light-rule between rows, --heavy-rule under a page head. Separate groups with space before lines.
- Widths to support: 390, 768, 1024, 1280, 1440. Under 700 px the page edge is 16 px (Material compact), else 28 px. No sideways scrolling, except a row of tabs and a ScrollColumns that asks for `sideways`.

## Layout
- One main thing on each screen, near the top left. One filled (main) button per view.
- Moving between the pages of a product does not load it again (`Link`), and what is marked as chosen in a list does not change its width.
- Every page longer than the window has `TopBar` at its top and `BackToTop` at its end; a box that scrolls a long list by itself has a `BackToTop` at its end too (ScrollColumns brings its own). Lists side by side that scroll each by themselves are `ScrollColumns`. A product keeps no sticky header or way back to the top of its own.
- Whatever else sticks to the top of the page sits at `top: var(--top-bar-height)`, under the bar.
- Related things close together, unrelated things further apart. Align labels, controls and columns.
- Show a summary first and details on demand. Controls sit beside what they change.
- No cards inside cards. No card where a list row does. No colored left borders, decorative badges, eyebrow labels, uppercase headings or sparkle icons. Badges only for something that needs attention. Icons only when they help someone recognise an action.

## Phone and touch
Every screen works on a phone, by touch.
- The page's `<head>` has `<meta name="viewport" content="width=device-width, initial-scale=1">`. Without it a phone lays the page out 980 px wide and shows it small.
- A control is at least 44 px high and wide, also a row and a link that stands alone. A link in running text is left as it is.
- Text in a field is at least 16 px, also in the small text size: with less, Safari on an iPhone zooms in. base.css and the parts see to it; a product's own class does not make it smaller.
- What is fixed or sticky at the top or bottom covers at most a third of the height (the window of a phone is about 390 by 664).
- Nothing needs hover. What appears on pointing also comes by a tap or a long press, or is in sight from the start. A `title` attribute never shows on a phone: put nothing needed in one.
- HTML drag and drop (`draggable`, ScrollColumns' `onDrop`) does not start by touch everywhere. It always needs another way to the same end, such as a menu or buttons.

## Words
- Remove every sentence the person can finish the task without. One name per thing. Each fact once per screen.
- Buttons say what they do ("Add expense", never "Submit" or "OK"). One clear label per field.
- No slogans, no developer words.

## Behaviour
- Every state exists: loading (one skeleton shaped like the result), empty (with the button that fills it), error (what to do), disabled, hover, focus, selected. Never show "empty" while loading.
- Keyboard reaches everything; focus is visible; contrast 4.5:1 for text, 3:1 for large text and control edges.
- Reloading keeps tabs, filters and sorting (keep them in the address). Tabs in a dialog and small choices are not kept.
- No dialog inside a dialog. Nothing can be sent twice.
- `hidden` hides any element, whatever its class sets as `display`, also against a product's own rule (base.css); `hidden="until-found"` is left to the browser. To show something at some widths only, use a class, not `hidden`.
- Motion is short (120 to 250 ms), never delays the person, and stops under prefers-reduced-motion and `data-still="true"` on <html>.
- What takes more than a second says for how long it has taken.

## Look
What a person can choose for every page, set on <html> and remembered in this browser (`localStorage`, "look"). `setLook({ type: "clear" })` changes some of it, `useLook()` reads it for a settings screen, `lookChoices` has the values and their words. All of it shows at once (the light with a wipe), except that another font is written on <html> only when its files are there or have failed, after two seconds at the latest, and shows without a reload. So change the font with `setLook`, not by writing `data-type` yourself.
- `data-light`: `light` is "day", "lamplight" or "computer" (default, "As the computer"). The attribute is only ever day or lamplight: for "computer", what the computer says. A chosen light is taken by other open tabs too. A settings screen offers `lookChoices.light` with `setLook({ light })`.
- `data-colors`: pink-and-cream (default), gold-and-rose, strawberries, sage, plum, linen. It also works on any element, so that a part of a page has another set, or the usual one back. The part takes the page's light, or shows its own with `data-light="day"` or `"lamplight"` (without `data-colors`, `data-light` does nothing on a part). A part without it takes the page's light, also inside a part that has one. The part has to paint itself: `background: var(--ground); color: var(--ink)`. A row of samples:

```tsx
<div className="across">
  {Object.entries(lookChoices.colors).map(([colors, name]) => (
    <span key={colors} data-colors={colors} className="sample">{name}</span>
  ))}
</div>
```

```css
.sample {
  padding: var(--s2) var(--s3);
  border: var(--light-rule);
  border-radius: 3px;
  background: var(--ground);
  color: var(--ink);
}
```
- `data-type`: averia (default); alegreya (Alegreya, Alegreya Sans); clear (Literata, Atkinson Hyperlegible); round (Fredoka, Nunito); system (Georgia, system-ui). A font is fetched only when words are set in it.
- `data-size`: small 15 px, regular 16 (default), large 18, largest 20. Give widths that hold words in rem, so that they grow with it.
- `data-still="true"`: nothing moves, as under prefers-reduced-motion. Script asks `still()`.

## Details, when the product has the thing
1 Submenu stays open while the pointer travels to it (safe triangle). 2 What cannot be taken back, a delete or another weighty yes: hold the button (keyboard: hold Enter or Space), no popup. 3 Nested corners: outer = inner + padding. 4 Changing numbers: digits of one width (`--figures`). 5 Menus grow from the button that opened them. 6 A count that went up pulses once. 7 An opened card grows into the page. 8 Swapped icons cross-fade with a blur. 9 Scrolling past the end of a list gives a little and springs back, where the system does not already. 10 Dialog: the rest of the page dims and blurs. 11 Switching day and lamplight wipes across instead of flashing. 12 A changed number rolls up or down so the direction is seen. 13 A result that was being checked appears letter by letter. 14 A dragged item lifts and the others make room. 15 Overlapping avatars fan out on hover. 16 Several messages stack and expand on hover. 17 Touch lists: swipe a row for its actions, which also exist without swiping. 18 On success the check mark draws itself. 19 Carousel side items sit smaller behind the middle one. 20 A deleted row collapses so the list does not jump. 21 The tab highlight slides to the chosen tab. 22 A first view fades in top to bottom in a quick stagger, once. 23 A like or tick shows at once and is saved after; undo it with a message if saving fails. 24 A wrong entry shakes once and says why. 25 After the first tooltip, the next ones show at once.

## Shared parts (ui/)
Use these before writing new ones. They work by pointer, touch and keyboard, and move nothing under prefers-reduced-motion or `data-still`.

- **TopBar**: the top of every page: the product's `name`, before it an optional `mark` (an `<svg>` in currentColor or an `<img>` with `width` and `height`; decoration in the same link, one line of the name high at any text size, so the product sets no size), its `pages` (under one button in a narrow window), `where` one is (such as a Trail, on a line of its own when narrow), one or two actions as children, in `status` how things stand for the whole product (such as a Select of what is shown with a line or two of status; at the far right, on a full row of its own when narrow or when the bar has no room for it, a Select's name unseen), and in `under` one line on where one is (tabs, filters, column heads). It stays at the top with a thin line once the page has moved; in a low or narrow window only the bar itself stays. It sets `--top-bar-height` (rounded down, so that what sticks there leaves no gap under the bar) and `scroll-padding-top` (rounded up), so that no target of a link or of the keyboard hides under it. It stays only as far as its parent reaches, so put it straight into what holds the whole page. One per page or box; `PageHead` still names the page.
- **PageHead**: the top of a page without a Trail: its name in `title` (the h1), and as children what can be done with all of it, at the far side. `note` is a count or one short fact beside the title, small and soft, such as a `Count`, a number with `.figures` or a few words: no slogan, and no explanation (that is Help). It is not part of the h1. With too little room it goes under the title, before the actions move down. An empty note draws nothing; 0 is shown.
- **SideList**: the list of many pages in groups, in a column beside the page: it stays under the top bar, scrolls by itself, keeps the current page in sight and marks it without bold words (in forced colors, which drop its ground, with an underline). The field on top finds by name or use; "/" goes there. In a narrow window it is over the page while `open`; give a button for that. It follows links with `go`.
- **Trail**: where one is, for the top bar (`where`): the page's name as its title, its group, and the pages before and after. Then give no PageHead for the same name.
- **Contents**: a short list of the places on a long page that marks the one on screen (underlined in forced colors) and leads to each; `short` is one button for the top bar of a small window.
- **Snippet**: a short piece of code with a button that copies it.
- **copyText** (copyText.ts): `copyText(text)` for any other "Copy". It also works over plain http, where `navigator.clipboard` is missing. Call it straight from the press, with nothing awaited before it. It rejects with words for the person, which a Button shows.
- **useMatches** (scroller.ts): `useMatches(query)` for what script must know about the window, CSS media queries first; it tells again when that changes.
- **moved** (order.ts): `moved(list, from, to)` for giving back a new order, as a new list; the one given is not changed (`move` is the one that animates).
- **BackToTop**: put it at the end of the page, or of a box that scrolls. After more than one window height (or box height) a button comes at the lower right. It moves aside from what would take a press there (a control, a link stretched over its row) and from fixed layers it is not in, such as a side panel of any width. With no place at the right it takes one at the left edge, as over the names of a wide box full of buttons, or goes when no place is left; what is covered does not count. It stands above a footer or status line that sticks or is fixed at the bottom, with no mark needed. It goes away while a dialog is open over it, leaves room under the last row, goes up smoothly (at once for less movement) and puts the keyboard at the top. It may lie over plain words while the page scrolls.
  Where rows are links as a whole across the full width, give the box around them (or the box that scrolls) the class `to-top-strip`: at every width it keeps a strip free at the right for the button, which otherwise has no place among them. In a box that scrolls sideways that strip is at the far end of what scrolls, not always in sight. A product needs no empty `data-tip` element, button of its own in a panel or rule that hides the page's button.
- **ScrollColumns**: lists side by side, as on a board, each scrolling by itself with its name in sight. With more than fit beside each other they wrap; in a window up to 700 px wide they follow one another and the page scrolls. These are asked for: `className` on the outer section; `narrowest`, the least width of a list in rem (14 unless given), and per column `share` for unequal widths; `sideways` to keep them in one line that scrolls sideways when they do not fit; `fill` to reach from where they begin to the bottom of the window, all equally high (at least 15rem; put it last on the page, or the page scrolls on to what is below); `edges` for a thin line where more rows lie beyond. A column takes `count`, shown after its name and no part of the list's name, and `onDrop` with `accepts(dataTransfer)`: it is outlined while something that may land is over it. Dragging needs another way too, such as a menu or buttons, which is the product's. Where the product has a sticky line of its own under the top bar, set its height on your class as `--columns-under` (such as `3rem`), so that the names stay below it in a narrow window.
  Without being asked, a list longer than twice its height has a line under it with "Back to top" (named "Back to top of …" its column), in sight once one height has gone by. Put no `BackToTop` in a column. In a narrow window the lists leave a strip free at the right, where the page's `BackToTop` lies over no card.
- **Button**: `main`, `second` or `bare`; on a touch screen at least `--control` (44 px) wide, also with one sign, and in a row never narrower than its longest word and padding (the floor is on what is in the button, so a class of the product's with less padding than usual gives a short one its width itself); `pressed` for one that stays on: the ground --tab and a 2 px line in --line inside its lower edge, never bold words, which would widen it. `current` (true, or "page", "step", "location" and the like) says which one of a set is shown now and has the same mark; it goes without `pressed`. For one that unfolds something give `expanded`, also when false, and `controls` with the id of what it unfolds. `ref` is the button itself, to give the focus back. `picture` is shown above the words, such as a signature or a small page; the words name the button and the picture is decoration. It also takes `title`, `className` (added to Petal's, to place it), `onKeyDown`, `onFocus` and `onBlur`. In a grid or row that the arrow keys move in, give `tabIndex={0}` to the one Tab reaches and `-1` to the others, and follow the focus with `onFocus`. An underline set by that class (`text-decoration` with its style, color and thickness, and `text-underline-offset`) is drawn under the words, not under a picture that is an image or a drawing. `onPress` may return a promise: until it settles the button cannot be pressed again, and after one second its words give way to the time passed and a moving line, in the same space. A failure is shown as a message. With `submit` in place of `onPress` it sends the form it is in, whose `onSubmit` does the work; say `busy` while that runs, and it looks the same and neither a press nor Enter sends again (Enter goes to a form's first submit button, so put it before any other). Use Form for fields with one send button below them, Button with `submit` for any other layout.
- **Choices**: a few answers to press, each a bold label with a line on its effect; mark at most one as `recommended` (the word is in --accent-text), and the `chosen` one. Where the set itself is about 38rem wide or more, the names are in a first column, a third of the width, and the effects beside them; narrower, each effect stands under its name. Two columns in a wide box are the usual layout; `stacked` keeps one column at every width, with the effect and then "Recommended" and "Chosen" under the name, as in a narrow box. The set takes the width of its box and is never wider; in a box sized by its content it asks for 20rem. While `busy`, or while `onChoose` runs, none can be pressed.
- **EditableText**: words changed where they stand. Leaving saves, Escape restores, Enter saves one line, Ctrl or Cmd with Enter saves several (`long`). `onSave` gets the text and the version the person began with; answer false when it was not saved, and the words stay.
- **Form**: fields and the button that sends them. Enter sends, never twice at once; refuse by throwing or returning the reason, which is shown in the form. It is `noValidate`: check in `onSend`.
- **Help**: a round "?" that opens an explanation, named "About …". For what some people need and most do not.
- **Labeled**: a small name over any control. Over several, such as a row of buttons, give `set`. `labelUnseen` leaves the name to screen readers, without a gap: only where the same words are visible beside the control.
- **Radios**: one of a few values, all in sight; `draw` shows each in its own way. `disabled` switches off the whole group, or, as a list of values, just those choices; a chosen one that is listed stays chosen. Say why beside the group. For many values use Select. `labelUnseen` leaves the name to screen readers, without a gap: only where the same words are visible beside the choices. `compact` is for two or three choices of one or two words in a narrow column: they stand in one row that never wraps, without circles, the chosen one shown by its ground and edge, and words that do not fit wrap inside their own choice. For everything else use the usual form, with circles, whose choices wrap onto more lines.
- **Select**: one of a set of values, from `words` or from `items` with id and name; `empty` names the choice of none (value ""); a long chosen value wraps and the box grows, so do not write it out again beside the box; `quiet` has no border until pointed at or focused; `disabled` when it cannot be changed now. `labelUnseen` leaves the name to screen readers, without a gap: only where the same words are visible beside the box.
- **Link**: an ordinary address that the product's router, handed in as `go`, follows without loading the page; new tabs, downloads and other sites are left to the browser.
- **Working**: something that runs: what it is, for how long, "of about" the usual time, a line that fills or moves, and a `detail`. With only a usual time, the line stops just short of the end.
- **Slider**: a place in a range, such as the moves of a game or a share in steps of 5; the browser's own range input, so keys, touch and screen readers work as it does them. `label`, and `labelUnseen` as in Radios; `value`, `onChange(value)` while it is moved, `onChangeEnd(value)` once when a change is over, for one undo step or one save per change (a drag or press when let go; a run of key presses a second after the last, or at once when the slider is left or pressed, or another key goes down), `max`, `min` (0), `step` (1). The name stands at the left and the value in words at the right, over the slider's full width. `words(value)` writes them, such as "Move 12 of 40", and they are what a screen reader hears; without it, the number. They keep the room of the longest, so the slider stays put while they change (of more than 500 values only some are looked at, so `words` must be cheap). `disabled` fades the slider alone. With `max` equal to `min` it only stands there.
- **Meter**: a share that is a result, such as of games won or of one deck among all; for something that runs, use Working. `label` says what it is of, for screen readers: show it where it is needed, such as a column head, or give `named` to show it above. `value` is from 0 to 1 (outside that it is drawn as 0 or 1; not a number draws an empty line and "unknown"). The number always stands beside the line, a whole percentage unless `words(share)` writes it otherwise: "under 1 %" for less than half a percent, and never "100 %" for less than all. Its space has one width, so lines under each other begin and end together; longer words wrap in it. The line has one color, no good and bad. It fits a table cell or a list row and takes at least 6rem.
- **Skeleton**: ruled rows of the number and height to come; after one second the first says "Fetching it, 3 s", in the same space.
- **When**: the skeleton, the error with "Try again", or the data; data already there stays under the error.
- **Tips**: `<Tips />` once per page gives anything with `data-tip` a tooltip that follows the pointer and comes with a tap or keyboard focus. For charts. Give such a thing `tabIndex={0}` and a name. A chart to be swiped across by finger needs `touch-action: pan-y`. For a few words about a control use Tooltip.
- **Fold**: a row of a `ul.ruled` that folds away while its removal is saved and comes back, with a message, when that is refused. `onRemove` only saves; take it out of the data in `onGone`, called once it is saved and has closed (`onRemove={save} onGone={takeOut}`), and keep the `ul` in place when it is empty. In a List, take the item out of `items` and put it back instead.
- **Menu**: a few things to do, under one button; it grows from that button. An item with its own `items` opens a submenu (keep to one level where possible). The button shows `name`, a few words or an `aria-hidden` picture; `className` is added to it and `button` passes on `ref` and handlers. An item marked `forever` has to be held; a `disabled` one, also a submenu, is faded and passed over. In forced colors the item that has the keyboard, and the one whose submenu is open, are underlined. Without a button, at any element (a card): `<Menu at={element} onClose={() => setElement(null)} label items />`, open while `at` is an element. What opens it is the product's: `onContextMenu` (with `preventDefault`) covers right click, the menu key and Android's long press, but iOS sends none for a long press, so give a tap or a long press of your own too. Put the Menu beside that element, not inside it, or presses on the items reach its handlers. It takes the focus, and closes on a choice, Escape, a press elsewhere or when the element leaves the page; then call `onClose`.
- **place** (place.ts): use it for anything else that pops up from a control, so that it grows from that control.
- **Tooltip**: a few extra words about a control, never anything needed to finish the task. Touch: long press.
- **Dialog**: a question or a short form over the dimmed, blurred page. Never for confirming a delete. `first` is a ref to the control that gets the focus on each opening (`Field` takes `ref`); without it the browser picks the first control, and `autoFocus` inside has no effect. While `held`, neither Escape nor the back gesture closes it and `onClose` is not called; `open` still closes it. Hold only while something is really being saved, never to force an answer, and let go when saving fails too (try/finally). Its buttons are yours: meanwhile disable "Cancel" or leave it out, and show with a busy button what is going on. A product needs no Escape handling of its own for this.
- **IconSwap**: one control that changes between two states, such as play and pause. It names the control, so give the control no label of its own.
- **Confirm** (and **Hold** beneath it): for what cannot be taken back, a delete or another weighty yes. Held for one second by mouse, finger, Enter or Space; no popup. Give `verb` whenever it is not a delete: what follows "to", in lower case, such as "start", "publish" or "keep it" (without it the button says "Hold to delete"). What can be undone gets a plain button; a question that needs reading still gets a Dialog.
- **Warning**: `<Warning>Saved, but 2 rows had no date.</Warning>`: it worked, and there is one detail to know. An amber dot and amber words; the words say what it is, never the color alone. When it failed and something must be done, use `needs`; for what is stuck, `stuck`. Give `live` to one that appears after an action, so that a screen reader says it (role="status"). For amber words without the dot, the class `warn`.
- **Toast**: `toast(text)` for news, `toast(text, "problem")` for what went wrong. Messages pile up and spread out on pointing, focus or tap. A problem stays until closed. After a Close by mouse the pile gets no lower until the pointer leaves it, so the next one can be closed too. Say what is wrong with a dialog's form inside the dialog.
- **Check**: a tick box, for a choice that is sent with a form or picks things from a list; for a setting that takes effect at once, use Switch. The mark draws itself when the person ticks it. `disabled` when it cannot be changed now.
- **Switch**: a setting that is on or off and takes effect at once; the browser's own checkbox, read out as a switch. `label`, and `labelUnseen` as in Radios; `checked` alone decides what is shown, `onChange(on)`. The switch stands before its words and the whole row takes the press. The knob is at the left while off and at the right while on. `disabled` fades the switch alone.
- **useSaved**: a like or tick that shows at once, is saved after, and is undone with a message if saving fails. Give the part that uses it a `key` per record. A button that stays on takes `pressed`.
- **DateField**: wherever a date is saved as it changes; `Field` with `type="date"` only inside a form that is sent as a whole, since its `onChange` gets "" while a date is half typed. `value` is YYYY-MM-DD or "". `onSave` (it may return a promise) gets a whole date on leaving the box or on Enter, at once when picked from the calendar, and "" when the box was emptied and left. Left half typed, or outside `min` and `max`, the old day comes back and a line says so; Escape puts it back too. When saving fails the old day comes back with a message, so have `<Toasts />`. Give it a `key` per record. `disabled` and `error` as in Field.
- **Field**: put what is wrong and how to fix it in `error`. It shakes once and reads the reason, and again on each new try: use `<form noValidate>`, or count `attempt` up. `disabled` when it cannot be changed now; its name is not faded. `maxLength` stops typing at that many characters (a longer `value` is still shown whole; a number or date box ignores it). `labelUnseen` leaves the name to screen readers, without a gap: only where the same words are visible beside the box, never with the placeholder in their place; the error line stays. `placeholder` is an example, written "Such as …", and never replaces the label. `inputMode` chooses the keyboard of a touch screen, `dir` the direction. `ref` is the box, to read and set the cursor; `onKeyDown`, `onBlur` and `onSelect` are passed on. `autoFocus` has no effect inside a Dialog (use its `first`). `font` (`fontFamily`, `fontSize`, `fontWeight`, `fontStyle`, `lineHeight`) is for text that belongs to a person's document, never for the look of the product.
- **WritingBox** (with **useDraft**): a long box for a message or note that may come with files: "Add files", files dropped on it and files pasted into it, each listed with a small picture, its size and "Remove". You hold `value` and `files` and send both yourself, such as inside a Form (Ctrl or Cmd with Enter sends); clear both once sent, and say `disabled` while sending. It takes `label`, `labelUnseen`, `placeholder` and `error` as Field does. It limits neither kind nor size: refuse in `onFiles` or on sending, and say why. Have `<Toasts />`. ``const [words, setWords] = useDraft(`reply:${id}`)`` keeps the words in this browser over a reload; files are not kept.
- **List**: rows of like things. Give `onReorder` only when the person's own order matters, and hand the new order back as `items` at once; rows can be dragged by the grip or moved under "More". `actions` are under "More" and, on touch, behind a swipe; mark deleting for good `forever`, and what cannot be done with this row now `disabled`. To delete, take the item out of `items`; keep `List` in place when it is empty and pass `empty`.
- **Handle** (with **useReorder**): the one control that moves a row or card of the product's own markup; for plain rows use List. Pressed (also by Enter or Space) it opens "Move to the top", "Move up", "Move down" and your `places` (Menu items, such as another column). A mouse drags it at once; a finger or pen only after resting on it for a moment, so a swipe that starts on it still scrolls. `const order = useReorder(rows, id, name, setRows)`: `ref={order.list}` on the `ul` (`className={order.held ? "list sorting" : "list"}`), `{...order.row(id)}` on each `li` in the order of `rows` (put a class of your own on a box inside, as this sets the li's `className`), `<Handle order={order} id={id} />` in it, and `order.said` in a `<p className="unseen" aria-live="assertive">`. Give the new order back at once. Rows that arrive or go during a drag let go of the one held.
- **Table**: for things compared by column; List is for rows of like things that are acted on. `label` says what it is of (`shown` puts it above as a caption), `rows` with `id`, and `columns` of `id`, `name`, `cell(row)`, `number` (at the far side, digits of one width) and `main` (the one that names each row; without it the first). When the box it is in, not the window, is narrower than `stack` rem (36 unless given), each row becomes a block: the main cell, then each other column's name beside its value; it is still a table for a screen reader. Nothing scrolls sideways: with columns that do not fit, words and numbers break, so give a table of many columns a larger `stack`. It takes the width of its box, so give it a box that has one (not one sized by its content). With no rows it shows `empty`, with the button that fills it. It does not sort, choose rows or split into pages.
- **Tabs**: parts of one page shown one at a time; the highlight slides to the chosen one. The arrow keys, Home and End choose. `name` keeps the open tab in the address: give it for parts of a page, so that reloading keeps the tab; leave it out in a dialog and for small choices. `initial` is the tab open at first (the address goes over it). `above` draws what follows the choice over the strip, such as a picture above its sizes. With `keep`, a tab that was opened stays in the page, hidden, so that what was typed there is still there.
- **LinkTabs**: the look of Tabs for views of a product that have addresses of their own; Tabs are for parts of one page. `label` names the navigation, `tabs` are `href`, `name` and `current` (at most one; with none, nothing is marked), and `go` is the product's router (see Link; without it, addresses are loaded). They are links, not a tablist: Tab goes from one to the next, Enter follows, and each opens in a new tab. The highlight slides when `current` changes while the strip stays in the page, and a strip wider than its box scrolls, with the current link in sight. It fits TopBar's `under`.
- **Rolling**: a number that changes; the changed digits roll up when it grew, down when it shrank. `format` writes it, such as with a currency.
- **Count**: how many there are of something, with what it counts in `label`; it pulses once when it goes up.
- **Reveal**: the result of a check: `checking` while `result` is missing, then it appears letter by letter (within a quarter second, however long). Keep it in place from before the check, or it has nothing to reveal.
- **Opening**: cards that each grow into their page and shrink back. The open one is in the address, and the browser's back button closes it. Only where each thing has more than a row can hold; otherwise use List.
- **Entrance**: around the content of a first view, after loading. Its parts fade in from top to bottom once, and never again on this device; give each view its own `view` name. One per screen.
- **Avatars**: several people as overlapping circles that fan out on hover, focus or tap and tell their names.
- **Carousel**: a few things to leaf through, one in front and its neighbours smaller behind. It brings its own bordered surface, so put no card inside.
- **Band**: a long list that scrolls within its own height. Its end gives a little and springs back, only where the system has no such effect.
- **light.ts**: `followLight()` (called once at the start) wipes across when the computer changes between day and lamplight, unless day or lamplight was chosen with `setLook` (Look, above); `shine("day" | "lamplight")` wipes to one for this visit only.
- **look.ts**: `applyLook()` (called once at the start) puts the remembered look, its light too, on the page; `setLook`, `useLook` and `lookChoices` are for a settings screen (Look, above).
- **move**, **morph** and **still** (motion.ts): the only way to move something from script. `morph` moves the whole page from how it was to how it is.

## Checked automatically
The product's checks fail when a rule is broken and name the rule. `node petal/design/check.mjs petal src index.html` in Petal itself (in a product `petal-check`, which looks at `src`, `index.html` and `public` unless told otherwise, and leaves Petal out) reads the files. A browser test hands the product's addresses to `designTests` (from `petal/design`), which opens each one

- at 390, 768, 1024, 1280 and 1440 px, by day and by lamplight, in the usual look;
- by day at the largest text size: at 390 px in each of the five fonts, and at 1024 px in averia;
- once by day as a touch phone, 390 by 664, and once as a touch tablet, 1024 by 698 (both `isMobile`, `hasTouch`), in the usual look, where "Phone and touch" is checked: control-height and control-width (44 px), field-text (16 px), bar-height (a third of the height) and sideways-scroll (also a page with no viewport tag). A dialog, a popover and a fixed layer from the top third to the bottom edge are no bars.

A failure "on a touch phone" shows in a browser's device view of a phone, or with Playwright's `test.use({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })`; a narrow window with a mouse does not show it. A failure "on a touch tablet" shows the same way at 1024 by 698: a touch device of that size in the device view, or `test.use({ viewport: { width: 1024, height: 698 }, isMobile: true, hasTouch: true })`; a wide window with a mouse does not show it. A failure in the second group names the look, such as `/parts/list at 390 in clear, largest`: choose that font and size on a settings screen (or set "look" in `localStorage`) and make the window that wide. `?type=` and `?size=` in a listed address go over these.

In a test of your own:

```ts
import { expect, test } from "@playwright/test";
import { designTests } from "petal/design";
import addresses from "./design-pages.json" with { type: "json" };

designTests({ test, expect }, addresses);
```

Add each new screen to `tests/design-pages.json`, with whatever in the address is needed to show it.

Beside the names in tokens.css, only these values may be written for margin, padding, gap, radius, font size and font. The check reads this list.
- space: `0` `auto` `12px` `48px` `64px`
- radius: `0` `3px` `5px` `50%`
- font-size: `1rem` `1.0625rem` `0.9375rem` `inherit`
- font-family: `inherit`

0.9375rem is for code, 50% for a circle. A left border may only be --light-rule, --heavy-rule, --rule or --rule-2.

An exception in a file needs a comment on that line that starts with `design:` and says why, such as `padding-right: 26px; /* design: room for the arrow */`. A link inside a sentence may be lower than 36 px, and on a phone smaller than 44 px.

A picture file that ends in .svg needs no such comment for its literal and named colors: shown as an icon or in an `<img>`, it cannot see the page's color variables. Every other rule holds in it, gradients and shadows too. A drawing written inside a .tsx, .ts, .js or .html file takes its colors from the variables, as everything there does.

The browser checks have one exception, for a person's own document shown in the product, such as the pages of their PDF: its sizes and colors are theirs, not the product's. Mark the box that holds it, and say what it holds: `<div data-design-document="the pages of the person's PDF">`. Do not hide such layers in a test, which hides real faults too.

- Left out, for that box and everything in it: control-height, control-width, field-text, bar-height, clipped-text, contrast and sideways scrolling of a part. So a box that scrolls a wide document sideways carries the mark itself, or is inside the box that does.
- Still judged inside it: accessible-name, dialog-in-dialog and one-main-button. Still judged for the whole page: the page itself does not scroll sideways, and no errors in the console.
- The product's own controls, such as toolbars and panels, stay outside the box.

A frame that is meant to scroll sideways, such as around a data grid or a table too wide to stack, is marked too, with what scrolls in it: `<div data-design-sideways="the synergy grid" style={{ overflowX: "auto" }}>`.

- The mark goes on the box that scrolls, not on one around it. A box inside it that scrolls sideways needs its own.
- Only `sideways-scroll` of that box is left out. Everything in it is judged as anywhere else, and the page itself does not scroll sideways: the frame has to fit the window.
- A mark without words, or on `main`, `body` or a box around the page's `h1`, is a finding and leaves nothing out.
- A mark without a reason is a finding (`document-reason`), and so is one on `<html>`, `<body>`, `<main>` or a box that holds the page's h1, its first (`document-place`). Such a mark leaves nothing out.

## Left behind

`petal-drift [folder ...]` finds what a product keeps of its own instead of using Petal (in Petal itself `node petal/design/drift.mjs`). Without folders it looks through the whole product, leaving out vendor/, node_modules, dist and other built or downloaded folders. It prints one line per finding and exits with 1 when there is any; `--json` gives the same as data. Put it in the product's checks once it passes.

| Found | Put it right |
| --- | --- |
| 1 A component, hook or helper of the product's own under a name Petal exports, also wrapped or handed out under that name | Delete it and import Petal's. Something else that only shares the name gets another one. |
| 2 A copy of Petal's code or style, or of the old design kit's, renamed or lightly changed | Delete it and use what the finding names. What the copy adds stays in a small part of the product's own around Petal's. |
| 3 A plain button, select, textarea, input, dialog, or a role switch, menu, tab, tablist, tooltip or dialog; a header or navigation bar of the product's own that stays at the top, a control or class that goes back to the top, board columns that each scroll | Use the part named. |
| 4 A rule for a class of Petal's, a variable of Petal's set again, a face or package for a font Petal brings, literal colors, own colors by day and night | Delete it; use Petal's class and color variables. For a variation, add a class of the product's own beside Petal's (`.button.wide`). |
| 5 A `<style>`, `<button>` or font-family written by a server or a script | Serve base.css and use its classes, or build the page with the parts. |
| 6 A file in src/ no page reaches, a style for a class written nowhere, a package only the old kit needed | Delete it. |
| 7 A note or test that sends people to a file of the old kit that is gone or doubled | Point to petal. |
| 8 Petal is there and nothing is imported from it | Import base.css and the parts. |
| 9 vendor/petal is left over: a copy came back | Run petal-move, or delete vendor/petal once petal is in package.json. |
| 9 package.json names petal by anything but a `file:` .tgz that is in the product or a GitHub release address of it ("Use it") | Name the release address, or put petal-<version>.tgz beside package.json and run `petal-move petal-<version>.tgz`. |
| 9 More than one petal-<version>.tgz lies in the product root | Keep the one package.json names and delete the others. |

An exception is a comment on the line of the finding that says why: `// petal: <reason>`, `/* petal: <reason> */`, `<!-- petal: <reason> -->` or, in Python, `# petal: <reason>`. Without a reason it is a finding itself. Exceptions are counted and listed. For a whole file, write it alone on its line, on line 1 (on line 2 after a `#!` line): it covers every rule in that file and is listed once, with the number of findings it covers. Behind code, also on line 1, it excuses only that line. A line further down with a comment of its own is listed for itself, and one without a reason is still a finding. package.json takes no comments, so remove the package. Test files and fixtures are looked at for 1, 2 and 7 only, and in Petal's own repository not at all. There, package.json and tools/ may also name the font packages that Petal's own font files are made from.

So that it does not raise wrong alarms, some things are deliberately not found:

- 1: types; a helper with an everyday name (move, morph, still, place, shine, toast) unless it also does that kind of work; a component that shows nothing and wraps nothing.
- 2: code under about 60 words and signs, and long lists of one shape; styles with under five declarations or that only arrange. A copy that was much rewritten passes.
- 3: what Petal has no part for: a reset button; a submit button with `name`, `value` (not of an `<input>`, where it is only the words), `form` or `formAction` and the like; a button that opens a popup (`aria-haspopup`, `popovertarget`), can be dragged, follows the pointer or has `onKeyUp` or `onKeyPress`; read-only, list and multiple inputs; a tick box with a `ref`; a role switch with a `ref`; a range input with a `ref` (Slider gives none) or a `list`; file, radio and color inputs; a select for several. A top bar is known by its selector (header, nav, or a name such as topbar, navbar, site-header) with sticky or fixed and top 0, so the header of a card, dialog or table is not one. A way back to the top is known by its words on a button or link ("Back to top"), its class, or a handler that only scrolls the window up, so scrolling up on a change of page is left alone. Columns are known by a name such as lane or board-column with scrolling up and down.
- 4: placing Petal's parts inside something of the product's own; `--figures`; colors in pictures (.svg) and in tools and settings outside src/ and public/.
- 5: only text in .html, .js, .ts, .rs and .py. A string that is only searched for is left alone.
- 6: nothing about files when no .html page leads into src/; a class put together from parts (`tag-${kind}`) counts as used.
- A file that is the old kit's as a whole is reported once for 3 to 5, not line by line.

The fingerprints of the old kit are in design/kit.mjs. They are numbers, not the old files.
