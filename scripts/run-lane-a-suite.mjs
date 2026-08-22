import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const suites = {
  build: [
    "lib/marketing-core/lane-a/build-a0-measurement.mjs",
    "lib/marketing-core/lane-a/build-a1-google.mjs",
    "lib/marketing-core/lane-a/build-a2-meta.mjs",
    "lib/marketing-core/lane-a/build-a3-tiktok.mjs",
    "lib/marketing-core/lane-a/build-a4-linkedin.mjs",
    "lib/marketing-core/lane-a/build-a5-microsoft-bing.mjs",
    "lib/marketing-core/lane-a/build-a6-organic-publishing.mjs",
    "lib/marketing-core/lane-a/build-a7-email-deliverability.mjs",
    "lib/marketing-core/lane-a/build-a8-seo-geo.mjs",
    "lib/marketing-core/lane-a/build-a9-cms-commerce.mjs",
    "lib/marketing-core/lane-a/build-a10-secondary-platforms.mjs",
    "lib/marketing-core/lane-a/build-a11-normalization.mjs",
    "lib/marketing-core/lane-a/build-a12-playbooks.mjs",
    "lib/marketing-core/lane-a/build-a13-evaluation-release.mjs",
  ],
  validate: [
    "scripts/validate-lane-a.mjs",
    "scripts/validate-lane-a-a1-google.mjs",
    "scripts/validate-lane-a-a2-meta.mjs",
    "scripts/validate-lane-a-a3-tiktok.mjs",
    "scripts/validate-lane-a-a4-linkedin.mjs",
    "scripts/validate-lane-a-a5-microsoft-bing.mjs",
    "scripts/validate-lane-a-a6-organic-publishing.mjs",
    "scripts/validate-lane-a-a7-email-deliverability.mjs",
    "scripts/validate-lane-a-a8-seo-geo.mjs",
    "scripts/validate-lane-a-a9-cms-commerce.mjs",
    "scripts/validate-lane-a-a10-secondary-platforms.mjs",
    "scripts/validate-lane-a-a11-normalization.mjs",
    "scripts/validate-lane-a-a12-playbooks.mjs",
    "scripts/validate-lane-a-a13-evaluation-release.mjs",
  ],
};

function runNode(script) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(root, script)], {
      cwd: root,
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`${script} failed with ${signal ? `signal ${signal}` : `exit ${code}`}`));
    });
  });
}

export async function runLaneASuite(mode) {
  const scripts = suites[mode];
  if (!scripts) throw new Error(`Unknown Lane A suite mode: ${mode}`);
  for (const script of scripts) {
    console.log(`[Lane A ${mode}] ${script}`);
    await runNode(script);
  }
  console.log(`Lane A ${mode} suite passed for A0-A13.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runLaneASuite(process.argv[2]).catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}
