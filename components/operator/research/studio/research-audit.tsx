"use client";
import { useState } from "react";
import { ResearchObjectLink } from "../research-object-link";
import { researchTargetHref } from "@/lib/research-studio/navigation";
import {
  selectActivity,
  timestamp,
  dateKey,
  type ResearchTarget,
} from "@/lib/research-studio/activity";
import { meaningfulChange } from "@/lib/research-studio/continuity";
import { useStudio } from "./context";

export function ResearchAudit({ onOpen }: { onOpen: (target: ResearchTarget) => void }) {
  const { workspace } = useStudio();
  const [search, setSearch] = useState(""),
    [investigation, setInvestigation] = useState(""),
    [revision, setRevision] = useState(""),
    [kind, setKind] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const all = selectActivity(workspace);
  const rows = all.filter(
    (e) =>
      (!investigation || e.investigationId === investigation) &&
      (!revision || String(e.revision) === revision) &&
      (!kind || e.kind === kind) &&
      (!from || dateKey(e.at) >= from) &&
      (!to || dateKey(e.at) <= to) &&
      `${e.title} ${e.object} ${e.investigation} ${e.changes.map((c) => `${c.field} ${c.before} ${c.after}`).join(" ")}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <section className="ct-audit" aria-label="Full research history">
      <div className="ct-section-head">
        <div>
          <h3>Research history</h3>
          <p>Recorded changes and the objects they affected.</p>
        </div>
        <span>{rows.length} records</span>
      </div>
      <div className="ct-audit-filters">
        <label>
          Search
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search changes"
          />
        </label>
        <label>
          Investigation
          <select
            value={investigation}
            onChange={(e) => {
              setInvestigation(e.target.value);
              setRevision("");
            }}
          >
            <option value="">All investigations</option>
            {workspace.investigations.map((i) => (
              <option value={i.id} key={i.id}>
                {i.brief.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Revision
          <select value={revision} onChange={(e) => setRevision(e.target.value)}>
            <option value="">All revisions</option>
            {[
              ...new Set(
                all
                  .filter((e) => !investigation || e.investigationId === investigation)
                  .map((e) => e.revision),
              ),
            ]
              .sort((a, b) => b - a)
              .map((r) => (
                <option key={r}>{r}</option>
              ))}
          </select>
        </label>
        <label>
          Change type
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">All changes</option>
            {[...new Set(all.map((e) => e.kind))].map((k) => (
              <option value={k} key={k}>
                {k.replaceAll(".", " ")}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          Through
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <table>
        <thead>
          <tr>
            <th>Change</th>
            <th>Investigation</th>
            <th>Revision</th>
            <th>Recorded</th>
            <th>Object</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((e) => {
            const related = workspace.investigations.find((i) => i.id === e.investigationId);
            const source = related?.plan.sources.find((s) => s.id === e.target.objectId);
            const branch = related?.plan.branches.find((b) => b.id === e.target.objectId);
            const objectType =
              e.target.view === "Sources"
                ? "source"
                : e.target.view === "Research Plan" && (branch || e.kind.startsWith("branch."))
                  ? "branch"
                  : "investigation";
            const disabled =
              !related ||
              (objectType === "source" && !source) ||
              (objectType === "branch" && !branch);
            return (
              <tr key={e.id}>
                <td>
                  <details>
                    <summary>{meaningfulChange(e)}</summary>
                    {e.changes.map((c, i) => (
                      <div className="ct-audit-change" key={i}>
                        <strong>{c.field}</strong>
                        <del>{c.before || "Not specified"}</del>
                        <ins>{c.after || "Removed"}</ins>
                      </div>
                    ))}
                  </details>
                </td>
                <td>{e.investigation}</td>
                <td>r{e.revision}</td>
                <td>{timestamp(e.at)}</td>
                <td>
                  <ResearchObjectLink
                    type={objectType}
                    label={e.object}
                    href={researchTargetHref(e.target)}
                    description={`${e.investigation} · Revision ${e.revision}`}
                    variant="compact"
                    disabled={disabled}
                    aria-label={disabled ? `${e.object} (no longer available)` : undefined}
                    onNavigate={(event) => {
                      event.preventDefault();
                      onOpen(e.target);
                    }}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rows.length && (
        <div className="ct-empty">
          <h4>No matching changes</h4>
          <p>History contains only recorded activity.</p>
          <button
            onClick={() => {
              setSearch("");
              setInvestigation("");
              setRevision("");
              setKind("");
              setFrom("");
              setTo("");
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </section>
  );
}
