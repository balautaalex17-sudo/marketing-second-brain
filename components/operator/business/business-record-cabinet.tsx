"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { businessSections, type SavedBusinessRecord } from "@/lib/operator/business-sections";
import { BusinessCabinet, type CabinetRecord } from "./business-cabinet";
import { EvidenceLink } from "../evidence-inspector";
import { StatusBadge } from "../primitives";

const kinds = [
  { id: "all", label: "All records" },
  { id: "fact", label: "Confirmed facts" },
  { id: "hypothesis", label: "Hypotheses" },
  { id: "unknown", label: "Open questions" },
  { id: "directive", label: "Instructions" },
] as const;
const labels = {
  fact: "Confirmed fact",
  hypothesis: "Hypothesis",
  unknown: "Open question",
  directive: "Instruction",
} as const;

export function BusinessRecordCabinet({
  records,
  business,
  base,
}: {
  records: readonly SavedBusinessRecord[];
  business: { name: string; description: string | null; industry?: string | null };
  base: string;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const detail = useRef<HTMLElement>(null);
  const recordList = useRef<HTMLElement>(null);
  const query = search.trim().toLowerCase();
  const selected = records.find((record) => record.id === params.get("record"));
  const selectedId = selected?.id;
  useEffect(() => {
    if (selectedId && !query) {
      detail.current?.focus({ preventScroll: true });
      detail.current?.scrollIntoView({ block: "start" });
    }
  }, [selectedId, query]);
  const section =
    businessSections.find((item) => item.id === (selected?.section ?? params.get("section"))) ??
    businessSections[0];
  const kind = kinds.find((item) => item.id === params.get("kind"))?.id ?? "all";
  const sectionRecords = records.filter((record) =>
    query
      ? (record.title + " " + record.statement + " " + (record.nextEvidence ?? ""))
          .toLowerCase()
          .includes(query)
      : section.id === "summary" || record.section === section.id,
  );
  const visibleRecords = sectionRecords.filter((record) => kind === "all" || kind === record.kind);
  const cabinetRecords = useMemo<CabinetRecord[]>(
    () =>
      records.map((record) => ({
        id: record.id,
        section: record.section,
        title: record.title,
        summary: record.statement,
        draft: false,
        statusLabel: labels[record.kind],
      })),
    [records],
  );
  const href = (record: SavedBusinessRecord) =>
    base + "/brief?section=" + record.section + "&record=" + encodeURIComponent(record.id);
  const sectionHref = base + "/brief?section=" + section.id;
  const status = (record: SavedBusinessRecord) => (
    <StatusBadge
      tone={record.kind === "fact" ? "success" : record.kind === "unknown" ? "warning" : "info"}
    >
      {labels[record.kind]}
    </StatusBadge>
  );
  return (
    <div className="bw-workspace bw-connected">
      <section className="bw-live-identity" aria-label={business.name + " business identity"}>
        <div>
          <span className="bw-live-industry">{business.industry ?? "Your business"}</span>
          <h2>
            {business.name}
            <span aria-hidden="true">.</span>
          </h2>
          <p>{business.description ?? "Your saved evidence, decisions, and open questions."}</p>
        </div>
        <div className="bw-live-register">
          <strong>{records.length}</strong>
          <span>saved records</span>
          <Link href={base + "/execution"}>Open your session ↗</Link>
        </div>
      </section>
      <div className="bw-layout">
        <div className="bw-index">
          <BusinessCabinet
            basePath={base + "/brief"}
            sourceHref={base + "/memory"}
            storageNotice="Private workspace · Saved to your account"
            selected={query ? null : section.id}
            records={cabinetRecords}
            sectionCounts={Object.fromEntries(
              businessSections.map((item) => [
                item.id,
                records.filter((record) => record.section === item.id).length,
              ]),
            )}
            onNavigate={() => setSearch("")}
            onSection={(id) => {
              setSearch("");
              if (id === section.id) recordList.current?.scrollIntoView({ block: "start" });
              router.push(base + "/brief?section=" + id, { scroll: false });
            }}
            onRecord={(id) => {
              const record = records.find((item) => item.id === id);
              if (record) {
                setSearch("");
                router.push(href(record), { scroll: false });
              }
            }}
          />
        </div>
        <section ref={recordList} className="bw-live-records" aria-label="Saved business records">
          <div className="bw-live-record-heading">
            <div>
              <h2>{query ? "Search results" : section.label}</h2>
              <p>{query ? "Matching your saved information." : section.description}</p>
            </div>
            <label className="bw-live-search">
              <span className="sr-only">Search business records</span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Find a record or detail…"
              />
            </label>
          </div>
          {selected && !query ? (
            <article
              ref={detail}
              className="bw-live-detail"
              tabIndex={-1}
              aria-label={selected.title}
            >
              <Link className="op-text-link" href={sectionHref} scroll={false}>
                ← All records in this section
              </Link>
              <div className="bw-live-detail-title">
                {status(selected)}
                <h3>{selected.title}</h3>
              </div>
              <p className="bw-live-statement">{selected.statement}</p>
              {selected.detail ? (
                <div className="bw-live-context">
                  <h4>
                    {selected.kind === "hypothesis"
                      ? "Why this is a candidate"
                      : "How to use this information"}
                  </h4>
                  <p>{selected.detail}</p>
                </div>
              ) : null}
              {selected.nextEvidence ? (
                <div className="bw-live-context">
                  <h4>Evidence to collect next</h4>
                  <p>{selected.nextEvidence}</p>
                </div>
              ) : null}
              <EvidenceLink id={selected.id}>Inspect source and context</EvidenceLink>
            </article>
          ) : (
            <>
              <nav className="bw-live-filters" aria-label="Record types">
                {kinds.map((item) => (
                  <Link
                    key={item.id}
                    href={sectionHref + (item.id === "all" ? "" : "&kind=" + item.id)}
                    scroll={false}
                    aria-current={kind === item.id ? "page" : undefined}
                  >
                    {item.label}
                    <span>
                      {
                        sectionRecords.filter(
                          (record) => item.id === "all" || record.kind === item.id,
                        ).length
                      }
                    </span>
                  </Link>
                ))}
              </nav>
              {visibleRecords.length ? (
                <ul className="bw-live-list">
                  {visibleRecords.map((record) => (
                    <li key={record.id}>
                      <Link href={href(record)} scroll={false} onClick={() => setSearch("")}>
                        <div>
                          {status(record)}
                          <h3>{record.title}</h3>
                          <p>{record.statement}</p>
                        </div>
                        <span className="bw-live-open">
                          Open record <span aria-hidden="true">↗</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="bw-live-empty">
                  <h3>{query ? "No matching records" : "Nothing recorded here yet"}</h3>
                  <p>
                    {query
                      ? "Try a different word or clear your search."
                      : "This drawer will fill as you add sourced business information."}
                  </p>
                  {kind !== "all" ? (
                    <Link className="op-text-link" href={sectionHref}>
                      Show every record type
                    </Link>
                  ) : null}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
