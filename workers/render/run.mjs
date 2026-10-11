// Executed only in the secret-free, network-disabled render container (or explicit local fixture).
import fs from "node:fs/promises";
import path from "node:path";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";

const dir = process.argv[2] ?? "/job";
const originalBundle = process.argv[3] ?? "/opt/creative/bundle";
const bundle = path.join(dir, "render-bundle");
await fs.cp(originalBundle, bundle, { recursive: true });
const inputProps = JSON.parse(await fs.readFile(path.join(dir, "input.json"), "utf8"));
if (JSON.stringify(inputProps).length > 50000) throw new Error("Oversized render specification");
for (const name of Object.values(inputProps.sources)) {
  if (!/^[a-f0-9]{64}\.(png|jpg)$/.test(name))
    throw new Error("Only staged raster assets are permitted");
}
// Server/bundler dependency set is baked into the image. No runtime package installation.
await fs.mkdir(path.join(bundle, "public"), { recursive: true });
for (const name of Object.values(inputProps.sources))
  await fs.copyFile(path.join(dir, name), path.join(bundle, "public", name));
const composition = await selectComposition({ serveUrl: bundle, id: "ProductDemo", inputProps });
if (composition.durationInFrames > 900 || composition.width > 1080 || composition.height > 1920)
  throw new Error("Render limits exceeded");
let start = 0;
for (let index = 0; index < inputProps.spec.scenes.length; index++) {
  await renderStill({
    composition,
    serveUrl: bundle,
    inputProps,
    frame: start + 15,
    output: path.join(dir, `preview-${index}.png`),
    imageFormat: "png",
    scale: 0.5,
    timeoutInMilliseconds: 30000,
  });
  start += inputProps.spec.scenes[index].seconds * composition.fps;
}
// Draft-only jobs stop after stills. A full render requires a reviewed draft in the caller.
if (inputProps.draftOnly !== true)
  await renderMedia({
    composition,
    serveUrl: bundle,
    inputProps,
    codec: "h264",
    pixelFormat: "yuv420p",
    outputLocation: path.join(dir, "output.mp4"),
    concurrency: 1,
    timeoutInMilliseconds: 30000,
    chromiumOptions: { disableWebSecurity: false },
  });
await fs.writeFile(
  path.join(dir, "done.json"),
  JSON.stringify({
    durationInFrames: composition.durationInFrames,
    fps: composition.fps,
    width: composition.width,
    height: composition.height,
    kind: inputProps.draftOnly ? "preview_stills" : "mp4",
    licenseCost: "not inferred",
    quality: "needs_human_review",
  }),
);
