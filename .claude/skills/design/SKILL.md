---
name: design
description: Use before adding or changing any screen of this product, and when reviewing one.
---
1. Read design/DESIGN.md. Use design/tokens.css and the parts in src/ui/ before writing new ones. A new part goes in src/ui/ and is used everywhere it applies. Add each new screen to tests/design-pages.json.
2. Build the screen with realistic content, including empty, loading and error.
3. Run the product's checks. The design checks must pass; never weaken, skip or edit them to get through.
4. Take screenshots with Playwright at 1440, 1024 and 390 wide, by day and by lamplight, and look at each one.
5. Fix what is misaligned, cramped, clipped, overflowing or unclear in its order of importance. Screenshot again.
6. Last pass: can the person tell in five seconds what the screen is and what to do next? Remove anything that does not help with that, without hiding needed information or removing features.
