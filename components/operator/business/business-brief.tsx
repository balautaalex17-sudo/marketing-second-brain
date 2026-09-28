"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import type { BusinessBriefView } from "@/lib/operator/business-service";
import { businessSections } from "@/lib/operator/business-sections";
import { buildBriefRecords, valueText } from "@/lib/operator/brief-explorer";
import { recordCollection } from "@/lib/operator/knowledge-hub";
import { BriefRecordDetail } from "./brief-record-detail";
import { RecordInspector } from "../knowledge/record-inspector";
import { OperatorIcon } from "../operator-icon";
import type { CandidateActionState } from "./candidate-review";
export type BriefAction = (
  state: CandidateActionState,
  data: FormData,
) => Promise<CandidateActionState>;

export function BusinessBrief({
  model,
  base,
  reviewAction,
  confirmFactAction,
}: {
  model: BusinessBriefView;
  base: string;
  reviewAction: BriefAction;
  confirmFactAction: BriefAction;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const topic = params.get("section") ?? "all";
  const search = params.get("q") ?? "";
  const selectedId = params.get("record") ?? params.get("candidate") ?? params.get("evidence");
  const records = useMemo(() => buildBriefRecords(model), [model]);
  const selected = records.find((record) => record.id === selectedId);
  const searchInput = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const canonical = records.filter((record) => record.kind !== "EXTRACTION_CANDIDATE");
  const visible = canonical.filter(
    (record) =>
      (topic === "all" || recordCollection(record, model) === topic) &&
      `${record.title} ${valueText(record.value)}`.toLowerCase().includes(search.toLowerCase()),
  );
  const reviewCount = records.filter(
    (record) => record.needsReview || record.ready || record.conflict,
  ).length;
  function update(values: Record<string, string | null>, replace = false) {
    const next = new URLSearchParams(params.toString());
    Object.entries(values).forEach(([key, value]) =>
      value ? next.set(key, value) : next.delete(key),
    );
    window.history[replace ? "replaceState" : "pushState"](
      null,
      "",
      `${base}/brief${next.size ? `?${next}` : ""}`,
    );
  }
  function close() {
    update({ record: null, candidate: null, evidence: null });
    requestAnimationFrame(() => {
      const button = [
        ...root.current!.querySelectorAll<HTMLButtonElement>("[data-profile-record]"),
      ].find((item) => item.dataset.profileRecord === selectedId);
      (button ?? searchInput.current)?.focus();
    });
  }
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !(event.target as HTMLElement).closest("input,textarea,select") &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className={`bp-shell ${selectedId ? "bp-has-inspector" : ""}`} ref={root}>
      <section className="bp-main" aria-label="Business profile">
        <header className="bp-header">
          <div>
            <h1>{model.business.name}</h1>
            <p>Business profile</p>
          </div>
          <div className="bp-links">
            <Link href={`${base}/memory`}>
              Open Brain <OperatorIcon name="arrow" />
            </Link>
            <Link href={`${base}/execution`}>
              View work <OperatorIcon name="arrow" />
            </Link>
          </div>
        </header>
        <div className="bp-intro">
          {model.business.description && <p>{model.business.description}</p>}
          <div className="bp-business-meta">
            {model.business.industry && <span>{model.business.industry}</span>}
            {model.business.website_url && /^https?:\/\//.test(model.business.website_url) && (
              <a href={model.business.website_url} target="_blank" rel="noreferrer">
                Visit website <OperatorIcon name="arrow" />
              </a>
            )}
          </div>
        </div>
        <div className="bp-tools">
          <div className="kh-search">
            <OperatorIcon name="search" />
            <input
              ref={searchInput}
              type="search"
              aria-label="Search business profile"
              placeholder="Find business information…"
              value={search}
              onChange={(event) => update({ q: event.target.value || null }, true)}
            />
          </div>
          {model.product && reviewCount > 0 && (
            <Link href={`${base}/memory?collection=review`}>
              {reviewCount} need attention in Brain <OperatorIcon name="arrow" />
            </Link>
          )}
        </div>
        <div className="bp-body">
          <nav aria-label="Business topics">
            <button
              aria-current={topic === "all" ? "page" : undefined}
              onClick={() => update({ section: null })}
            >
              Full profile
            </button>
            {businessSections.map((section) => (
              <button
                key={section.id}
                aria-current={topic === section.id ? "page" : undefined}
                onClick={() => update({ section: section.id })}
              >
                {section.id === "summary" ? "Business context" : section.label}
              </button>
            ))}
          </nav>
          <div className="bp-sections">
            {!model.product ? (
              <div className="kh-empty" role="alert">
                <h2>Business information is unavailable</h2>
                <p>{model.unavailableReason}</p>
                <button onClick={() => router.refresh()}>Retry loading</button>
              </div>
            ) : visible.length ? (
              businessSections.map((section) => {
                const items = visible.filter(
                  (record) => recordCollection(record, model) === section.id,
                );
                return items.length ? (
                  <section key={section.id} className="bp-topic">
                    <h2>{section.id === "summary" ? "Business context" : section.label}</h2>
                    {items.map((record) => (
                      <article key={record.id} className="bp-fact">
                        <div>
                          <h3>{record.title}</h3>
                          <span
                            className={`kh-state ${record.kind === "FACT" ? "kh-state-confirmed" : ""}`}
                          >
                            {record.conflict ? "Conflicting evidence" : record.state}
                          </span>
                        </div>
                        <p>
                          {valueText(record.value) ||
                            record.nextEvidence ||
                            "This question has not been answered yet."}
                        </p>
                        <button
                          data-profile-record={record.id}
                          onClick={() =>
                            update({ record: record.id, candidate: null, evidence: null })
                          }
                        >
                          View evidence <OperatorIcon name="arrow" />
                        </button>
                      </article>
                    ))}
                  </section>
                ) : null;
              })
            ) : (
              <div className="kh-empty">
                <h2>{search ? "No matching information" : "No information recorded here yet"}</h2>
                <p>
                  {search
                    ? "Try a different word or clear the search."
                    : "Add sources and review knowledge in Brain to build this part of the profile."}
                </p>
                {search ? (
                  <button onClick={() => update({ q: null })}>Clear search</button>
                ) : (
                  <Link href={`${base}/memory?view=manage`}>Manage business knowledge</Link>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
      {selectedId && (
        <RecordInspector title="Business record details" onClose={close}>
          {selected ? (
            <>
              <BriefRecordDetail
                record={selected}
                model={model}
                base={base}
                reviewAction={reviewAction}
                confirmFactAction={confirmFactAction}
              />
              <div className="bp-brain-link">
                <Link href={`${base}/memory?record=${encodeURIComponent(selected.id)}`}>
                  Open this record in Brain <OperatorIcon name="arrow" />
                </Link>
              </div>
            </>
          ) : (
            <div className="ex-detail-body">
              <h2>Record unavailable</h2>
              <p>This link does not match accessible information in this business.</p>
              <button onClick={() => router.refresh()}>Retry loading</button>
            </div>
          )}
        </RecordInspector>
      )}
    </div>
  );
}
