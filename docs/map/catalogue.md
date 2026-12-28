## Look at a shared part
- What is there? A list of every part in groups; each has a page showing it working in every state, and one line on when to use it.
- How does the person get to it? "/" lists them all; the list is beside every page (on a phone under "All parts").
- How to try it with Playwright? Open `/`, press the link "Menu", press "What to do with the photo"; the menu with "Rename" must show.
- What easily goes wrong? An unknown address says there is no such part. Dialogs open by address with `/parts/dialog?open=form`.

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
