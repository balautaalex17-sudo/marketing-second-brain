import { defineConfig } from "@playwright/test";
const baseURL = process.env.STRATEGY_E2E_BASE_URL || "http://localhost:4311";
if (!["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname))
  throw new Error("Strategy checks require a local, disposable browser context.");
export default defineConfig({
  testDir: ".",
  testMatch: "workspace.spec.ts",
  workers: 1,
  retries: 0,
  timeout: 60000,
  reporter: "list",
  use: { baseURL, headless: true, trace: "retain-on-failure", screenshot: "only-on-failure" },
});
