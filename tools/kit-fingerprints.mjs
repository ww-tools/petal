// Writes petal/design/kit.mjs: fingerprints of mandalia's design kit as this repository's first commit has it.
// Run it again only when the way of taking fingerprints (petal/design/prints.mjs) changes: node tools/kit-fingerprints.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { uncomment } from "../petal/design/check.mjs";
import { blockPrints, codePrints, fileHash, textPrint } from "../petal/design/prints.mjs";

const FIRST = "9d03a29";
const KIT = ["src/ui", "src/style.css", "src/fonts", "design", "tests/design*", ".claude/skills/design"];
const git = (...args) => execFileSync("git", args, { maxBuffer: 1 << 26 });
const paths = git("ls-tree", "-r", "--name-only", FIRST)
  .toString()
  .split("\n")
  .filter((path) =>
    KIT.some((k) => (k.endsWith("*") ? path.startsWith(k.slice(0, -1)) : `${path}/`.startsWith(`${k}/`))),
  )
  // The list of a product's screens is its own, and stays with Petal.
  .filter((path) => path !== "tests/design-pages.json");

const folder = mkdtempSync(join(tmpdir(), "kit-"));
const kit = { files: [], units: [], texts: [] };
for (const from of paths) {
  const content = git("show", `${FIRST}:${from}`);
  const copy = join(folder, "file");
  writeFileSync(copy, content);
  kit.files.push({ from, hash: fileHash(copy, from) });
  const kind = /\.css$/.test(from) ? "css" : /\.(tsx?|mjs)$/.test(from) ? "js" : null;
  if (kind) {
    const code = uncomment(content.toString(), kind, new Set());
    for (const { name, prints } of kind === "css" ? blockPrints(code) : codePrints(code))
      kit.units.push({ kind: kind === "css" ? "css" : "code", from, name, prints });
  } else if (from.endsWith(".md")) kit.texts.push({ kind: "text", from, ...textPrint(content.toString()) });
}
rmSync(folder, { recursive: true });
const written = new URL("../petal/design/kit.mjs", import.meta.url);
writeFileSync(
  written,
  `// Written by tools/kit-fingerprints.mjs: fingerprints of mandalia's design kit, from before Petal.\nexport default ${JSON.stringify(kit)};\n`,
);
execFileSync("npx", ["biome", "format", "--write", fileURLToPath(written)]);
