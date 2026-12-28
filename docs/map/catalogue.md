## Look at a shared part
- What is there? A list of every part in groups; each has a page showing it working in every state, and one line on when to use it.
- How does the person get to it? "/" lists them all; the list is beside every page (on a phone under "All parts" in the top bar).
- How to try it with Playwright? Open `/`, press the link "Menu", press "What to do with the photo"; the menu with "Rename" must show.
- What easily goes wrong? An unknown address says there is no such part. Dialogs open by address with `/parts/dialog?open=form`.

## Keep the top in sight and get back to it
- What is there? The bar "Petal" stays at the top of every page (with Day, Lamplight and Colors in it on a wide window). After more than one window height a round button "Back to top" comes at the lower right.
- How does the person get to it? Scroll down any long page. "TopBar", "BackToTop" and "ScrollColumns" in the list show each in a box.
- How to try it with Playwright? Open `/` at 1024 by 500, scroll to the end, press "Back to top": `scrollY` is 0, the button is gone and Tab goes to "Petal". See tests/top.spec.ts.
- What easily goes wrong? The button lying over a control or the last row (it moves aside and `BackToTop` keeps room at the end); a target of a link or of Shift+Tab under the bar; on a phone "All parts" must open in sight however far the page has moved, with no "Back to top" over it; the names of the lists on "ScrollColumns" going under the bar when the page itself moves (turn the wheel past the end of "To do").

## See it by day or lamplight, in another color set
- What is there? The buttons "Day" and "Lamplight" and the list "Colors" above every page.
- How does the person get to it? Every page.
- How to try it with Playwright? Press "Lamplight", choose "Sage" in "Colors": `<html>` has `data-light="lamplight"` and `data-colors="sage"`.
- What easily goes wrong? The choice is in the address, so it must survive a reload and following a link to another part.

## Choose how every page looks
- What is there? On "Look": colors, font, text size and "Keep everything still". "Colors" above every page is the same choice of colors.
- How does the person get to it? "Look" in the list of parts, under "Page".
- How to try it with Playwright? Open `/parts/look`, check the radio "Largest": `<html>` has `data-size="largest"`, also after a reload.
- What easily goes wrong? `?colors=`, `?type=` and `?size=` in an address go over what is remembered; choosing on "Look" takes them out. At "Largest" in a phone's width, long words must break and nothing scroll sideways (try /parts/opening and /parts/entrance in each font).

## Find Petal among the browser's tabs
- What is there? A pink petal with a light vein on a rounded deep rose ground, as the tab's icon; 180 px for a home screen.
- How does the person get to it? Every page: `index.html` names both, the files are in `public/`.
- How to try it with Playwright? Open `/`, fetch the address in `link[rel="icon"]`: `image/svg+xml`. See tests/icon.spec.ts.
- What easily goes wrong? The PNG is made from the SVG by hand, so change both. A missing file is answered with the page itself and 200, so look at the type.
