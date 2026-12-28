## Give Petal to a product, or keep it up to date
- What is there? `npm run pack` writes petal-<version>.tgz (the version of package.json): compiled parts with types, CSS, fonts, DESIGN.md, SKILL.md and the commands `petal-check`, `petal-drift`, `petal-move`. No screen.
- How does the person get to it? A terminal in Petal; the product installs the file with npm (petal/DESIGN.md, "Use it").
- How to try it with Playwright? tests/package.spec.ts installs it into an empty product, offline, and opens the page.
- What easily goes wrong? A new kind of file in petal/ is left out until `SHARED` in tools/package.mjs names it; a part that is not exported from petal/ui/index.ts cannot be imported at all; npm's public registry has another package "petal".

## Move a product from vendor/petal
- What is there? `petal-move <version | petal-<version>.tgz>` in the product root; it lists what it could not change.
- How does the person get to it? `npm exec --package=./petal-<version>.tgz -- petal-move petal-<version>.tgz`.
- How to try it with Playwright? tests/package.spec.ts builds and opens a small product before and after.
- What easily goes wrong? Imports of files of ui/ that "petal" does not hand out; a unit test in Node reading the parts' CSS; another library that imports the copy; running it twice must change nothing.
