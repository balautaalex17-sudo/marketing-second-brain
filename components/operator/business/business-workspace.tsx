"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  businessRecords,
  businessSections,
  type BusinessRecord,
} from "@/lib/operator/business-catalog";
import { useBusinessDrafts, clearBusinessDrafts } from "@/lib/operator/business-drafts";
import { demoEvidence } from "@/lib/operator/demo-fixtures";
import { PageHeader } from "../primitives";
import { EvidenceInspector, EvidenceLink } from "../evidence-inspector";
import { BusinessMark } from "./business-art";
import { BusinessCabinet, type CabinetRecord } from "./business-cabinet";
import { BusinessEditor } from "./business-editor";

const base = "/demo/fieldwork/brief";
function recordHref(record: BusinessRecord, tab = "details") {
  return `${base}?section=${record.section}&record=${encodeURIComponent(record.id)}&tab=${tab}`;
}
function supplied(record: BusinessRecord) {
  return record.fields.filter((f) => f.value).length;
}
function sources(record: BusinessRecord) {
  return [...new Set(record.fields.flatMap((f) => (f.source ? [f.source] : [])))];
}

export function BusinessWorkspace() {
  const params = useSearchParams();
  const router = useRouter();
  const { data: local, error: storageError } = useBusinessDrafts();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<{ record: BusinessRecord; isNew: boolean } | null>(null);
  const [notice, setNotice] = useState("");
  const records = [...businessRecords, ...local.records];
  const requested =
    params.get("record") ?? (params.get("candidate") === "pricing-website" ? "desk-kit" : null);
  const record = records.find((r) => r.id === requested);
  const section =
    businessSections.find((s) => s.id === (record?.section ?? params.get("section"))) ??
    businessSections[0];
  const tab = ["details", "connections", "evidence"].includes(params.get("tab") ?? "")
    ? params.get("tab")!
    : params.get("candidate") === "pricing-website"
      ? "evidence"
      : "details";
  const normalized = query.trim().toLowerCase();
  const list = records.filter((r) =>
    normalized
      ? `${r.title} ${r.description} ${r.fields.map((f) => `${f.label} ${local.edits[r.id]?.values[f.id] ?? f.value ?? ""}`).join(" ")}`
          .toLowerCase()
          .includes(normalized)
      : r.section === section.id,
  );
  const sourceIds = record ? sources(record) : [];
  const draft = record ? local.edits[record.id] : undefined;
  const known = records.reduce((total, r) => total + supplied(r), 0);
  const readyRecords = records.filter((r) => supplied(r) > 0).length;
  const selectedSection = normalized ? null : section.id;
  const cabinetRecords = useMemo<CabinetRecord[]>(
    () =>
      [...businessRecords, ...local.records]
        .filter(
          (r) =>
            r.section !== "summary" &&
            (r.local ||
              r.fields.some((f) => f.value) ||
              Object.values(local.edits[r.id]?.values ?? {}).some(Boolean)),
        )
        .map((r) => ({
          id: r.id,
          section: r.section,
          title: r.title,
          summary: local.edits[r.id]
            ? "Local draft"
            : (r.fields.find((f) => f.id === "price")?.value ??
              r.fields.find((f) => f.value)?.value ??
              "Needs details"),
          draft: !!local.edits[r.id] || !!r.local,
        })),
    [local],
  );
  function newRecord() {
    const id = section.id === "summary" ? "offers" : section.id;
    const template = businessRecords.find((r) => r.section === id)!;
    setEditing({
      isNew: true,
      record: {
        id: `local-${crypto.randomUUID()}`,
        section: id,
        title: "",
        description: "",
        fields: template.fields.map((f) => ({ id: f.id, label: f.label })),
        related: [],
        local: true,
      },
    });
  }
  function openLink() {
    setQuery("");
    setNotice("");
  }
  const row = (r: BusinessRecord) => (
    <Link href={recordHref(r)} className="bw-record-row" key={r.id} onClick={openLink}>
      <div>
        <span className="bw-record-tag">
          {businessSections.find((s) => s.id === r.section)?.label}
        </span>
        <h3>{r.title}</h3>
        <p>{r.description}</p>
      </div>
      <div className="bw-row-status">
        {local.edits[r.id] ? (
          <span className="bw-draft-tag">Draft</span>
        ) : (
          <span>{supplied(r) ? `${supplied(r)} supplied` : "To define"}</span>
        )}
        <small>{r.fields.length} fields</small>
      </div>
      <span aria-hidden="true" className="bw-row-arrow">
        ↗
      </span>
    </Link>
  );
  return (
    <div className="mk-dashboard bw-workspace">
      <PageHeader
        title="Business"
        action={
          <div className="bw-toolbar">
            <label>
              <span className="sr-only">Search business records</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a record or detail…"
              />
            </label>
            <button className="gd-primary" onClick={newRecord}>
              Add record <span aria-hidden="true">+</span>
            </button>
          </div>
        }
      />
      <section className="bw-identity" aria-label="Fieldwork business identity">
        <div className="bw-name">
          <BusinessMark />
          <div>
            <span className="bw-eyebrow">Business workspace</span>
            <h2>
              <Link
                href={recordHref(businessRecords[0])}
                onClick={openLink}
                aria-label="View business identity"
              >
                Fieldwork<span>.</span>
              </Link>
            </h2>
          </div>
        </div>
        <p>
          Reusable desk kits
          <br />
          for focused work.
        </p>
        <div className="bw-identity-meta">
          <span>Physical products</span>
          <Link href={recordHref(businessRecords[0])} onClick={openLink}>
            View identity <span aria-hidden="true">↗</span>
          </Link>
        </div>
        <div className="bw-register-counts">
          <div>
            <strong>{records.length}</strong>
            <span>records</span>
          </div>
          <div>
            <strong>{demoEvidence.length}</strong>
            <span>sources</span>
          </div>
          <div>
            <strong>{Object.keys(local.edits).length}</strong>
            <span>local drafts</span>
          </div>
        </div>
      </section>
      <div className="bw-layout">
        <aside className="bw-index">
          <BusinessCabinet
            basePath={base}
            sourceHref="/demo/fieldwork/brain?view=evidence"
            storageNotice="Fieldwork sample · Drafts stay in this browser"
            selected={selectedSection}
            records={cabinetRecords}
            sectionCounts={Object.fromEntries(
              businessSections.map((s) => [s.id, records.filter((r) => r.section === s.id).length]),
            )}
            onNavigate={openLink}
            onSection={(id) => {
              openLink();
              router.push(`${base}?section=${id}`, { scroll: false });
            }}
            onRecord={(id) => {
              const target = records.find((r) => r.id === id);
              if (target) {
                openLink();
                router.push(recordHref(target), { scroll: false });
              }
            }}
          />
        </aside>
        <div className="bw-content">
          {storageError ? (
            <div className="bw-storage-error" role="alert">
              <p>{storageError}</p>
              {!storageError.includes("unavailable") ? (
                <button
                  className="op-text-link"
                  onClick={() => {
                    try {
                      clearBusinessDrafts();
                      setNotice("Unreadable local drafts cleared.");
                    } catch {
                      setNotice("Browser storage is unavailable.");
                    }
                  }}
                >
                  Clear unreadable drafts
                </button>
              ) : null}
            </div>
          ) : null}
          {notice ? (
            <p className="bw-save-notice" role="status">
              {notice}
            </p>
          ) : null}
          <EvidenceInspector evidence={demoEvidence}>
            {normalized ? (
              <section className="bw-sheet">
                <header className="bw-sheet-heading">
                  <div>
                    <span className="bw-eyebrow">Search results</span>
                    <h2>{list.length} matching records</h2>
                  </div>
                  <button className="op-text-link" onClick={() => setQuery("")}>
                    Clear search
                  </button>
                </header>
                {list.length ? (
                  list.map(row)
                ) : (
                  <div className="bw-empty">
                    <h3>No records match “{query}”</h3>
                    <p>Try an offer, customer, field name, or value.</p>
                  </div>
                )}
              </section>
            ) : requested && !record ? (
              <section className="bw-sheet bw-empty">
                <h2>Record unavailable</h2>
                <p>This local record may have been removed from the browser.</p>
                <Link href={base}>Return to Business</Link>
              </section>
            ) : record ? (
              <section className="bw-sheet bw-record-detail">
                <Link
                  className="bw-back"
                  href={`${base}?section=${record.section}`}
                  onClick={openLink}
                >
                  ← {section.label}
                </Link>
                <header className="bw-detail-heading">
                  <div>
                    <span className="bw-eyebrow">
                      {record.local ? "Local draft record" : "Business record"}
                    </span>
                    <h2>{record.title}</h2>
                    <p>{record.description}</p>
                  </div>
                  <button
                    className="gd-primary"
                    onClick={() => setEditing({ record, isNew: false })}
                  >
                    Edit details
                  </button>
                </header>
                <div className="bw-detail-meta">
                  <span>{record.fields.length} fields</span>
                  <span>{sourceIds.length} linked sources</span>
                  {draft ? (
                    <span className="bw-draft-tag">Local draft · needs confirmation</span>
                  ) : (
                    <span>
                      {supplied(record)} supplied · {record.fields.length - supplied(record)} to
                      define
                    </span>
                  )}
                </div>
                <nav className="bw-detail-tabs" aria-label="Record views">
                  {["details", "connections", "evidence"].map((t) => (
                    <Link
                      key={t}
                      href={recordHref(record, t)}
                      aria-current={tab === t ? "page" : undefined}
                    >
                      {t[0].toUpperCase() + t.slice(1)}
                      {t === "connections" ? (
                        <small>{record.related.length}</small>
                      ) : t === "evidence" ? (
                        <small>{sourceIds.length}</small>
                      ) : null}
                    </Link>
                  ))}
                </nav>
                {tab === "details" ? (
                  <>
                    <dl className="bw-field-list">
                      {record.fields.map((f) => {
                        const changed = !!draft && Object.hasOwn(draft.values, f.id);
                        const value = changed ? draft.values[f.id] : f.value;
                        return (
                          <div key={f.id}>
                            <dt>{f.label}</dt>
                            <dd>
                              <span className={!value ? "bw-missing" : ""}>
                                {value || "Not supplied"}
                              </span>
                              {f.hint ? <small>{f.hint}</small> : null}
                              {changed && f.value ? <small>Recorded: {f.value}</small> : null}
                            </dd>
                            <dd className="bw-field-action">
                              {changed ? <span className="bw-draft-tag">Draft</span> : null}
                              {f.source ? (
                                <EvidenceLink id={f.source}>Source</EvidenceLink>
                              ) : !value ? (
                                <button
                                  className="op-text-link"
                                  onClick={() => setEditing({ record, isNew: false })}
                                >
                                  Add detail
                                </button>
                              ) : (
                                <span className="bw-field-origin">Profile</span>
                              )}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                    {draft?.note ? (
                      <div className="bw-draft-context">
                        <span className="bw-eyebrow">Draft source / context</span>
                        <p>{draft.note}</p>
                      </div>
                    ) : null}
                  </>
                ) : null}
                {tab === "connections" ? (
                  <div className="bw-connections">
                    {record.related.length ? (
                      record.related
                        .map((id) => records.find((r) => r.id === id))
                        .filter((r): r is BusinessRecord => !!r)
                        .map(row)
                    ) : (
                      <div className="bw-empty">
                        <h3>No connected records yet</h3>
                        <p>This record has not been linked to another business area.</p>
                      </div>
                    )}
                  </div>
                ) : null}
                {tab === "evidence" ? (
                  <div className="bw-record-evidence">
                    {sourceIds.length ? (
                      sourceIds.map((id) => {
                        const source = demoEvidence.find((s) => s.id === id)!;
                        return (
                          <article key={id}>
                            <div>
                              <span className="bw-record-tag">{source.kind}</span>
                              <h3>{source.title}</h3>
                              <p>{source.excerpt}</p>
                              <small>{source.source}</small>
                            </div>
                            <EvidenceLink id={id}>Inspect</EvidenceLink>
                          </article>
                        );
                      })
                    ) : (
                      <div className="bw-empty">
                        <h3>Evidence is still needed</h3>
                        <p>
                          Add a source reference with a draft. It will remain unconfirmed until
                          reviewed.
                        </p>
                        <button
                          className="op-text-link"
                          onClick={() => setEditing({ record, isNew: false })}
                        >
                          Add source context
                        </button>
                      </div>
                    )}
                  </div>
                ) : null}
              </section>
            ) : section.id === "summary" ? (
              <div className="bw-summary">
                <div className="bw-overview-heading">
                  <div>
                    <span className="bw-eyebrow">Business overview</span>
                    <h2>The business, at a glance.</h2>
                  </div>
                  <span>{readyRecords} records have supplied information</span>
                </div>
                <div className="bw-overview-top">
                  <section className="bw-sheet bw-offer-feature">
                    <header>
                      <h3>Current offer</h3>
                      <Link
                        href={recordHref(businessRecords.find((r) => r.id === "desk-kit")!)}
                        onClick={openLink}
                        aria-label="Open Fieldwork desk kit"
                      >
                        ↗
                      </Link>
                    </header>
                    <div className="bw-offer-composition">
                      <div>
                        <span className="bw-record-tag">Desk kit</span>
                        <strong className="bw-price">
                          €80<span>/ kit</span>
                        </strong>
                        <p>VAT included</p>
                        <EvidenceLink id="pricing-current">Confirmed source</EvidenceLink>
                      </div>
                      <div className="bw-offer-contents">
                        <span>Included in the kit</span>
                        <ul>
                          <li>Desk mat</li>
                          <li>Reusable planning pad</li>
                          <li>Cable organiser</li>
                        </ul>
                      </div>
                    </div>
                    <Link
                      className="bw-offer-review"
                      href={recordHref(businessRecords.find((r) => r.id === "desk-kit")!)}
                      onClick={openLink}
                    >
                      Review offer details <span aria-hidden="true">↗</span>
                    </Link>
                  </section>
                  <section className="bw-sheet bw-attention">
                    <header>
                      <h3>Needs your input</h3>
                      <span>3 priorities</span>
                    </header>
                    <Link
                      href={recordHref(
                        businessRecords.find((r) => r.id === "desk-kit")!,
                        "evidence",
                      )}
                      onClick={openLink}
                    >
                      <div className="bw-attention-conflict">
                        <strong>Which price is shown today?</strong>
                        <p>€72 website · €80 brief</p>
                      </div>
                      <span aria-hidden="true">↗</span>
                    </Link>
                    <Link
                      href={recordHref(businessRecords.find((r) => r.id === "fulfillment")!)}
                      onClick={openLink}
                    >
                      <div>
                        <strong>Complete the cost picture</strong>
                        <p>Product, packaging, shipping, returns</p>
                      </div>
                      <span aria-hidden="true">↗</span>
                    </Link>
                    <Link
                      href={recordHref(businessRecords.find((r) => r.id === "growth-goal")!)}
                      onClick={openLink}
                    >
                      <div>
                        <strong>Set a growth target</strong>
                        <p>Measure, target and deadline</p>
                      </div>
                      <span aria-hidden="true">↗</span>
                    </Link>
                  </section>
                </div>
                <div className="bw-overview-bottom">
                  <section className="bw-sheet bw-customer-feature">
                    <header>
                      <h3>Who it is for</h3>
                      <Link
                        href={recordHref(businessRecords.find((r) => r.id === "home-workers")!)}
                        onClick={openLink}
                        aria-label="Open customer segment"
                      >
                        ↗
                      </Link>
                    </header>
                    <div className="bw-customer-statement">
                      <span className="bw-customer-line" aria-hidden="true" />
                      <h2>
                        Independent professionals.
                        <br />
                        <span>A focused workspace at home.</span>
                      </h2>
                    </div>
                    <div className="bw-customer-footer">
                      <EvidenceLink id="audience">Audience source</EvidenceLink>
                      <span>Buying triggers & objections to define</span>
                    </div>
                  </section>
                  <section className="bw-sheet bw-economics-feature">
                    <header>
                      <h3>Economic context</h3>
                      <Link
                        href={recordHref(businessRecords.find((r) => r.id === "august")!)}
                        onClick={openLink}
                        aria-label="Open August revenue"
                      >
                        ↗
                      </Link>
                    </header>
                    <div className="bw-economic-values">
                      <div>
                        <span>Orders</span>
                        <strong>120</strong>
                      </div>
                      <div>
                        <span>After refunds</span>
                        <strong>€9,280</strong>
                      </div>
                    </div>
                    <footer>
                      <span>August 2026 · EUR</span>
                      <Link
                        href={recordHref(businessRecords.find((r) => r.id === "fulfillment")!)}
                        onClick={openLink}
                      >
                        Profit needs costs ↗
                      </Link>
                    </footer>
                  </section>
                </div>
                <section className="bw-sheet bw-business-coverage">
                  <header>
                    <div>
                      <h3>Build out the business</h3>
                      <p>
                        {known} supplied fields across {records.length} records. Open an area to add
                        depth.
                      </p>
                    </div>
                    <Link href="/demo/fieldwork/brain?view=evidence">View evidence ↗</Link>
                  </header>
                  <div>
                    {businessSections
                      .filter((s) => s.id !== "summary")
                      .map((s) => {
                        const items = records.filter((r) => r.section === s.id);
                        const filled = items.reduce((n, r) => n + supplied(r), 0);
                        return (
                          <Link key={s.id} href={`${base}?section=${s.id}`} onClick={openLink}>
                            <strong>{s.label}</strong>
                            <small>
                              {items.length} records ·{" "}
                              {filled ? `${filled} fields supplied` : "To define"}
                            </small>
                            <i aria-hidden="true">↗</i>
                          </Link>
                        );
                      })}
                  </div>
                </section>
              </div>
            ) : (
              <section className="bw-sheet">
                <header className="bw-sheet-heading">
                  <div>
                    <span className="bw-eyebrow">Business index</span>
                    <h2>{section.label}</h2>
                    <p>{section.description}</p>
                  </div>
                  <span>{list.length} records</span>
                </header>
                {list.map(row)}
                <footer className="bw-section-footer">
                  <span>Open a record for fields, connections and sources.</span>
                  <button className="op-text-link" onClick={newRecord}>
                    Add record +
                  </button>
                </footer>
              </section>
            )}
          </EvidenceInspector>
        </div>
      </div>
      {editing ? (
        <BusinessEditor
          key={editing.record.id}
          record={editing.record}
          draft={local.edits[editing.record.id]}
          isNew={editing.isNew}
          onClose={() => setEditing(null)}
          onSaved={(r) => {
            setEditing(null);
            setQuery("");
            setNotice("Draft saved in this browser. Source-backed facts are unchanged.");
            router.push(recordHref(r), { scroll: false });
          }}
        />
      ) : null}
    </div>
  );
}
