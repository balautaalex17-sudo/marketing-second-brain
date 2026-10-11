"use client";

import { useEffect, useRef, useState } from "react";
import {
  AtSign,
  ArrowUpRight,
  ChevronDown,
  Download,
  FileText,
  Link2,
  Paperclip,
  Replace,
  X,
} from "lucide-react";
import { Dropzone, DropzoneTrigger } from "@/components/ui/kibo/dropzone";
import {
  MAX_ATTACHMENT_BYTES,
  prepareAttachments,
  readAttachment,
} from "@/lib/research-studio/attachments";
import { briefObjective, type SourceReference } from "@/lib/research-studio/model";
import { removeSource } from "@/lib/research-studio/brief";
import { researchTargetHref } from "@/lib/research-studio/navigation";
import { ResearchObjectLink } from "../research-object-link";
import { useStudio } from "./context";
import { ResearchStatus } from "./research-status";
import { researchStatusState } from "@/lib/research-studio/status";

const accept = {
  "text/plain": [".txt", ".md"],
  "text/csv": [".csv"],
  "application/json": [".json"],
  "application/pdf": [".pdf"],
  "application/msword": [".doc"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
};
const bytes = (size: number) =>
  size < 1024
    ? `${size} B`
    : size < 1048576
      ? `${Math.ceil(size / 1024)} KB`
      : `${(size / 1048576).toFixed(1)} MB`;
const safeLink = (value: string) => {
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
};

function SourcePreview({
  source,
  investigationId,
  onClose,
  onReplace,
  onRemove,
  onOpen,
}: {
  source: SourceReference;
  investigationId: string;
  onClose: () => void;
  onReplace: () => void;
  onRemove: () => void;
  onOpen: (id: string) => void;
}) {
  const [file, setFile] = useState<{ key: string; url: string; type: string } | null>(null);
  const [fileError, setFileError] = useState("");
  const [retry, setRetry] = useState(0);
  const [fullText, setFullText] = useState(false);
  useEffect(() => {
    if (!source.fileKey) return;
    let cancelled = false,
      url = "";
    void readAttachment(source.fileKey)
      .then((blob) => {
        if (cancelled) return;
        if (!blob) {
          setFileError(
            "The original file is unavailable in this browser. Replace it to restore file access.",
          );
          return;
        }
        url = URL.createObjectURL(blob);
        setFile({ key: source.fileKey!, url, type: blob.type });
        setFileError("");
      })
      .catch((error: Error) => {
        if (!cancelled) setFileError(error.message);
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [source.fileKey, retry]);
  const localFile = file?.key === source.fileKey ? file : null;
  const url = safeLink(source.url);
  const unavailable = /restricted|denied|unavailable|inaccessible/i.test(source.access);
  return (
    <section className="rb-source-preview" aria-label={`Source preview: ${source.title}`}>
      <header>
        <div>
          <FileText size={15} aria-hidden="true" />
          <strong>{source.title}</strong>
        </div>
        <button className="rb-icon" aria-label="Close source preview" onClick={onClose}>
          <X size={15} />
        </button>
      </header>
      <div className="rb-source-facts">
        <span>{source.kind === "Document" ? bytes(source.size) : source.type}</span>
        <ResearchStatus
          state={researchStatusState(source.access)}
          label={source.access || "Access not recorded"}
          variant={unavailable || source.access === "Permission required" ? "emphasized" : "neutral"}
          compact
        />
        {source.kind === "Document" && (
          <span>
            {source.content
              ? "Saved text preview"
              : localFile
                ? "Original file available"
                : source.fileKey && !fileError
                  ? "Checking file…"
                  : "File details only"}
          </span>
        )}
      </div>
      {(source.content || source.excerpt) && (
        <>
          <pre className="rb-source-text">
            {fullText
              ? source.content || source.excerpt
              : (source.excerpt || source.content).slice(0, 600)}
          </pre>
          {source.content.length > 600 && (
            <button
              className="rb-text-button"
              aria-expanded={fullText}
              onClick={() => setFullText(!fullText)}
            >
              {fullText ? "Show summary" : "Read saved text"}
              <ChevronDown size={13} />
            </button>
          )}
        </>
      )}
      {localFile && /^image\/(png|jpeg|webp)$/.test(localFile.type) && (
        // Local user-supplied blobs have no server URL or image-optimization endpoint.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="rb-source-image"
          src={localFile.url}
          alt={`Attached context: ${source.title}`}
        />
      )}
      <p className="rb-source-limitation">
        {source.limitations ||
          "A saved reference is context; it has not been evaluated as research evidence."}
      </p>
      {fileError && (
        <p className="rb-inline-error" role="alert">
          {fileError}
          <button
            onClick={() => {
              setFileError("");
              setRetry(retry + 1);
            }}
          >
            Try again
          </button>
        </p>
      )}
      <div className="rb-preview-actions">
        {localFile && (
          <a href={localFile.url} download={source.title}>
            <Download size={13} />
            Download original
          </a>
        )}
        {localFile?.type === "application/pdf" && (
          <ResearchObjectLink
            type="source"
            label="Open PDF"
            href={localFile.url}
            description={source.title}
            variant="compact"
            target="_blank"
          />
        )}
        {url && (
          <ResearchObjectLink
            type="source"
            label="Open reference"
            href={url}
            description={source.title}
            variant="compact"
            target="_blank"
          />
        )}
        <ResearchObjectLink
          type="source"
          label="Source details"
          href={researchTargetHref({ investigationId, view: "Sources", objectId: source.id })}
          description={`${source.title} · ${source.access || "Access not recorded"}`}
          variant="compact"
          onNavigate={(event) => {
            event.preventDefault();
            onOpen(source.id);
          }}
        />
        {source.kind === "Document" && (
          <button onClick={onReplace}>
            <Replace size={13} />
            Replace file
          </button>
        )}
        <button className="rb-remove-source" onClick={onRemove}>
          <X size={13} />
          Remove source
        </button>
      </div>
    </section>
  );
}

export function BriefContext({
  onReference,
  onOpenSource,
  onOpenResearch,
}: {
  onReference: () => void;
  onOpenSource: (id: string) => void;
  onOpenResearch: (id: string) => void;
}) {
  const { item, store, workspace } = useStudio();
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [replacementId, setReplacementId] = useState<string | null>(null);
  const replacement = useRef<HTMLInputElement>(null);
  const targetId = useRef(item?.id);
  useEffect(() => {
    targetId.current = item?.id;
    return () => {
      targetId.current = undefined;
    };
  }, [item?.id]);
  if (!item) return null;
  const source = item.plan.sources.find((s) => s.id === previewId);
  const sources = expanded ? item.plan.sources : item.plan.sources.slice(0, 3);
  const referencedResearch = item.brief.referenceIds
    .map((id) => workspace.investigations.find((research) => research.id === id))
    .filter((research) => !!research && research.id !== item.id);
  const attach = async (files: File[], replaceId?: string) => {
    const investigationId = item.id;
    try {
      const current = store
        .getSnapshot()
        .workspace.investigations.find((i) => i.id === investigationId)!;
      if (replaceId && current.plan.evidence.some((e) => e.sourceId === replaceId))
        throw Error(
          "This file supports saved evidence. Attach a new source so the original evidence stays traceable.",
        );
      setBusy(
        replaceId
          ? "Saving replacement file…"
          : `Saving ${files.length === 1 ? files[0].name : `${files.length} files`}…`,
      );
      setError("");
      const prepared = await prepareAttachments(files);
      if (
        replaceId &&
        !store
          .getSnapshot()
          .workspace.investigations.find((i) => i.id === investigationId)
          ?.plan.sources.some((s) => s.id === replaceId)
      )
        throw Error(
          "The source was removed while the file was being saved. Attach it as a new source.",
        );
      store.change(
        investigationId,
        replaceId ? "Replace attached document" : "Attach brief context",
        (next) => {
          if (replaceId) {
            const index = next.plan.sources.findIndex((s) => s.id === replaceId);
            next.plan.sources[index] = { ...prepared[0], id: replaceId };
            next.brief.document = next.brief.document.map((block) => ({
              ...block,
              children: block.children.map((child) =>
                child.type === "mention" && child.key === replaceId
                  ? { ...child, value: prepared[0].title }
                  : child,
              ),
            }));
            next.brief.objective = briefObjective(next.brief.document);
          } else {
            next.plan.sources.push(...prepared);
            next.brief.referenceIds = [
              ...new Set([...next.brief.referenceIds, ...prepared.map((s) => s.id)]),
            ];
          }
        },
      );
      if (targetId.current === investigationId) {
        setPreviewId(replaceId || prepared[0].id);
        setExpanded(true);
      }
    } catch (error) {
      if (targetId.current === investigationId)
        setError(
          error instanceof Error ? error.message : "The file could not be attached. Try again.",
        );
    } finally {
      if (targetId.current === investigationId) setBusy("");
    }
  };
  const remove = (id: string) => {
    try {
      store.change(item.id, "Remove brief context source", (next) => removeSource(next, id));
      setPreviewId(null);
      setError("");
    } catch (error) {
      setError((error as Error).message);
    }
  };
  return (
    <Dropzone
      className="rb-context"
      inputLabel="Attach brief files"
      accept={accept}
      maxSize={MAX_ATTACHMENT_BYTES}
      maxFiles={5}
      disabled={!!busy}
      onDrop={(accepted, rejected) => {
        if (rejected.length) {
          setError(
            `${rejected[0].file.name}: ${rejected[0].errors[0].code === "file-too-large" ? "Choose a file smaller than 10 MB." : "Choose a supported document or image (up to five files)."}`,
          );
          return;
        }
        void attach(accepted);
      }}
    >
      <header className="rb-context-heading">
        <div>
          <h4>Attached context</h4>
          {!!item.plan.sources.length && (
            <span>
              {item.plan.sources.length} {item.plan.sources.length === 1 ? "source" : "sources"}
              {item.plan.sources.some((s) =>
                /restricted|denied|unavailable|inaccessible/i.test(s.access),
              ) &&
                ` · ${item.plan.sources.filter((s) => /restricted|denied|unavailable|inaccessible/i.test(s.access)).length} unavailable`}
            </span>
          )}
        </div>
        <div className="rb-context-controls">
          <button className="rb-text-button" onClick={onReference}>
            <AtSign size={14} />
            Reference
          </button>
          <DropzoneTrigger className="rb-attach-button">
            <Paperclip size={14} />
            Attach files
          </DropzoneTrigger>
        </div>
      </header>
      {!sources.length && !referencedResearch.length && (
        <p className="rb-context-empty">
          Drop a document here, or reference saved research. Up to 10 MB per file.
        </p>
      )}
      {(!!sources.length || !!referencedResearch.length) && (
        <div className="rb-context-chips">
          {sources.map((reference) => {
            const unavailable = /restricted|denied|unavailable|inaccessible/i.test(
              reference.access,
            );
            const requested = /permission required|pending|await/i.test(reference.access);
            return (
              <div
                className="rb-source-chip"
                key={reference.id}
                data-tone={unavailable ? "blocked" : requested ? "input" : undefined}
              >
                <button
                  aria-label={`Preview source ${reference.title}`}
                  aria-expanded={previewId === reference.id}
                  onClick={() => setPreviewId(previewId === reference.id ? null : reference.id)}
                >
                  {reference.kind === "URL" ? <Link2 size={14} /> : <FileText size={14} />}
                  <span>{reference.title}</span>
                  {unavailable || requested ? (
                    <ResearchStatus
                      state={unavailable ? "Unavailable" : "Needs input"}
                      label={unavailable ? "Unavailable" : "Access needed"}
                      variant="emphasized"
                      compact
                    />
                  ) : (
                    <small>
                      {reference.size
                        ? bytes(reference.size)
                        : reference.kind === "Document" && !reference.fileKey && !reference.content
                          ? "Details only"
                          : reference.kind}
                    </small>
                  )}
                </button>
                <button
                  className="rb-chip-remove"
                  aria-label={`Remove source ${reference.title}`}
                  onClick={() => remove(reference.id)}
                >
                  <X size={12} />
                </button>
              </div>
            );
          })}
          {referencedResearch.map((research) => (
            <button
              className="rb-research-chip"
              key={research!.id}
              aria-label={`Open referenced research ${research!.brief.title}`}
              onClick={() => onOpenResearch(research!.id)}
            >
              <AtSign size={13} />
              <span>{research!.brief.title}</span>
              <ArrowUpRight size={12} />
            </button>
          ))}
          {item.plan.sources.length > 3 && (
            <button
              className="rb-text-button"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? "Show fewer" : `${item.plan.sources.length - 3} more sources`}
              <ChevronDown size={13} />
            </button>
          )}
        </div>
      )}
      {busy && (
        <p className="rb-attachment-progress" role="status">
          {busy}
        </p>
      )}
      {error && (
        <p className="rb-inline-error" role="alert">
          {error}
          <button aria-label="Dismiss attachment error" onClick={() => setError("")}>
            <X size={13} />
          </button>
        </p>
      )}
      {source && (
        <SourcePreview
          key={`${source.id}:${source.fileKey || ""}`}
          source={source}
          investigationId={item.id}
          onClose={() => setPreviewId(null)}
          onRemove={() => remove(source.id)}
          onOpen={onOpenSource}
          onReplace={() => {
            setReplacementId(source.id);
            replacement.current?.click();
          }}
        />
      )}
      <input
        ref={replacement}
        type="file"
        hidden
        aria-label="Replace attached source file"
        accept={Object.values(accept).flat().join(",")}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file && replacementId) void attach([file], replacementId);
          event.target.value = "";
        }}
      />
    </Dropzone>
  );
}
