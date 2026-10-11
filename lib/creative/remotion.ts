import "server-only";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, writeFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { CreativeError, videoSpecSchema, type CreativeInput } from "./contracts";
export const renderSettingsSchema = z.strictObject({
  version: z.string().min(1),
  image: z.string().regex(/^sha256:[a-f0-9]{64}$/),
  reservationMicrousd: z.number().int().nonnegative().max(100_000_000),
  licenseReference: z.string().min(1).max(1000),
  validUntil: z.iso.datetime(),
});
export function configuredRenderSettings() {
  try {
    return renderSettingsSchema.parse(JSON.parse(process.env.CREATIVE_RENDER_SETTINGS ?? "null"));
  } catch {
    throw new CreativeError(
      "RENDER_UNAVAILABLE",
      "Configure the vetted render image digest, license eligibility and compute budget before rendering.",
    );
  }
}
export function containerArguments(dir: string, image: string, name: string) {
  renderSettingsSchema.shape.image.parse(image);
  if (!path.isAbsolute(dir) || /[,\r\n]/.test(dir))
    throw new CreativeError("STAGING_INVALID", "Invalid staging directory.");
  return [
    "run",
    "--rm",
    "--name",
    name,
    "--network=none",
    "--read-only",
    "--cap-drop=ALL",
    "--security-opt=no-new-privileges",
    "--memory=2g",
    "--memory-swap=2g",
    "--cpus=2",
    "--pids-limit=256",
    "--tmpfs=/tmp:rw,nosuid,size=512m",
    "--mount",
    `type=bind,source=${dir},target=/job`,
    image,
  ];
}
export async function renderRemotion(
  input: CreativeInput,
  settings: z.infer<typeof renderSettingsSchema>,
  sources: { id: string; hash: string; bytes: Buffer; mime: string }[],
  authorize: () => Promise<void>,
) {
  const spec = videoSpecSchema.parse(input.spec);
  settings = renderSettingsSchema.parse(settings);
  if (Date.parse(settings.validUntil) <= Date.now())
    throw new CreativeError("RENDER_UNAVAILABLE", "Render license/settings review expired.");
  const dir = await mkdtemp(path.join(os.tmpdir(), "second-brain-render-"));
  const name = `sb-creative-${crypto.randomUUID()}`;
  let dispatched = false;
  try {
    const staged: Record<string, string> = {};
    for (const source of sources) {
      if (!/^[a-f0-9]{64}$/.test(source.hash) || !["image/png", "image/jpeg"].includes(source.mime))
        throw new CreativeError(
          "ASSET_INVALID",
          "Video templates accept staged PNG/JPEG product evidence only.",
        );
      const filename = `${source.hash}.${source.mime === "image/png" ? "png" : "jpg"}`;
      await writeFile(path.join(dir, filename), source.bytes, { flag: "wx" });
      staged[source.id] = filename;
    }
    for (const scene of spec.scenes)
      if (scene.sourceAssetId && !staged[scene.sourceAssetId])
        throw new CreativeError("SOURCE_MISMATCH", "A scene references an unstaged source.");
    const draftOnly = !input.videoPreviewVersion;
    await writeFile(
      path.join(dir, "input.json"),
      JSON.stringify({ spec, sources: staged, draftOnly }),
    );
    await authorize();
    await new Promise<void>((resolve, reject) => {
      const child = spawn("docker", containerArguments(dir, settings.image, name), {
        windowsHide: true,
        stdio: "ignore",
        env: { NODE_ENV: "production", PATH: process.env.PATH, SystemRoot: process.env.SystemRoot },
      });
      child.once("spawn", () => {
        dispatched = true;
      });
      const timer = setTimeout(() => {
        child.kill();
        const stop = spawn("docker", ["kill", name], {
          windowsHide: true,
          stdio: "ignore",
          env: {
            NODE_ENV: "production",
            PATH: process.env.PATH,
            SystemRoot: process.env.SystemRoot,
          },
        });
        stop.on("error", () => {});
        reject(new Error("Render deadline exceeded"));
      }, 180000);
      child.once("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.once("exit", (code) => {
        clearTimeout(timer);
        if (code === 0) resolve();
        else reject(new Error("Render worker failed"));
      });
    });
    const meta = JSON.parse(await readFile(path.join(dir, "done.json"), "utf8"));
    if (meta.kind !== (draftOnly ? "preview_stills" : "mp4"))
      throw new Error("Missing completed render receipt");
    const readBounded = async (filename: string, limit: number) => {
      const target = path.join(dir, filename);
      if ((await stat(target)).size > limit) throw new Error("Render output exceeds byte limit");
      return readFile(target);
    };
    return {
      video: draftOnly ? null : await readBounded("output.mp4", 80_000_000),
      previews: await Promise.all(
        spec.scenes.map((_, index) => readBounded(`preview-${index}.png`, 8_000_000)),
      ),
      meta,
    };
  } catch (error) {
    if (error instanceof CreativeError) throw error;
    throw new CreativeError(
      "RENDER_FAILED",
      "The isolated render did not return a verified output. Inspect the job before another attempt.",
      dispatched,
    );
  } finally {
    // mkdtemp returns an absolute directory under this exact task-specific prefix.
    if (path.dirname(dir) === os.tmpdir() && path.basename(dir).startsWith("second-brain-render-"))
      await rm(dir, { recursive: true, force: true });
  }
}
