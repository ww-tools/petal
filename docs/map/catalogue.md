## Move a row with its handle
- What is there? On Handle: "Working" (four chores), "Other places" (the menu also has "Move to Later") and "Long words". Each row's grip opens a menu of places and can be dragged.
- How does the person get to it? "Handle" in the list of parts, under "Lists".
- How to try it with Playwright? Open `/parts/handle`, press "Move Buy stamps", then "Move to the top": it is first. Drag a grip with the mouse. For a finger, `hasTouch` and CDP `Input.dispatchTouchEvent`: hold 600 ms, then move. See tests/handle.spec.ts.
- What easily goes wrong? A swipe on a grip that does not scroll, or a held one that scrolls too; the menu opening after a drag; the focus lost after a move; a drop putting back what arrived during the drag; Escape while dragging; the order is not kept over a reload (the demo saves nothing).

## Look at a shared part
- What is there? "/" shows every part small and working, by group. Each part has a page with its states side by side and, from 1100 px up, a column beside them: what it is for, the list of states, code to copy and the touches it brings (below that width these stand above and below the states).
- How does the person get to it? A name on "/" or in the list beside every page (under 700 px: "All parts" in the top bar).
- How to try it with Playwright? Open `/`, press "Menu" in the navigation "Parts", press "What to do with the photo"; "Rename" must show. No page is loaded on the way.
- What easily goes wrong? An unknown address says there is no such part. Dialogs open by address with `/parts/dialog?open=form`. A part that keeps state in the address (Tabs, Opening) must be drawn anew on another part's page. The start page's tiles are live: they need their own names and boxes.

## Know where one is, and move on
- What is there? In the top bar: "Previous: …" and "Next: …", the part's name (the page's title) and group. The list marks the chosen part. The list "States" marks the one on screen; under 1100 px it is a button "States, now …" in the bar.
- How does the person get to it? Every part's page.
- How to try it with Playwright? Open `/parts/button`, press "Next: Choices", go back: the title is "Button". Press "Disabled" in "States": it is marked and in sight, also after a reload. With `page.emulateMedia({ forcedColors: "active" })` the marked entry of both lists is underlined.
- What easily goes wrong? Back, forward and reload; a new tab (Ctrl or Cmd); the first and last part have one neighbor only; a part with one state has no list of states; forced colors, which drop the grounds that mark the entry.

## Find a part
- What is there? The field "Find a part" on top of the list. It looks at names and at what each is for; "/" goes there.
- How does the person get to it? Every page; on a phone "/" or "All parts".
- How to try it with Playwright? Press "/", type "restored": only "Confirm" is listed; Enter opens it and empties the field.
- What easily goes wrong? Nothing found says so; Escape empties, and on a phone then closes; "/" typed in any other field stays a letter.

## Keep the top in sight and get back to it
- What is there? The bar "Petal" stays at the top of every page with Petal's picture as a mark before the name (with Day, Lamplight and Colors in it from 1100 px up, else under "Light and colors"); "With a mark" on "TopBar" shows a long name beside one, "Actions and status" a list and a status line at the far right (up to 700 px on a row of their own). After more than one window height a round button "Back to top" comes at the lower right.
- How does the person get to it? Scroll down any long page. "TopBar", "BackToTop" and "ScrollColumns" in the list show each in a box.
- How to try it with Playwright? Open `/` at 1024 by 500, scroll to the end, press "Back to top": `scrollY` is 0, the button is gone and Tab goes to "Petal". On "BackToTop": "Rows that are links" (a strip at the right, at every width), "Above a footer", and "Over cards" with "Open the panel" and "Open a narrow panel" (scroll the panel, the complementary "Log", more than its height). The demos have no box full of buttons: the test of it in tests/top.spec.ts puts one into "The days of June". See tests/top.spec.ts.
- What easily goes wrong? No button in a wide box full of controls (the search from the right has few tries, then the left edge); the button taking the press of a link stretched over its row (its box is only as wide as its words), lying on a footer that sticks, or over a panel or layer it is not in; no button at all among cards that a panel covers; two buttons moving each other for ever; the button lying over a control or the last row (it moves aside and `BackToTop` keeps room at the end); a target of a link or of Shift+Tab under the bar; on a phone "All parts" must open in sight however far the page has moved, with no "Back to top" over it; the names of the lists on "ScrollColumns" going under the bar when the page itself moves (turn the wheel past the end of "To do"); a line of scrolled text between a bar that is no whole number of pixels high and what sticks under it; a mark making the bar higher; a demo box's own bar lying over the page's bar once the page is scrolled.

## See it by day or lamplight, in another color set
- What is there? From 1100 px up the buttons "Day" and "Lamplight" and the list "Colors" in the top bar; below that the menu "Light and colors" there.
- How does the person get to it? Every page.
- How to try it with Playwright? Press "Lamplight", choose "Sage" in "Colors": `<html>` has `data-light="lamplight"` and `data-colors="sage"`.
- What easily goes wrong? The choice is in the address, so it must survive a reload and following a link to another part.

## Choose how every page looks
- What is there? On "Look": colors, font, text size and "Keep everything still". "Colors" above every page is the same choice of colors.
- How does the person get to it? "Look" in the list of parts, under "Page".
- How to try it with Playwright? Open `/parts/look`, check the radio "Largest": `<html>` has `data-size="largest"`, also after a reload.
- What easily goes wrong? `?colors=`, `?type=` and `?size=` in an address go over what is remembered; choosing on "Look" takes them out. At "Largest" in a phone's width, long words must break and nothing scroll sideways (try /parts/opening and /parts/entrance in each font). With fonts that are late (route `**/*.woff2` with a delay) a page stays in a stand-in until reloaded, also on moving between parts, and nothing moves; a font picked on "Look" shows all the same, when its files are there (after two seconds the choice is written anyway, and the font follows). Picking two quickly: the last one stays.

## Find Petal among the browser's tabs
- What is there? A pink petal with a light vein on a rounded deep rose ground, as the tab's icon; 180 px for a home screen.
- How does the person get to it? Every page: `index.html` names both, the files are in `public/`.
- How to try it with Playwright? Open `/`, fetch the address in `link[rel="icon"]`: `image/svg+xml`. See tests/icon.spec.ts.
- What easily goes wrong? The PNG is made from the SVG by hand, so change both. A missing file is answered with the page itself and 200, so look at the type.

## Try what cannot be used now
- What is there? A state "Disabled" on Button, Hold, Radios, Field, Select, Check, Switch, Slider, Menu and List: the control is faded, its name is not. On Radios also "One switched off": "Bank transfer" alone has a faded mark and soft words, between two choices that work.
- How does the person get to it? Each of those pages; "Disabled" in "States".
- How to try it with Playwright? Open `/parts/menu`, press "What to do with the album": the focus is on "Rename" ("Print" above it is disabled) and pointing at "Move to" opens nothing. See tests/parts.spec.ts. With `page.emulateMedia({ forcedColors: "active" })` the item with the keyboard is underlined, on `/parts/menu` also in a submenu.
- What easily goes wrong? The arrow keys stuck on a disabled item; a submenu opened by pointing (that is script, which `disabled` does not stop); a hover background on a faded item; a swiped action left enabled.

## Open a menu at a card
- What is there? On Menu, the state "At a card": the card "Water the plants" with a menu of its own ("Start", "Move to" › "Done", "Remove", which is held).
- How does the person get to it? "Menu" in the list, then "At a card" in "States".
- How to try it with Playwright? Open `/parts/menu`, right-click "Water the plants" (or press it, or Shift+F10 on it): "Start" has the keyboard. See tests/menu-at.spec.ts.
- What easily goes wrong? The release of a long press closing it again (`popover="auto"` does); Escape or a press elsewhere not closing it, or the focus lost after; a submenu left open; no second opening at the same card.

## Keep a dialog open while it saves
- What is there? On Dialog, the state "Held while saving": "Add expense" opens "New expense" with "Amount" focused; "Save" takes three seconds, during which Escape does nothing and "Cancel" is disabled.
- How does the person get to it? "Dialog" in the list, then "Held while saving"; by address `/parts/dialog?open=saving`.
- How to try it with Playwright? Open that address, type (it lands in "Amount"), press "Save", press Escape twice: the dialog stays, then closes with "Expense saved". See tests/parts.spec.ts.
- What easily goes wrong? A failed save that never lets go; Escape no longer closing a menu inside a held dialog; the second Escape in Chrome; the focus on a later opening.

## Send a form with a button
- What is there? On Button, the state "Sends a form": a field and "Send message", which works for three seconds with the time passed, then says "Message sent". "Send invitation" (Field, "Error") and "Create group" (Dialog) send their forms the same way.
- How does the person get to it? "Button" in the list, then "Sends a form" in "States".
- How to try it with Playwright? Open `/parts/button`, press "Send message": it is busy, "1 s" shows, then "Message sent". Enter in "Message to the group" does the same. See tests/parts.spec.ts.
- What easily goes wrong? A second send by pressing or Enter while busy (`aria-disabled` does not stop a submit button); the focus or size changing while busy.

## Press a button that stays on
- What is there? "Like" (Button, "Stays pressed"), the days (Labeled), the months (TopBar), "Day" and "Lamplight": a pressed one has the ground --tab and a short line inside its lower edge. Its words and width do not change; neither do a chosen tab's or the current page's in a top bar.
- How does the person get to it? Those parts' pages; "Day" and "Lamplight" from 1100 px up on every page.
- How to try it with Playwright? Open `/parts/button`, press "Like": "Like without a connection" stays where it is. See tests/parts.spec.ts.
- What easily goes wrong? Pressed looking like pointed at (same ground); the line over a busy button's moving line; forced colors, which drop the grounds, so tabs and top-bar pages are underlined there.

## Remove a row that folds away
- What is there? On Fold, rows with "Remove": in "Working" the saving takes 800 ms, in "Saved at once" it answers immediately, in "Error" it is refused and the row comes back. After the last row, "Nothing left to buy." and "Fill the list again".
- How does the person get to it? "Fold" in the list of parts, under "Lists".
- How to try it with Playwright? Open `/parts/fold`, press "Remove Firewood" in "Saved at once": the row closes, then leaves. See tests/fold.spec.ts, which also tries an owner of its own (quick refusal, leaving the page meanwhile).
- What easily goes wrong? A row taken out before it has closed (the rows below jump): `onRemove` only saves, `onGone` takes out. A removed row staying in the data when the Fold goes meanwhile; a second save from a second press; the focus lost; less movement and "Keep everything still", where nothing is waited for.

## Say which button is current or what it unfolds
- What is there? On Button: "The current one" (three small pages and two boxes of a form, one of each current), "Unfolds something" (text under the button, with "Close" that gives the focus back) and "A picture above its name" (a made-up signature).
- How does the person get to it? "Button" in the list, then the name in "States".
- How to try it with Playwright? Open `/parts/button`, press "Page 2": it has `aria-current="page"` and no width changes. Press "Show who paid": "Anna paid for the firewood, Bo for the boat." shows, which was out of sight. Press "Close": it is gone and the focus is on "Show who paid". See tests/passed-on.spec.ts.
- What easily goes wrong? The unfolded text in sight while the button says it is closed; the mark widening the button; a current main button losing contrast; a picture or long words wider than their box; the picture showing under the time of a busy button.

## Type with an example, a limit, number keys or a document's font
- What is there? On Field: "With an example", "With a limit" (three letters), "Name beside the box" (no name drawn above it; screen readers still get one), "Number keyboard" and "Text of a document" (another font, right to left, and a line saying where the cursor is).
- How does the person get to it? "Field" in the list, then the name in "States".
- How to try it with Playwright? Open `/parts/field`, click in "Text in the letter", press End: the line says where the cursor is. Type "abcd" in "Ticket letters": "abc".
- What easily goes wrong? An example too long for one line is cut at large sizes (keep it short there); a wrong entry must still shake with `ref` given; an unseen name leaving a gap, or its error going unseen with it.

## Read a control's name in the words beside it
- What is there? "Name beside the box" on Select, "Name beside the choices" on Radios, "Name beside the slider" on Slider and "Name beside the control" on Labeled (`labelUnseen`): the name is drawn only in the words beside, and screen readers still get it.
- How does the person get to it? "Select", "Radios" or "Labeled" in the list, then the name in "States".
- How to try it with Playwright? Open `/parts/radios`, check "Card" in the group "Paid in": it stands on the line of the words. See tests/passed-on.spec.ts.
- What easily goes wrong? A gap left above the control; the control too wide for the column, so it wraps under the words (the column is narrow at 390 and again at 1440, try both).

## Turn a setting on or off
- What is there? On Switch: "Working" (two made-up settings), "Name beside the switch", "Disabled" (one on, one off) and "Long words". The knob is at the left while off, at the right while on.
- How does the person get to it? "Switch" in the list of parts, under "Buttons and fields".
- How to try it with Playwright? Open `/parts/switch`, press the words "Email me about new expenses": the switch of that name (role `switch`) is checked; Space turns it off again. See tests/switch.spec.ts.
- What easily goes wrong? The knob lying over the box and taking the press; a disabled one fading its words; forced colors, where the browser's own box shows instead; a knob or edge too faint in one color set. A reload puts the demos back.

## Move through a range
- What is there? On Slider: "Working" (moves of a game in words), "Steps" (a share in steps of 5), "Name beside the slider", "Disabled" (one of a game with no moves), "Long words" and "When a change ends" (counts the finished changes and shows the last value).
- How does the person get to it? "Slider" in the list of parts, under "Buttons and fields".
- How to try it with Playwright? Open `/parts/slider`, focus the slider "Move" under "Working", press End: "Move 40 of 40". Drag it with `page.mouse`: the words follow. See tests/slider.spec.ts. The words in sight are the first child of `.slider-words`. Under "When a change ends" drag and let go: "Finished changes: 1". Arrow presses count once, a second after the last.
- What easily goes wrong? Words that wrap to another line moving the slider under the finger (their room is kept); long words at 390; a value outside the range; `max` equal to `min`; a change counted twice or not at all (let go outside the slider, another key, the focus leaving, a finger that scrolls the page, a drag while another finger rests on the screen: try it by real touches). A reload puts the values and the count back.

## Choose among tabs
- What is there? On Tabs: "Working" (the open tab is in the address), "Long words" (the strip scrolls), "A picture above" (a jug over Small, Medium and Large; opens on Medium, not in the address) and "Keeps what was typed" (a field under Bread and under Drinks).
- How does the person get to it? "Tabs" in the list of parts.
- How to try it with Playwright? Open `/parts/tabs`, press the tab "Large": the image "A large jug" shows and the address stays. Type in "Which bread", press "Drinks", then "Bread": the words are there. Home and End on a tab go to the first and last. See tests/tabs.spec.ts.
- What easily goes wrong? A reload keeps the tab only where it has a name, and never what was typed; a hidden panel in sight or reached by Tab; the highlight of a tab that is open at first and lies past the edge of the strip; an arrow, Home or End taken with Ctrl, Alt, Shift or Cmd (Alt or Cmd with an arrow is the browser's back and forward).

## Go between views that have their own addresses
- What is there? On Tabs: "Links to views" (Rooms, People, Money) and "Links with long words" (the strip scrolls; the current link is in sight). They are LinkTabs: links in a navigation that look like tabs.
- How does the person get to it? "Tabs" in the list of parts, then the name in "States".
- How to try it with Playwright? Open `/parts/tabs`, press the link "People": the address ends in `?view=people`, it has `aria-current="page"` and the highlight is under it. The browser's back returns to "Rooms". See tests/tabs.spec.ts.
- What easily goes wrong? Back, forward and reload marking another link than the address says; no link current (no highlight may stay); a new tab (Ctrl or Cmd); the current link past the edge on a phone; a width changing with the current one.

## Read a page's name and the note beside it
- What is there? On PageHead: "Name only", "With actions", "Long words", "With a note" (Cards, 214 cards, "Add card") and "Long title and note".
- How does the person get to it? "PageHead" in the list, under "Page".
- How to try it with Playwright? Open `/parts/page-head` at 1024: "214 cards" stands on the line of the heading "Cards", "Add card" at the far side. See tests/page-head.spec.ts.
- What easily goes wrong? The note becoming part of the heading's name; a long note pushing the actions down instead of going under the title; a long word in either pushing the page sideways; an empty note leaving a box, or 0 left out.

## Copy a piece of code
- What is there? On Snippet, code with "Copy"; on Dialog, "Invite someone" opens a dialog with the same. It says "Copied".
- How does the person get to it? "Snippet" in the list of parts, under "Page"; by address `/parts/dialog?open=copy`.
- How to try it with Playwright? Open `/parts/snippet`, press "Copy the form", paste into a field: the three lines shown. See tests/copy.spec.ts, which also takes `navigator.clipboard` away, as over plain http.
- What easily goes wrong? Copying inside a modal dialog, where the rest of the page is inert; anything awaited before the old way, which then is refused; the focus or a selection lost.

## Compare things by column
- What is there? On Table: "Working" (made-up shared costs), "In a narrow box", "Empty", "Long words" and "With a button in each row". In a narrow box each row is a block: what was bought, then "Who", "When" and "Amount" beside their values.
- How does the person get to it? "Table" in the list of parts, under "Lists".
- How to try it with Playwright? Open `/parts/table` at 1440: under "Working" the four column heads stand side by side, under "In a narrow box" they are out of sight. Press "Add costs": the rows show. See tests/table.spec.ts.
- What easily goes wrong? The box, not the window, decides, so look between 1100 and 1300 too, where the column beside the states takes room. Stacked, a screen reader must still find a table. A long word squeezing a short column; a long column name, number or many columns making the page scroll sideways (change the text of a head or an amount at 640 wide); a table in a box sized by its content, which gets no width.

## Answer a question with one press
- What is there? On Choices, answers with a name and what each does; "Recommended" in color, "Chosen" after a press. "In a wide box" has names and effects in two columns; "Stacked in a wide box" (`stacked`) is as wide and has one; the other states are narrow, the effect under the name.
- How does the person get to it? "Choices" in the list of parts, under "Buttons and fields".
- How to try it with Playwright? Open `/parts/choices` at 1440, press "Just this once" under "In a wide box": "Chosen" moves to it. See tests/choices.spec.ts.
- What easily goes wrong? The box, not the window, decides (about 38rem, so larger text stacks sooner); a set in a box sized by its content; a set in a grid or flex item or a fieldset on a phone, which must not make the page scroll sideways; the mark unreadable on a hovered or chosen answer in one color set; a busy answer changing size; a failed save keeps the old choice. A reload forgets the choice.

## Read a share beside its number
- What is there? On Meter, lines with their number: "Working" (three shares), "None and all" (0 %, under 1 %, 99 %, 100 %), "Changes" ("Play another week"), "Unknown" (an empty line, "unknown") and "Long words".
- How does the person get to it? "Meter" in the list of parts, under "Numbers and movement".
- How to try it with Playwright? Open `/parts/meter`, press "Play another week": the meter "Games won this week" says "31 %" (with a no-break space). See tests/meter.spec.ts and unit/meter.test.ts.
- What easily goes wrong? Lines ending apart because one number is wider than its space; a table column that gives the line no width (a table asks the content how wide to be); not a number drawn as NaN; the filled part gone in forced colors.

## Work with a board
- What is there? On ScrollColumns, "A board" of made-up chores: six lists of unequal width with counts, "To do" long. It fills the window down, with a thin line where more rows lie. A chore is dragged to another list, which is outlined meanwhile, or pressed for a menu of lists. Under a long list, "Back to top" comes after one list height. Up to 700 px the lists follow one another and the page's own button has a free strip at the right.
- How does the person get to it? "ScrollColumns" in the list of parts, under "Page". This page has the whole width; what is said about the part stands below.
- How to try it with Playwright? Open `/parts/scroll-columns` at 1440 by 900, drag "Move To do: chore 1" over "Done" with `page.mouse`, let go: "Done 17". Scroll the region "To do" and press "Back to top of To do". See tests/top.spec.ts.
- What easily goes wrong? The mark staying after Escape or a drop elsewhere, or flickering over cards; the strip scrolling sideways (from about 1100 down) with names going under the bar; a line or a way back on a list that is not long; lists side by side on a phone. Nothing is saved: a reload puts the chores back.

## Hold a button for what cannot be taken back
- What is there? On Confirm, "Delete group" and others say "delete"; "Start game" says "Hold to start" and "Press again to start" (its `verb`).
- How does the person get to it? "Confirm" or "Hold" in the list of parts, under "Buttons and fields".
- How to try it with Playwright? Open `/parts/confirm`, click "Start game": "Hold to start". Hold the mouse on it for a second: "Game started". See tests/hold.spec.ts.
- What easily goes wrong? Letting go, sliding off, scrolling or Escape must not act; a screen reader presses twice; the width changing with the words. The button's name changes with what it shows, so find it by its text content, not by its name.

## Read that something worked but for a detail
- What is there? On Warning, an amber dot and amber words: "Working", "After an action" ("Save the list", then the line appears) and "Long words".
- How does the person get to it? "Warning" in the list of parts, under "Messages".
- How to try it with Playwright? Open `/parts/warning`, press "Save the list": a status says "Saved, but 1 photo was too large to keep." See tests/warning.spec.ts.
- What easily goes wrong? The words too light by day in one of the color sets; the dot gone in forced colors; wrapped words under the dot; a warning that arrives with its live region, which a screen reader may not say. Nothing is kept after a reload.

## Read and close messages
- What is there? On Toast, "Show news", "Show a problem" and "Show a long message". Messages pile up at the bottom right and spread out on pointing, focus or a tap; each has "Close". News leaves by itself, a problem stays. Nothing is kept after a reload.
- How does the person get to it? "Toast" in the list of parts, under "Messages".
- How to try it with Playwright? Open `/parts/toast`, press "Show a problem" four times, point at the pile and press the top "Close" with `page.mouse`, then leave the pointer: the others stay spread out. See tests/toast.spec.ts; over an open Dialog, and after it closes, tests/dialog.spec.ts.
- What easily goes wrong? The pile folding under a resting pointer; empty room left over the page after the pointer left or a dialog took the messages; the focus after the last Close.

## Save a date as it changes
- What is there? On DateField, date boxes with "Saved: …" beside each: "Working", "Empty", "Between two days" (May 2027), "Cannot be saved", "Error", "Disabled" and "Long words". Nothing is kept after a reload.
- How does the person get to it? "DateField" in the list of parts, under "Buttons and fields".
- How to try it with Playwright? Open `/parts/date-field`; in "Working", `fill("")` the box "Leaving", `pressSequentially("03")` and click the heading: "Not a whole date. Kept …", and "Saved:" is unchanged. `fill` of a whole date with no key pressed counts as picked and saves at once. See tests/date.spec.ts.
- What easily goes wrong? Saving while typing (a year passes through 0002 and 0202); the box written over by a new `value` or a failed save while being typed in; half a date left in an empty box; Escape, emptying, leaving by Tab past the calendar button (two presses after the year); a turn to another window.

## Choose the light
- What is there? Day, Lamplight and "As the computer" (the usual one) as radios on Look; Day and Lamplight also in the top bar (under "Light ▾" below 1100 px). Either is remembered, and another open tab takes it.
- How does the person get to it? "Look" under Page, or the top bar of any page.
- How to try it with Playwright? Open `/parts/look`, check the radio "Lamplight"; `html` has `data-light="lamplight"`, also after a reload with `colorScheme: "light"`. "As the computer" follows `page.emulateMedia` again.
- What easily goes wrong? `?light=` in the address (tests, old links) goes over what is remembered until a light is chosen. The line in the head of index.html and the one in petal/DESIGN.md must both read `look.light`, or the page opens in one light and turns.

## See the color sets side by side
- What is there? On Look, "Color sets": the six sets by day and by lamplight, each sample an element with its own `data-colors` and `data-light`.
- How does the person get to it? "Look" under Page.
- How to try it with Playwright? Open `/parts/look`; the lists "By day" and "By lamplight" hold six samples each, and keep their colors after the radio "Plum" or "Lamplight" is checked. See tests/color-parts.spec.ts.
- What easily goes wrong? A sample taking a value from the page's set; a set's block in tokens.css without its second selector, so that a part with no `data-light` stays usual.

## Use it on a phone or tablet, by touch
- What is there? Every page, with rows of the side list, contents, tables and the start page's names 44 px high (36 with a mouse), and fields with text of 16 px or more in every text size.
- How does the person get to it? The same addresses on a phone or a tablet.
- How to try it with Playwright? A context with `viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true`; a tablet is the same at 1024 by 698. A window of either size alone keeps the mouse. Open `/parts/contents`: each link in the navigation is 44 px high. petal/design/screens.ts holds every listed address to it on both.
- What easily goes wrong? Something that only hover shows (Avatars, Toasts, Tooltip and submenus answer a tap or a long press); a fixed height of 36 px in place of `--row`; a new field class with small text; a bar higher than 221 px.

## Give a button an underline of one's own
- What is there? On Button, the last state "Underlined": "Read the house rules", a bare button with a line under its words from a class of the catalogue's own.
- How does the person get to it? "Button" in the list, then "Underlined" in "States".
- How to try it with Playwright? Open `/parts/button`: the line shows under "Read the house rules"; a press says "The house rules are open". See tests/parts.spec.ts.
- What easily goes wrong? No line on a button that a product shows as a block; a line under a picture, or under the unseen words of a busy button.

## Write something with files
- What is there? On WritingBox, a long box with "Add files" and, per file, a small picture (or a sheet of paper), its name, size and "Remove". "Working" sends (made up, 1.5 s) and keeps the typed words over a reload; "With files", "Error", "Disabled", "Long words".
- How does the person get to it? "WritingBox" in the list of parts, under "Buttons and fields".
- How to try it with Playwright? Open `/parts/writing-box`, in "Working" use the `filechooser` of "Add files", or dispatch `drop` and `paste` with a `DataTransfer` made in the page on the box "Reply". See tests/writing-box.spec.ts.
- What easily goes wrong? A file dropped on the box opening in place of the page (also while disabled); words that are dragged or pasted being taken for files (a copy from a document brings a picture along); the same file not addable again after "Remove"; the focus lost on "Remove"; files are gone after a reload, the words are not.

## Choose from a list
- What is there? On Select: a plain, a long, an empty, a quiet, a named-beside and a disabled box. A long chosen value wraps and the box grows.
- How does the person get to it? "Select" in the list of parts, under "Buttons and fields".
- How to try it with Playwright? Open `/parts/select?size=largest` at 390, choose the long value in "Where it was" (`selectOption("long")`): it is shown on several lines, none cut. See tests/select.spec.ts.
- What easily goes wrong? The words shown lie over the select, whose own are see-through: a style on `.select` alone (font, padding) moves the two apart; forced colors painting both; an empty value or one that is none of the options; a disabled box whose words do not fade. `getByText` does not find the chosen words: read `data-words`.

## Press a button with one sign
- What is there? On Button, the last state "One sign": −, +, ↑, ↓ (named "One less", "One more", "Move up", "Move down") and "Add a dot", a small dot over "+". On a touch screen each is at least 44 px wide, as is every `.button`; with a mouse as wide as its sign asks. The state after it, "Beside long text", has a button that keeps its words inside in a row that does not wrap.
- How does the person get to it? "Button" in the list, then "One sign" in "States".
- How to try it with Playwright? Open `/parts/button` with `isMobile` and `hasTouch`, press "One more": "One more" is said. "Add a dot" is busy for 2.5 s. See tests/parts.spec.ts.
- What easily goes wrong? The floor is on what is in the button (base.css), not a `min-width` on it, and counts on the usual side padding: a class with less padding needs its own width, as `.grip` and `.help` have; the sign off the middle, also while busy; a row of small buttons too wide on a phone.

## Choose among short choices in a narrow column
- What is there? On Radios, the last states "Compact in a narrow column" ("Play through", "Edit position" in 240 px) and "Compact, one switched off" ("Bank transfer" has a broken edge). The states before them are the usual form, with circles.
- How does the person get to it? "Radios" in the list, then the state in "States".
- How to try it with Playwright? Open `/parts/radios`, press "Edit position": the ground and edge move to it. Tab reaches the chosen one, arrows choose and pass over one that is off. See tests/radios.spec.ts.
- What easily goes wrong? A style for the usual input (size, opacity when off) showing the unseen one; words breaking at the largest size and in the round font; more than three choices, which no longer fit a narrow column; the choice is not kept over a reload (the demo saves nothing).

## Switch between day and lamplight, and see things move
- What is there? "Day" and "Lamplight" (from 1100 px up in the top bar, else under "Light and colors"): the new light is wiped across from the left, also when switched again before it is through. The parts' other movements are on their own pages (Reveal, Opening, Entrance, Avatars, Carousel, Band, Count).
- How does the person get to it? Every page.
- How to try it with Playwright? At 1440 wide with `reducedMotion: "no-preference"`, press "Lamplight" then "Day": `data-light` on <html> ends as `day`. tests/effects.spec.ts stops each movement partway and measures it.
- What easily goes wrong? Switching back before the page has changed (`shine` in petal/ui/light.ts); a skipped change taking `data-morph` from the next one, which then fades instead of wiping (`morph` in motion.ts); anything still moving with less motion asked for.
