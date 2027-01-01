---
name: design
description: Use before adding or changing any screen of a product made with Petal, and when reviewing one.
---
Paths below are inside Petal's folder: `petal/` in Petal itself, `node_modules/petal/` in a product (`vendor/petal/` in one that has not moved).

1. Read DESIGN.md. Use tokens.css, base.css and the parts in ui/ before writing new ones. A product does not edit Petal; a part of its own lives in its own src/ and is used everywhere it applies. Add each new screen to tests/design-pages.json.
2. Build the screen with realistic content, including empty, loading and error. Every screen works on a phone, by touch: DESIGN.md, "Phone and touch".
3. Run `petal-drift` (with a copy `node vendor/petal/design/drift.mjs`; in Petal itself `node petal/design/drift.mjs`) and put right what it lists; DESIGN.md, "Left behind", says how.
4. Run the product's checks. The design checks must pass; never weaken, skip or edit them to get through.
5. Take screenshots with Playwright at 1440, 1024 and 390 wide, by day and by lamplight, and as a touch phone (390 by 664) and a touch tablet (1024 by 698), both with `isMobile` and `hasTouch`, and look at each one. On the phone and the tablet, tap through what the screen does: nothing may need hover or dragging.
6. Fix what is misaligned, cramped, clipped, overflowing or unclear in its order of importance. Screenshot again.
7. Last pass: can the person tell in five seconds what the screen is and what to do next? Remove anything that does not help with that, without hiding needed information or removing features.
