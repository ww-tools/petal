import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  outputDir: "/tmp/playwright",
  reporter: "line",
  // More browsers than this at once can run a sealed step out of processes.
  workers: 4,
  // The person opens the product at a name ending in .localhost, so the tests do too.
  use: { baseURL: "http://product.localhost:4173" },
  webServer: {
    command: "node server.js",
    env: { PORT: "4173", DATA_DIR: "/tmp/test-data" },
    url: "http://127.0.0.1:4173/api/health",
  },
});
