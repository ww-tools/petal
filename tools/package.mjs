// Makes petal/ into the package others install: the sources compiled, with types and source maps, beside the CSS, fonts
// and design checks. The version is the one of this repository's package.json, and nowhere else.
//   node tools/package.mjs           puts it in node_modules/petal, which the catalogue imports as a product would
//   node tools/package.mjs --pack    writes petal-<version>.tgz (npm run pack)
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { fingerprints } from "../petal/design/drift.mjs";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");
const petal = join(repo, "petal");

/** What goes into the package. Anything else that lies in petal/ stays here: a new kind of file is added by hand. */
const SHARED =
  /^((index|ui\/[\w-]+)\.tsx?|design\/(screens|rules)\.ts|(design\/)?[\w-]+\.mjs|([\w-]+\/)?[\w-]+\.css|fonts\/([\w-]+\.woff2|LICENSE-[\w-]+)|DESIGN\.md|SKILL\.md)$/;

const files = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).replaceAll("\\", "/"))
    .sort();

/** Node, which loads the design checks and unit tests of a product, wants relative imports with their ending. */
function withEndings(folder, file) {
  const path = join(folder, file);
  const all = new Set(files(folder));
  const text = readFileSync(path, "utf8").replace(
    /(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.{1,2}\/[^"']+)\2/g,
    (whole, before, quote, spec) => {
      const base = join(dirname(file), spec).replaceAll("\\", "/");
      const ending = [".js", "/index.js"].find((e) => all.has(base + e));
      return ending ? `${before}${quote}${spec}${ending}${quote}` : whole;
    },
  );
  writeFileSync(path, text);
}

/** Puts the package together in the empty folder `to`, which has to lie inside the repository to find React's types. */
function assemble(to) {
  for (const file of files(petal).filter((f) => SHARED.test(f))) {
    mkdirSync(dirname(join(to, file)), { recursive: true });
    copyFileSync(join(petal, file), join(to, file));
  }
  // Compiled beside copies of the sources, so that the maps name them by the same short path on every computer.
  const sources = files(to).filter((f) => /\.tsx?$/.test(f));
  const tsc = join(repo, "node_modules/typescript/bin/tsc");
  const options = [
    ...["--ignoreConfig", "--target", "ES2024", "--lib", "ES2024,DOM,DOM.Iterable", "--module", "ESNext"],
    ...["--moduleResolution", "bundler", "--jsx", "react-jsx", "--strict", "--skipLibCheck"],
    ...["--declaration", "--sourceMap", "--inlineSources", "--types", "vite/client", "--newLine", "lf"],
    ...["--rootDir", ".", "--outDir", "."],
  ];
  execFileSync(process.execPath, [tsc, ...options, ...sources], { cwd: to, stdio: "inherit" });
  // What the drift finder knows Petal's code by has to be taken from the sources, which do not go along.
  writeFileSync(join(to, "design/parts.json"), `${JSON.stringify(fingerprints(petal))}\n`);
  for (const file of sources) rmSync(join(to, file));
  for (const file of files(to).filter((f) => /\.(js|d\.ts)$/.test(f))) withEndings(to, file);

  const manifest = JSON.parse(readFileSync(join(petal, "package.json"), "utf8"));
  const { version } = JSON.parse(readFileSync(join(repo, "package.json"), "utf8"));
  for (const [name, target] of Object.entries(manifest.exports))
    if (target.endsWith(".ts")) {
      const bare = target.slice(0, -3);
      manifest.exports[name] = { types: `${bare}.d.ts`, default: `${bare}.js` };
    }
  const { name, ...rest } = manifest;
  writeFileSync(join(to, "package.json"), `${JSON.stringify({ name, version, ...rest }, null, 2)}\n`);
  // The same modes whatever the computer's umask, so that the packed file is the same.
  const commands = new Set(Object.values(manifest.bin).map((path) => path.slice(2)));
  for (const file of files(to)) chmodSync(join(to, file), commands.has(file) ? 0o755 : 0o644);
  return version;
}

function stage(name) {
  const work = join(repo, "node_modules/.petal");
  mkdirSync(work, { recursive: true });
  return mkdtempSync(join(work, `${name}-`));
}

/** Makes node_modules/petal anew, as an install of the packed file would have it. */
export function install() {
  const made = stage("made");
  assemble(made);
  const kept = join(repo, "node_modules/.petal/package");
  rmSync(kept, { recursive: true, force: true });
  renameSync(made, kept);
  const link = join(repo, "node_modules/petal");
  rmSync(link, { recursive: true, force: true });
  symlinkSync(".petal/package", link, "dir");
}

/** Writes petal-<version>.tgz into `into` and returns its path. The same sources give the same bytes. */
export function pack(into = repo) {
  const made = stage("pack");
  try {
    const version = assemble(made);
    execFileSync("npm", ["pack", "--ignore-scripts", "--offline", "--loglevel", "warn", "--pack-destination", into], {
      cwd: made,
      stdio: ["ignore", "ignore", "inherit"],
    });
    return join(into, `petal-${version}.tgz`);
  } finally {
    rmSync(made, { recursive: true, force: true });
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[2] === "--pack") console.log(relative(process.cwd(), pack()));
  else install();
}
