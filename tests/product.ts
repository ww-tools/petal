// A small product of its own, outside this repository: how the tests of what products get make, build and open one.
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { expect, type Page } from "@playwright/test";
import { build, createLogger } from "vite";

export const repo = resolve(import.meta.dirname, "..");
export const origin = "http://product.invalid";

/** An empty folder for a product, which nothing of the repo's can be found from. */
export function emptyFolder(): string {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), "petal-product-")));
  expect(relative(repo, folder).startsWith("..")).toBe(true);
  return folder;
}

/** Copies a package of the repo, and what it depends on, as real files. */
export function install(product: string, name: string): void {
  const to = join(product, "node_modules", name);
  if (existsSync(to)) return;
  const from = realpathSync(join(repo, "node_modules", name));
  cpSync(from, to, { recursive: true, dereference: true });
  const { dependencies = {} } = JSON.parse(readFileSync(join(from, "package.json"), "utf8"));
  for (const dependency of Object.keys(dependencies)) install(product, dependency);
}

/** Builds the product with nothing of the repo's own settings. Anything doubtful fails it. */
export async function bundle(product: string): Promise<void> {
  const logger = createLogger("silent");
  const warnings: string[] = [];
  logger.warn = logger.warnOnce = (message) => void warnings.push(message);
  await build({
    configFile: false,
    root: product,
    envDir: false,
    publicDir: false,
    logLevel: "silent",
    customLogger: logger,
    css: { postcss: {} },
    // So that every font is a file of its own, to be seen asked for.
    build: { assetsInlineLimit: 0 },
    plugins: [
      {
        name: "nothing-from-outside",
        // A folder above the temporary one could have a node_modules too.
        buildEnd() {
          for (const id of this.getModuleIds()) {
            if (id.startsWith("\0") || id.startsWith("vite/")) continue;
            if (!id.startsWith(`${product}/`)) this.error(`${id} is not part of the product`);
          }
        },
      },
    ],
  });
  expect(warnings).toEqual([]);
}

/** Opens the built product, and notes what it asked for and what went wrong. */
export async function open(page: Page, dist: string): Promise<{ errors: string[]; asked: string[] }> {
  const errors: string[] = [];
  const asked: string[] = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => asked.push(request.url()));
  await page.context().route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    const path = join(dist, url.pathname === "/" ? "index.html" : url.pathname);
    return existsSync(path) ? route.fulfill({ path }) : route.fulfill({ status: 404 });
  });
  await page.goto(`${origin}/`);
  return { errors, asked };
}
