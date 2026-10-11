"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { currentVersion, type ExecutionRecord } from "@/lib/execution/contracts";
import { hasApproval } from "@/lib/execution/workflow";
import {
  creativeInputSchema,
  creativeEngines,
  type CreativeInput,
  type CreativeJob,
} from "@/lib/creative/contracts";

export function CreativeControls({
  record,
  assetId,
}: {
  record: ExecutionRecord;
  assetId: string;
}) {
  const router = useRouter(),
    version = currentVersion(record),
    asset = version.plan.assets.find((a) => a.id === assetId)!;
  const [engine, setEngine] = useState<(typeof creativeEngines)[number]>(
    asset.creative?.input.spec.engine ?? "svg",
  );
  const [copy, setCopy] = useState(asset.copy || asset.hook || asset.name),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [jobs, setJobs] = useState<CreativeJob[]>([]);
  const endpoint = `/api/businesses/${record.businessId}/creative`;
  const demo = record.mode === "demo";
  useEffect(() => {
    if (demo) return;
    const controller = new AbortController();
    const load = () =>
      void fetch(`${endpoint}?recordId=${record.id}`, {
        cache: "no-store",
        signal: controller.signal,
      })
        .then(async (r) => {
          if (!r.ok) return;
          const data = (await r.json()) as { jobs: CreativeJob[] };
          setJobs(data.jobs);
          if (
            data.jobs.some(
              (j) =>
                j.asset_id === assetId &&
                j.content_version === version.number &&
                j.status === "completed",
            )
          )
            router.refresh();
        })
        .catch(() => undefined);
    load();
    const timer = setInterval(load, 4000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [demo, endpoint, record.id, assetId, version.number, router]);
  async function send(body: unknown) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Creative request failed.");
    } finally {
      setBusy(false);
    }
  }
  function defaultInput(): CreativeInput {
    const short = copy.slice(0, 65),
      lines = copy.split(/\s+/).reduce<string[]>((out, word) => {
        if (!out.length || (out[out.length - 1] + " " + word).length > 32)
          out.push(word.slice(0, 32));
        else out[out.length - 1] += ` ${word}`;
        return out;
      }, []);
    return creativeInputSchema.parse({
      brief: {
        customer: asset.audience || "Unconfirmed audience",
        problem: asset.concept || "Explain the proposed value",
        promise: asset.offer || "Unconfirmed offer",
        proof: asset.claim || null,
        hook: asset.hook || asset.name,
        callToAction: asset.cta || "Review the proposed offer",
        destination: /^https?:\/\//.test(version.plan.destination)
          ? version.plan.destination
          : null,
        outcomeMetric: version.plan.primaryMetric,
        intendedUse: "private_draft",
        claimEvidenceIds: [],
        promptVersion: "operator-creative.v1",
        modelVersion: null,
      },
      sources: asset.creative?.input.sources ?? [],
      spec:
        engine === "svg"
          ? {
              engine,
              title: asset.name.slice(0, 200),
              width: 1080,
              height: 1350,
              background: "#FDFCF8",
              elements: lines.slice(0, 10).map((text, i) => ({
                tag: "text",
                id: `line-${i}`,
                x: 80,
                y: 220 + i * 85,
                fontSize: 40,
                fill: "#18271D",
                text,
              })),
            }
          : engine === "openai_image"
            ? { engine, operation: "generate", prompt: copy, size: "1024x1536", quality: "low" }
            : {
                engine,
                template: "product-demo.v1",
                width: 1080,
                height: 1920,
                fps: 30,
                background: "#FDFCF8",
                foreground: "#18271D",
                accent: "#5D7052",
                scenes: [
                  { title: short, caption: copy.slice(0, 180), seconds: 8, sourceAssetId: null },
                  {
                    title: "Explore the proposed value",
                    caption: asset.cta || "Review the proposed offer before publication.",
                    seconds: 7,
                    sourceAssetId: null,
                  },
                ],
              },
    });
  }
  const relevant = jobs.filter((j) => j.asset_id === assetId),
    receipt = asset.creative?.receipt;
  const url = (hash: string, approved = false) =>
    `${endpoint}/artifact?${new URLSearchParams({ recordId: record.id, version: String(version.number), assetId, hash, ...(approved ? { export: "approved" } : {}) })}`;
  return (
    <div style={{ marginTop: 20 }}>
      <h4>Private creative production</h4>
      <p className="op-meta">
        Choose a tool only when this work needs a creative. Output is saved as a new version for
        review.
      </p>
      <label>
        Creative tool{" "}
        <select
          value={engine}
          onChange={(e) => setEngine(e.target.value as typeof engine)}
          disabled={busy || demo}
        >
          <option value="svg">SVG annotation / layout</option>
          <option value="openai_image">OpenAI illustration</option>
          <option value="remotion">Remotion video</option>
        </select>
      </label>
      <label style={{ display: "block", marginTop: 12 }}>
        Creative text / image brief
        <textarea
          value={copy}
          maxLength={2000}
          rows={4}
          onChange={(e) => setCopy(e.target.value)}
          disabled={busy || demo}
          style={{ display: "block", width: "100%" }}
        />
      </label>
      <div className="ex-toolbar">
        <button
          disabled={busy || demo || !copy.trim()}
          onClick={() => {
            try {
              void send({
                action: "save",
                recordId: record.id,
                assetId,
                revision: record.revision,
                input: defaultInput(),
              });
            } catch {
              setError("The draft is too long or has incomplete fields. Edit it before saving.");
            }
          }}
        >
          Save creative specification
        </button>
        <button
          disabled={
            busy ||
            demo ||
            !asset.creative ||
            relevant.some((j) => j.content_version === version.number)
          }
          onClick={() =>
            void send({ action: "queue", recordId: record.id, assetId, version: version.number })
          }
        >
          Produce saved private creative
        </button>
      </div>
      {asset.creative && (
        <details>
          <summary>Attach a permitted product capture</summary>
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget),
                file = data.get("capture");
              if (
                !(file instanceof File) ||
                file.type !== "image/png" ||
                file.size > 8_000_000 ||
                !data.get("permissionConfirmed")
              ) {
                setError("Choose a PNG under 8 MB and confirm permission for this capture.");
                return;
              }
              const pngBase64 = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result).split(",")[1]);
                reader.onerror = reject;
                reader.readAsDataURL(file);
              });
              void send({
                action: "stage",
                recordId: record.id,
                assetId,
                revision: record.revision,
                source: {
                  pngBase64,
                  permission: String(data.get("permission")),
                  validUntil: new Date(`${data.get("validUntil")}T23:59:59Z`).toISOString(),
                },
              });
            }}
          >
            <p>
              Use your own or consented capture. Remove student names, messages and other private
              records before upload.
            </p>
            <label>
              PNG capture{" "}
              <input
                type="file"
                name="capture"
                accept="image/png"
                required
                disabled={busy || demo}
              />
            </label>
            <label>
              Permission evidence{" "}
              <input
                name="permission"
                minLength={10}
                maxLength={1000}
                required
                disabled={busy || demo}
              />
            </label>
            <label>
              Revalidate rights by{" "}
              <input type="date" name="validUntil" required disabled={busy || demo} />
            </label>
            <label>
              <input type="checkbox" name="permissionConfirmed" required disabled={busy || demo} />{" "}
              I confirm this capture is permitted for this creative and contains no unconsented
              learner material.
            </label>
            <button disabled={busy || demo}>Stage source in a new version</button>
          </form>
        </details>
      )}
      {asset.creative && (
        <details>
          <summary>Storyboard, source permissions and factual references</summary>
          <p>
            Use this structured editor for source versions, claim references and precise layouts.
            Only the three built-in tools and validated scene fields are accepted.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              try {
                const input = creativeInputSchema.parse(
                  JSON.parse(String(new FormData(event.currentTarget).get("specification"))),
                );
                void send({
                  action: "save",
                  recordId: record.id,
                  assetId,
                  revision: record.revision,
                  input,
                });
              } catch {
                setError("Invalid creative specification. Check its fields, sources and limits.");
              }
            }}
          >
            <textarea
              name="specification"
              aria-label="Structured creative specification"
              defaultValue={JSON.stringify(asset.creative.input, null, 2)}
              rows={12}
              style={{ width: "100%" }}
              disabled={busy || demo}
            />
            <button disabled={busy || demo}>Save precise specification</button>
          </form>
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      {relevant.slice(0, 5).map((job) => (
        <p key={job.id} role="status">
          {job.status} · {job.note || "Saved task; the browser is not required."}{" "}
          {job.held_microusd > 0 && `$${(job.held_microusd / 1e6).toFixed(4)} reserved`}{" "}
          {["queued", "running"].includes(job.status) && (
            <button
              onClick={() => void send({ action: "cancel", recordId: record.id, jobId: job.id })}
            >
              Cancel
            </button>
          )}
        </p>
      ))}
      {receipt && (
        <>
          <p>{receipt.costEvidence}</p>
          <p>
            Inspect every preview, factual claim, source right and destination in creative review.
          </p>
          {receipt.engine === "remotion" &&
            !receipt.outputs.some((blob) => blob.mime === "video/mp4") && (
              <button
                disabled={busy || demo || !hasApproval(record, "creative")}
                onClick={() =>
                  void send({
                    action: "save",
                    recordId: record.id,
                    assetId,
                    revision: record.revision,
                    input: { ...asset.creative!.input, videoPreviewVersion: version.number },
                  })
                }
              >
                Prepare MP4 from approved preview
              </button>
            )}
          {receipt.outputs.map((blob) => (
            <div key={blob.hash} style={{ margin: "12px 0" }}>
              {blob.mime === "video/mp4" ? (
                <video
                  controls
                  preload="metadata"
                  src={url(blob.hash)}
                  style={{ maxWidth: "100%", maxHeight: 500 }}
                />
              ) : blob.mime === "image/png" ? (
                <Image
                  unoptimized
                  width={1080}
                  height={1350}
                  alt={asset.concept || asset.name}
                  src={url(blob.hash)}
                  style={{ maxWidth: "100%", height: "auto", maxHeight: 500, objectFit: "contain" }}
                />
              ) : null}
              <a href={url(blob.hash)} target="_blank" rel="noreferrer">
                Inspect {blob.mime}
              </a>
              {" · "}
              <a href={url(blob.hash, true)}>Export reviewed version</a>
            </div>
          ))}
        </>
      )}
      {demo && (
        <p>
          Production needs an authenticated business and configured worker. This demonstration does
          not call providers.
        </p>
      )}
    </div>
  );
}
