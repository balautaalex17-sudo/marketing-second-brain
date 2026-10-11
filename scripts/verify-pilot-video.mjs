import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { artifactByteRange } from "../lib/creative/byte-range.ts";
const dir = path.resolve("reports/creative-pilot/video"),
  bytes = await fs.readFile(path.join(dir, "output.mp4"));
const server = createServer((request, response) => {
  if (request.url === "/video") {
    const range = artifactByteRange(bytes.length, request.headers.range ?? null);
    response.writeHead(range.status, { ...range.headers, "Content-Type": "video/mp4" });
    response.end(bytes.subarray(range.start, range.endExclusive));
  } else {
    response.setHeader("Content-Type", "text/html");
    response.end('<video src="/video" muted preload="auto" style="height:960px"></video>');
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 600, height: 1000 } });
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  await page.waitForFunction(() => document.querySelector("video").readyState >= 2);
  const metadata = await page.locator("video").evaluate((video) => ({
    width: video.videoWidth,
    height: video.videoHeight,
    duration: video.duration,
    error: video.error?.message ?? null,
  }));
  assert.deepEqual(metadata, { width: 1080, height: 1920, duration: 15, error: null });
  const frames = [];
  for (const time of [0.1, 7.5, 14.9]) {
    const decodedTime = await page.locator("video").evaluate(async (video, time) => {
      const decoded = new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("No decoded frame after seek")), 10000);
        const observe = (_now, metadata) => {
          if (Math.abs(metadata.mediaTime - time) > 0.05) {
            video.requestVideoFrameCallback(observe);
          } else {
            clearTimeout(timeout);
            resolve(metadata.mediaTime);
          }
        };
        video.requestVideoFrameCallback(observe);
      });
      video.currentTime = time;
      return await decoded;
    }, time);
    const filename = `decoded-${time}.png`;
    const png = await page.locator("video").screenshot({ path: path.join(dir, filename) });
    frames.push({
      filename,
      requestedTime: time,
      decodedTime,
      hash: createHash("sha256").update(png).digest("hex"),
    });
  }
  assert.equal(
    new Set(frames.map((frame) => frame.hash)).size,
    3,
    "Seeking must show distinct scene frames",
  );
  await fs.writeFile(
    path.join(dir, "playback-verification.json"),
    JSON.stringify(
      {
        ...metadata,
        bytes: bytes.length,
        frames,
        checkedAt: new Date().toISOString(),
        meaning:
          "Actual MP4 decoded in Chromium; private capture review, no learning or commercial result verified.",
      },
      null,
      2,
    ),
  );
  console.log(JSON.stringify(metadata));
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
