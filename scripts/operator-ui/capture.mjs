import { chromium } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";

const baseURL = process.env.OPERATOR_BASE_URL ?? "http://localhost:3100";
if (!["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname))
  throw new Error("Local capture only");
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await mkdir("reports/operator-ui/screenshots", { recursive: true });
  const mode = process.argv[2] ?? "before";
  let fixture;
  try {
    fixture = JSON.parse(await readFile(".operator-ui/local-fixture.json", "utf8"));
  } catch {
    /* Public baseline remains useful. */
  }
  if (mode === "before") {
    for (const route of ["", "/login"]) {
      await page.goto(baseURL + route);
      await page.screenshot({
        path: `reports/operator-ui/screenshots/before-${route ? "login" : "home"}-1440.png`,
        fullPage: true,
      });
    }
    if (fixture) {
      await page.goto(`${baseURL}/login?next=/app/businesses/${fixture.business_id}`);
      await page.getByLabel("Email").fill(fixture.users.owner.email);
      await page.getByLabel("Password", { exact: true }).fill(fixture.users.owner.password);
      await page.getByRole("button", { name: "Sign in", exact: true }).click();
      await page.waitForURL(`**/app/businesses/${fixture.business_id}`);
      await page.getByRole("heading", { name: "Fieldwork", exact: true }).waitFor();
      for (const [name, suffix] of [
        ["overview", ""],
        ["business", "/memory"],
        ["data", "/measurement"],
      ]) {
        await page.goto(`${baseURL}/app/businesses/${fixture.business_id}${suffix}`);
        await page.getByRole("navigation", { name: "Knowledge navigation" }).waitFor();
        await page.screenshot({
          path: `reports/operator-ui/screenshots/before-${name}-1440.png`,
          fullPage: true,
        });
      }
    }
  } else {
    for (const width of [1440, 768, 390]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`${baseURL}/demo/fieldwork`);
      await page.getByRole("heading", { name: "Overview", exact: true }).waitFor();
      await page.screenshot({
        path: `reports/operator-ui/screenshots/${mode}-overview-${width}.png`,
        fullPage: true,
      });
    }
  }
  console.log(
    JSON.stringify({
      mode,
      localFixtureAvailable: Boolean(fixture),
      screenshots: "reports/operator-ui/screenshots",
    }),
  );
} finally {
  await browser.close();
}
