import { defineConfig } from "@playwright/test";
const baseURL = process.env.EXECUTION_E2E_BASE_URL ?? "http://localhost:4310";
if (!["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname))
  throw new Error("Execution browser checks require a local disposable browser context.");
export default defineConfig({
  testDir: "../browser",
  testMatch: "workspace-empty.spec.ts",
  workers: 1,
  retries: 0,
  timeout: 90000,
  reporter: "list",
  use: { baseURL, headless: true, trace: "retain-on-failure", screenshot: "only-on-failure" },
});
