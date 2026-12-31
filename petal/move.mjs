#!/usr/bin/env node
// Moves a product from its copy in vendor/petal to the package. Run from the product root:
//   petal-move <version | petal-<version>.tgz | file:... | address of a release>
// A version names the packed file beside package.json, never one from a registry. The address of a GitHub release's
// packed file, as petal-drift accepts it, is written as given; it is not opened here.
// Run with a newer file, it updates a product that has moved, and removes the older files from the product root.
// It changes what it can tell for sure and lists the rest. Running it again changes nothing. Only Node, no packages.
// It does not run npm: package-lock.json and node_modules are up to whoever runs it.
import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RELEASE } from "./design/drift.mjs";

const PETAL = join(fileURLToPath(import.meta.url), "..");
const COPY = "vendor/petal";

const SKIPPED =
  /^(worktrees|node_modules|dist|\.git|test-results|playwright-report|coverage|target|__pycache__|\.venv)$/;
const CODE = /\.(tsx?|jsx?|mjs|cjs|mts|cts|svelte|vue|astro)$/;
const TEXT = /\.(tsx?|jsx?|mjs|cjs|mts|cts|svelte|vue|astro|css|html?|json|md|mdx|txt|ya?ml|toml|sh|py|rs)$/;
/** The files in which paths are changed; in notes and other settings they are only listed. */
const PATHS = (file) => CODE.test(file) || /\.(css|html?)$/.test(file) || /^(package|mandalia)\.json$/.test(file);

const SPECIFIER =
  /(\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*|\bmock\s*\(\s*|@import\s+(?:url\(\s*)?)(["'`])([^"'`\n]+)\2/g;
const COMMAND = /\bnode\s+(?:\.\/)?vendor\/petal\/design\/(check|drift)\.mjs/g;
/** A line that runs a command itself. There the short name would be found only with node_modules/.bin on the PATH. */
const RUNS = /\b(?:exec\w*|spawn\w*|fork)\s*\(/;
const PATH = /((?:\.{1,2}\/|\/)*)(?<![\w-])vendor\/petal(?![\w.-])(\/[\w./-]*)?/g;
/** The name `npm run pack` gives the file of a version. */
const PACKED = /^petal-(\d+\.\d+\.\d+(?:-[\w.]+)?)\.tgz$/;
const PIECES = /(["'])vendor\1(\s*,\s*)(["'])petal\3/g;
const LEFT = /vendor\/petal(?![\w-])|["']vendor["']\s*,\s*["']petal["']/;

/** The folder's name alone, as code puts a path together from it. */
const FOLDER = /(["'`])vendor\1/;

/** Every file of the product, as paths from its root. Its copy of Petal goes away, so it is not looked into. */
function walk(root, folder = "") {
  const found = [];
  for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
    const path = folder ? `${folder}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      if (!SKIPPED.test(entry.name) && path !== COPY) found.push(...walk(root, path));
    } else if (entry.isFile() && TEXT.test(entry.name) && entry.name !== "package-lock.json") found.push(path);
  }
  return found;
}

/** What "petal" hands out, types included. */
function exported() {
  const index = ["ui/index.d.ts", "ui/index.ts"].map((path) => join(PETAL, path)).find(existsSync);
  const names = new Set();
  for (const [, list] of readFileSync(index, "utf8").matchAll(/export\s+(?:type\s+)?\{([^}]*)\}/g))
    for (const part of list.split(",")) names.add(part.trim().split(/\s+/).at(-1));
  return names;
}

/** What of the copy a specifier names, such as "ui/Button", or null when it names something else. */
function inCopy(file, spec) {
  if (spec.startsWith(".")) {
    const path = join(dirname(file), spec).replaceAll("\\", "/");
    return path === COPY ? "" : path.startsWith(`${COPY}/`) ? path.slice(COPY.length + 1) : null;
  }
  const found = /(?:^|\/)vendor\/petal(?:$|\/(.*))/.exec(spec);
  return found ? (found[1] ?? "") : null;
}

/** Whether all that is taken from one file of ui/ can be taken from "petal": only names in braces, all of them there. */
function handedOut(before, names) {
  const clause = /\b(?:import|export)\s+(?:type\s+)?\{([^{}]*)\}\s*$/.exec(before)?.[1];
  return (
    clause
      ?.split(",")
      .map((part) => part.trim().replace(/^type\s+/, ""))
      .filter(Boolean)
      .every((part) => names.has(part.split(/\s+/)[0])) === true
  );
}

/** The specifier by the package's name, or null when there is none for it. */
function packaged(rest, before, names) {
  const [, path, query = ""] = /^([^?#]*)([?#].*)?$/.exec(rest);
  if (/^(|index(\.[jt]s)?|ui|ui\/|ui\/index(\.[jt]s)?)$/.test(path)) return `petal${query}`;
  if (/^(base\.css|tokens\.css|fonts\/[\w.-]+)$/.test(path)) return `petal/${path}${query}`;
  if (/^design\/(design\.spec|screens)(\.[jt]s)?$/.test(path)) return "petal/design";
  if (/^design\/rules(\.[jt]s)?$/.test(path)) return "petal/design/rules";
  if (/^ui\/[\w-]+(\.[jt]sx?)?$/.test(path) && handedOut(before, names)) return "petal";
  return null;
}

/** Whether the package has a file or folder for this path. It has no TypeScript but the types. */
function inPackage(rest) {
  const path = rest.replace(/^\/|\/$/g, "");
  if (/(?<!\.d)\.tsx?$/.test(path)) return false;
  return !path || existsSync(join(PETAL, path));
}

/** A line of code with the commands it quotes, not those it runs, as package.json is to have them. */
function quoted(line) {
  if (RUNS.test(line)) return line;
  return line.replace(COMMAND, (whole, check, at) => (/["'`]/.test(line.slice(0, at)) ? `petal-${check}` : whole));
}

/** The text of one file as it is after the move. */
function moved(file, text, names) {
  let next = text;
  if (/^(package|mandalia)\.json$/.test(file)) next = next.replace(COMMAND, "petal-$1");
  if (CODE.test(file)) next = next.split("\n").map(quoted).join("\n");
  if (CODE.test(file) || /\.(css|html?)$/.test(file))
    next = next.replace(SPECIFIER, (whole, start, quote, spec, at, all) => {
      const rest = inCopy(file, spec);
      const name = rest === null ? null : packaged(rest, all.slice(0, at).replace(/\bfrom\s*$/, ""), names);
      return name ? `${start}${quote}${name}${quote}` : whole;
    });
  if (PATHS(file))
    next = next
      .replace(PATH, (whole, up, rest = "") => (inPackage(rest) ? `${up}node_modules/petal${rest}` : whole))
      .replace(PIECES, "$1node_modules$1$2$3petal$3");
  return next;
}

/** package.json with petal at `version`, and no other change. */
function depending(text, version) {
  const manifest = JSON.parse(text);
  const kind = manifest.devDependencies?.petal && !manifest.dependencies?.petal ? "devDependencies" : "dependencies";
  if (manifest[kind]?.petal === version) return text;
  const all = { ...manifest[kind], petal: version };
  manifest[kind] = Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1)));
  return `${JSON.stringify(manifest, null, /^[ \t]+/m.exec(text)?.[0] ?? 2)}\n`;
}

/** mandalia.json without "petal" among its libraries, and otherwise as it was written. */
function unlisted(text) {
  const { libraries } = JSON.parse(text);
  if (!libraries?.includes("petal")) return text;
  const others = libraries.filter((name) => name !== "petal");
  const list = /"libraries"\s*:\s*\[[^\]]*\]/;
  if (others.length) return text.replace(list, `"libraries": ${JSON.stringify(others).replaceAll('","', '", "')}`);
  return text.replace(new RegExp(`\\s*${list.source},`), "").replace(new RegExp(`,\\s*${list.source}`), "");
}

const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

/** What package.json is to say: a release address as given, else `file:` and the packed file as seen from the product. */
function wanted(root, given) {
  if (given.startsWith("file:")) return given;
  if (RELEASE.test(given)) return given;
  if (/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(given)) {
    const name = `petal-${given}.tgz`;
    if (isFile(join(root, name))) return `file:${name}`;
    throw new Error(
      `There is no ${name} here. Put it in ${root}, beside package.json, and run this again. Petal's "npm run pack" makes it.`,
    );
  }
  if (given.endsWith(".tgz") && isFile(resolve(root, given)))
    return `file:${relative(root, realpathSync(resolve(root, given))).replaceAll("\\", "/")}`;
  throw new Error(`"${given}" is no version, no packed file that is here and no address of a GitHub release's .tgz`);
}

/** Which of two versions comes first: negative when `a` does. 1.0.0-rc.1 comes before 1.0.0. */
function compare(a, b) {
  const [first, second] = [a, b].map((version) => version.split(/-(.*)/));
  const order = (x, y) => x.localeCompare(y, "en", { numeric: true });
  return order(first[0], second[0]) || Number(!first[1]) - Number(!second[1]) || order(first[1] ?? "", second[1] ?? "");
}

/** The packed files in the product root: those older than the one now named, and those newer. */
function others(root, spec) {
  const path = resolve(root, spec.slice("file:".length));
  const named = PACKED.exec(basename(path))?.[1];
  const older = [];
  const newer = [];
  // Only beside a file that is there and is the product's own: else the last one it has could go.
  if (named && isFile(path) && !relative(root, path).startsWith(".."))
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      const version = PACKED.exec(entry.name)?.[1];
      if (!version || !entry.isFile() || join(root, entry.name) === path) continue;
      const order = compare(version, named);
      if (order) (order < 0 ? older : newer).push(entry.name);
    }
  return { older: older.sort(), newer: newer.sort() };
}

/** Moves the product at `root` and returns { changed: paths, left: what is still to be done by hand }. */
export function move(root, given) {
  root = realpathSync(root);
  const version = wanted(root, given);
  if (!existsSync(join(root, "package.json"))) throw new Error("There is no package.json here");
  const before = readFileSync(join(root, "package.json"), "utf8");
  const has = ["dependencies", "devDependencies"].some((kind) => JSON.parse(before)[kind]?.petal);
  const copy = statSync(join(root, COPY), { throwIfNoEntry: false })?.isDirectory() ?? false;
  if (!copy && !has) throw new Error(`There is no ${COPY} here and no petal in package.json: nothing to move`);

  const { older, newer } = others(root, version);
  const names = exported();
  const changed = [];
  const left = [];
  const texts = new Map();
  // All is worked out before anything is written, so that a file that cannot be read stops it with nothing changed.
  for (const file of walk(root).sort()) {
    const text = readFileSync(join(root, file), "utf8");
    let next = file.startsWith("vendor/") ? text : moved(file, text, names);
    if (file === "package.json") next = depending(next, version);
    if (file === "mandalia.json") next = unlisted(next);
    texts.set(file, next);
    if (next !== text) changed.push(file);
  }
  for (const file of changed) writeFileSync(join(root, file), texts.get(file));
  let emptied = false;
  if (copy) {
    rmSync(join(root, COPY), { recursive: true, force: true });
    changed.push(`${COPY}/ (removed)`);
    // Git keeps no empty folder, so a fresh checkout would not have it.
    const vendor = join(root, "vendor");
    emptied = lstatSync(vendor).isDirectory() && readdirSync(vendor).length === 0;
    if (emptied) rmdirSync(vendor);
  }
  for (const name of older) {
    rmSync(join(root, name));
    changed.push(`${name} (removed)`);
  }

  for (const [file, text] of texts) {
    text.split("\n").forEach((line, i) => {
      // Another library is never changed here, but one that reaches into the copy no longer finds it.
      const reaches = [...line.matchAll(SPECIFIER)].some((m) => inCopy(file, m[3]) !== null);
      const named = LEFT.test(line) || (emptied && CODE.test(file) && FOLDER.test(line));
      if (file.startsWith("vendor/") ? reaches : named) left.push(`${file}:${i + 1}: ${line.trim()}`);
    });
  }
  const unitTests = /"vitest"\s*:/.test(before);
  const inlined = [...texts].some(([file, text]) => /^vite(st)?\.config\./.test(file) && /inline.*petal/.test(text));
  const takes = [...texts.values()].some((text) => /\bfrom\s*["']petal["']/.test(text));
  if (unitTests && takes && !inlined)
    left.push(
      'vitest settings: a unit test that loads parts of Petal needs test.server.deps.inline: ["petal"], since Node cannot read their CSS',
    );
  if (changed.includes("package.json")) left.push("package-lock.json and node_modules: run npm install");
  for (const name of newer) left.push(`${name}: newer than the file named, so it stays; remove one of the two`);
  // Nothing tells that the address works, so the files stay until the product has installed from it.
  if (version.startsWith("https:"))
    for (const name of readdirSync(root)
      .filter((name) => PACKED.test(name))
      .sort())
      left.push(`${name}: no longer named in package.json; remove it once npm install has worked`);
  if (version.startsWith("file:..") || version.startsWith("file:/"))
    left.push(`${version}: the file is not in the product; copy it beside package.json and give petal-move that one`);
  return { changed, left };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [given, ...more] = process.argv.slice(2);
  if (!given || more.length) {
    console.error("Use: petal-move <petal-<version>.tgz | version | release address>, from the product root");
    process.exit(2);
  }
  try {
    const { changed, left } = move(process.cwd(), given);
    console.log(changed.length ? `Changed:\n${changed.map((f) => `  ${f}`).join("\n")}` : "Nothing to change.");
    if (left.length) console.log(`Left for you:\n${left.map((l) => `  ${l}`).join("\n")}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
