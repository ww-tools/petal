import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";
import { install } from "./tools/package.mjs";

// The catalogue imports "petal" as a product does, so the package is made anew from petal/ before every build.
install();

export default defineConfig({
  plugins: [react()],
  // It is made anew from petal/ under the same version, so the dev server must not keep an earlier one.
  optimizeDeps: { exclude: ["petal"] },
  test: { include: ["src/**/*.test.{ts,tsx}", "unit/**/*.test.ts", "design/**/*.test.mjs"], passWithNoTests: true },
});
