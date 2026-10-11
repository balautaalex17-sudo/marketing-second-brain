// Trusted local evaluation only. This does NOT prove container isolation or hosted worker readiness.
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
const root = process.cwd(),
  output = path.join(root, "reports/creative-pilot/video");
await fs.mkdir(output, { recursive: true });
const sources = {};
for (const name of ["landing", "writing-entry"]) {
  const bytes = await fs.readFile(
    path.join(root, `reports/creative-pilot/public-captures/${name}.png`),
  );
  const hash = createHash("sha256").update(bytes).digest("hex"),
    filename = `${hash}.png`;
  await fs.writeFile(path.join(output, filename), bytes);
  sources[name] = filename;
}
const spec = {
  engine: "remotion",
  template: "product-demo.v1",
  width: 1080,
  height: 1920,
  fps: 30,
  background: "#FDFCF8",
  foreground: "#18271D",
  accent: "#5D7052",
  scenes: [
    {
      title: "Where does writing practice begin?",
      caption:
        "The current Nexas Work website presents writing practice among its skills. This is a public page capture, not evidence of a learning result.",
      seconds: 5,
      sourceAssetId: "landing",
    },
    {
      title: "The writing link asks you to log in",
      caption:
        "A fresh visitor reaches this login screen. Completed writing feedback and paid access have not been tested in this review.",
      seconds: 5,
      sourceAssetId: "writing-entry",
    },
    {
      title: "Verify the offer before promoting it",
      caption:
        "The owner confirms there is no paywall yet. Next: define a bounded writing pack, measure delivery cost and test purchase-to-access in a sandbox.",
      seconds: 5,
      sourceAssetId: null,
    },
  ],
};
const designHash = createHash("sha256").update(JSON.stringify({ spec, sources })).digest("hex");
const draftOnly = process.argv[2] !== "render";
if (!draftOnly && process.argv[3] !== designHash)
  throw new Error(
    `Inspect all stills first, then pass the exact reviewed design hash ${designHash}`,
  );
await fs.writeFile(path.join(output, "input.json"), JSON.stringify({ spec, sources, draftOnly }));
const env = Object.fromEntries(
  ["PATH", "SystemRoot", "TEMP", "TMP", "USERPROFILE", "LOCALAPPDATA"]
    .filter((key) => process.env[key])
    .map((key) => [key, process.env[key]]),
);
env.NODE_ENV = "production";
await new Promise((resolve, reject) => {
  const child = spawn(
    process.execPath,
    ["workers/render/run.mjs", output, path.join(root, ".creative-runtime/bundle")],
    { cwd: root, env, windowsHide: true, stdio: "inherit" },
  );
  const timer = setTimeout(() => {
    child.kill();
    reject(new Error("Local render exceeded five minutes"));
  }, 300000);
  child.once("error", (error) => {
    clearTimeout(timer);
    reject(error);
  });
  child.once("exit", (code) => {
    clearTimeout(timer);
    if (code === 0) resolve();
    else reject(new Error(`Local render exited ${code}`));
  });
});
await fs.writeFile(
  path.join(output, "evaluation.json"),
  JSON.stringify(
    {
      designHash,
      kind: draftOnly ? "preview_stills" : "mp4",
      reviewedDesign: !draftOnly,
      provenance:
        "Local trusted-template evaluation using public unpersonalized captures. Container isolation and live provider integration untested. No paid API calls. Compute unmetered. Private review only, no publication approval.",
      completedAt: new Date().toISOString(),
    },
    null,
    2,
  ),
);
console.log(JSON.stringify({ output, designHash, draftOnly }));
