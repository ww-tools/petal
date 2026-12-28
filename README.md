# Petal

The shared parts, colors, fonts and design rules of mandalia and everything made with it. Made with mandalia. `petal/` is what the others receive: the package `petal`, packed by `npm run pack` into petal-<version>.tgz (or, until they have moved, a copy in their vendor/petal; see petal/DESIGN.md, "Use it"). `src/` is a catalogue of its parts, which imports the package. `npm ci`, `npm run build`, then `npm start` runs it at http://localhost:3000.
