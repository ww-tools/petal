// The product is used by itself, looking for things that must never happen (tools/explore.ts).
// When a walk fails, repeat its steps and turn them into an ordinary test. A control that must not be
// used this way may carry data-explore="skip", with a comment that gives the reason. Enter is not pressed
// in a form whose send button is skipped; a field that sends by itself on Enter needs the mark too.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test as base, expect } from "@playwright/test";
import { explore } from "../tools/explore";

const root = join(import.meta.dirname, "..");
const { run } = JSON.parse(readFileSync(join(root, "mandalia.json"), "utf8"));

const freePort = () =>
  new Promise<number>((done) => {
    const probe = createServer().listen(0, () => {
      const { port } = probe.address() as { port: number };
      probe.close(() => done(port));
    });
  });

/** A server of this walk's own, on a free port, with a new and empty data folder. */
const test = base.extend<{ product: { url: string; said: () => string; running: () => boolean } }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright wants a pattern here
  product: async ({}, use) => {
    const data = mkdtempSync(join(tmpdir(), "explore-"));
    const port = await freePort();
    // A group of its own, so that whatever the command starts is stopped with it.
    const server = spawn(run.command, {
      cwd: root,
      shell: true,
      detached: true,
      env: { ...process.env, PORT: String(port), DATA_DIR: data },
    });
    let said = "";
    const hear = (chunk: Buffer) => {
      said = (said + chunk).slice(-2000);
    };
    server.stdout.on("data", hear);
    server.stderr.on("data", hear);
    const running = () => server.exitCode === null && server.signalCode === null;
    try {
      await expect
        .poll(
          async () => {
            if (!running()) throw new Error(`The server stopped at once:\n${said}`);
            const answer = await fetch(`http://127.0.0.1:${port}${run.health}`, {
              signal: AbortSignal.timeout(1000),
            }).catch(() => null);
            return answer?.ok ?? false;
          },
          { message: `no answer from ${run.health}`, timeout: 5000, intervals: [50, 100, 200] },
        )
        .toBe(true);
      await use({ url: `http://product.localhost:${port}/`, said: () => said, running });
    } finally {
      try {
        process.kill(-(server.pid as number), "SIGKILL");
      } catch {
        server.kill("SIGKILL");
      }
      rmSync(data, { recursive: true, force: true, maxRetries: 3 });
    }
  },
});

// Three walks, together at most 60 seconds. Fixed seeds: the same product gives the same walks.
for (const seed of [1, 2, 3]) {
  test(`a walk with seed ${seed} finds nothing that must never happen`, async ({ browser, product }) => {
    test.setTimeout(20_000);
    const context = await browser.newContext({ acceptDownloads: false });
    const { steps, failure } = await explore(await context.newPage(), { url: product.url, seed });
    // A page stuck in a loop may not close; the browser is closed after the tests in any case.
    await Promise.race([context.close(), new Promise((done) => setTimeout(done, 2000))]);
    // Also when the walk passes: with 0 steps nothing was tried. Remarks in brackets are no steps.
    console.log(`Walk with seed ${seed}: ${steps.filter((step) => !step.startsWith("(")).length} steps`);
    expect(failure === null, `${failure}\n\nThe server wrote:\n${product.said()}`).toBe(true);
    expect(product.running(), `The server stopped during the walk with seed ${seed}:\n${steps.join("\n")}`).toBe(true);
  });
}
