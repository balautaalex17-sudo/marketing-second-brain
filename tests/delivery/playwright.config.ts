import { defineConfig } from "@playwright/test";
const baseURL = process.env.DELIVERY_E2E_BASE_URL || "http://localhost:4312";
if (!["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname))
  throw new Error("Delivery tests require a disposable local preview.");
export default defineConfig({
  testDir: ".",
  testMatch: "workspace.spec.ts",
  workers: 1,
  retries: 0,
  timeout: 60000,
  reporter: "list",
  use: {
    baseURL,
    headless: true,
    viewport: { width: 1536, height: 1024 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
