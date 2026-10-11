"use client";
import { Fragment, useMemo, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { ChevronDown, ChevronRight, Files, Search } from "lucide-react";
import type { Investigation, ResearchBranch } from "@/lib/research-studio/model";
import { branchReadiness, type Requirement } from "@/lib/research-studio/presentation";
import { Status } from "./primitives";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export function Coverage({
  item,
  select,
}: {
  item: Investigation;
  select: (id: string, requirement?: Requirement["id"]) => void;
}) {
  const [filter, setFilter] = useState(""),
    [status, setStatus] = useState("All"),
    [expanded, setExpanded] = useState<string[]>([]);
  const columns = useMemo<ColumnDef<ResearchBranch>[]>(() => {
    const cell = (b: ResearchBranch, id: Requirement["id"], text: string, detail: string) => {
      const r = branchReadiness(item, b).requirements.find((r) => r.id === id)!;
      return (
        <button
          className={`st-matrix-cell ${r.status.toLowerCase()}`}
          aria-label={`Open ${id} for ${b.title}`}
          onClick={() => select(b.id, id)}
        >
          <strong>{text}</strong>
          <small>{detail}</small>
        </button>
      );
    };
    return [
      {
        header: "Research branch",
        accessorKey: "title",
        cell: ({ row }) => (
          <div className="st-matrix-branch">
            <button
              className="st-matrix-expand"
              aria-label={`${expanded.includes(row.original.id) ? "Collapse" : "Expand"} ${row.original.title} coverage`}
              aria-expanded={expanded.includes(row.original.id)}
              onClick={() =>
                setExpanded((ids) =>
                  ids.includes(row.original.id)
                    ? ids.filter((id) => id !== row.original.id)
                    : [...ids, row.original.id],
                )
              }
            >
              {expanded.includes(row.original.id) ? (
                <ChevronDown size={14} />
              ) : (
                <ChevronRight size={14} />
              )}
            </button>
            <button
              className="st-coverage-question"
              onClick={() => select(row.original.id, "questions")}
            >
              <strong>{row.original.title}</strong>
              <small>{branchReadiness(item, row.original).questionCount} questions</small>
            </button>
          </div>
        ),
      },
      {
        header: "Sources",
        accessorFn: (b) => b.requiredTypes.join(" "),
        cell: ({ row }) => {
          const c = branchReadiness(item, row.original);
          return cell(
            row.original,
            "sources",
            row.original.requiredTypes.length
              ? `${c.coveredTypes.length}/${row.original.requiredTypes.length} types`
              : "Types needed",
            c.unavailable.length ? "Access blocked" : `${c.assigned.length} assigned`,
          );
        },
      },
      {
        header: "Method",
        accessorFn: (b) => [b.approach, ...b.methods].join(" "),
        cell: ({ row }) =>
          cell(
            row.original,
            "methodology",
            row.original.approach || "Not set",
            `${row.original.methods.length} methods`,
          ),
      },
      {
        header: "Validation",
        accessorKey: "corroboration",
        cell: ({ row }) => {
          const count = [
            row.original.corroboration,
            row.original.contradictions,
            row.original.quality,
          ].filter((v) => v.trim()).length;
          return cell(
            row.original,
            "validation",
            `${count}/3 rules`,
            count === 3 ? "Configured" : "Needs input",
          );
        },
      },
      {
        header: "Gaps",
        cell: ({ row }) => {
          const c = branchReadiness(item, row.original);
          return (
            <button
              className={`st-matrix-cell ${c.status === "Blocked" ? "blocked" : c.missing.length ? "warning" : "ready"}`}
              aria-label={`Review gaps for ${row.original.title}`}
              onClick={() => select(row.original.id, c.missing[0]?.id || "questions")}
            >
              <strong>{c.missing.length ? `${c.missing.length} missing` : "Configured"}</strong>
              <small>{c.missing[0]?.label || "Plan requirements"}</small>
            </button>
          );
        },
      },
    ];
  }, [item, select, expanded]);
  const data = useMemo(
    () =>
      item.plan.branches.filter(
        (b) => status === "All" || branchReadiness(item, b).status === status,
      ),
    [item, status],
  );
  // TanStack Table owns mutable table methods, outside React Compiler memoization.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: { globalFilter: filter },
    onGlobalFilterChange: setFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });
  const gaps = item.plan.branches.filter((b) => branchReadiness(item, b).missing.length).length;
  return (
    <section className="st-coverage">
      <header>
        <div>
          <h2>
            <Files size={18} />
            Research coverage
          </h2>
          <p>
            {item.plan.branches.length} branches · {gaps} need input
          </p>
        </div>
      </header>
      <div className="st-coverage-toolbar">
        <label>
          <Search size={14} />
          <input
            aria-label="Filter coverage"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Find a branch, method, or source type…"
          />
        </label>
        <select
          aria-label="Coverage requirement filter"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="All">All requirements</option>
          <option value="Missing input">Missing input</option>
          <option value="Blocked">Access blocked</option>
          <option value="Configured">Configured</option>
        </select>
      </div>
      <p className="st-coverage-note">
        Validation cells describe configured rules. Evidence evaluation is tracked separately in
        Sources.
      </p>
      <div
        className="st-table-scroll st-coverage-table"
        role="region"
        aria-label="Research coverage comparison"
        tabIndex={0}
      >
        <Table>
          <caption className="sr-only">
            Compare research branches, source requirements, methods, validation rules, and gaps.
            Expand a branch for details.
          </caption>
          <TableHeader>
            {table.getHeaderGroups().map((g) => (
              <TableRow key={g.id}>
                {g.headers.map((h) => (
                  <TableHead key={h.id}>
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <Fragment key={row.id}>
                <TableRow data-branch-row={row.original.id}>
                  {row.getVisibleCells().map((c) => (
                    <TableCell key={c.id}>
                      {flexRender(c.column.columnDef.cell, c.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
                {expanded.includes(row.original.id) && (
                  <TableRow className="st-matrix-details">
                    <TableCell colSpan={5}>
                      <CoverageDetails item={item} branch={row.original} select={select} />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="st-matrix-hint">
        Select a cell to edit its setting. Expand a branch for details.
        <span> Scroll across for all columns.</span>
      </p>
      {!table.getRowModel().rows.length && (
        <p className="st-empty">No research branches match this filter.</p>
      )}
    </section>
  );
}

function CoverageDetails({
  item,
  branch,
  select,
}: {
  item: Investigation;
  branch: ResearchBranch;
  select: (id: string, requirement?: Requirement["id"]) => void;
}) {
  const c = branchReadiness(item, branch);
  return (
    <div className="st-coverage-details">
      <p>{branch.question || "Primary research question needed"}</p>
      <dl>
        <div>
          <dt>
            Source requirements <Status value={c.requirements[2].status} />
          </dt>
          <dd>
            {branch.requiredTypes.join(" · ") || "No required types"}
            <p>
              {!branch.requiredTypes.length
                ? "Specify required source types"
                : c.missingTypes.length
                  ? `Unassigned types: ${c.missingTypes.join(" · ")}`
                  : "All required types assigned"}
            </p>
            <span>
              {c.lifecycle.planned} planned · {c.assigned.length} assigned · {c.lifecycle.retrieved}{" "}
              retrieved · {c.lifecycle.evaluated} evaluated
            </span>
            <button onClick={() => select(branch.id, "sources")}>
              Edit sources <ChevronRight size={12} />
            </button>
          </dd>
        </div>
        <div>
          <dt>
            Methodology <Status value={c.requirements[1].status} />
          </dt>
          <dd>
            {branch.approach || "No approach"}
            <p>{branch.methods.join(" · ") || "No methods configured"}</p>
            <button onClick={() => select(branch.id, "methodology")}>
              Edit method <ChevronRight size={12} />
            </button>
          </dd>
        </div>
        <div>
          <dt>
            Validation configured <Status value={c.requirements[3].status} />
          </dt>
          <dd>
            {branch.corroboration || "Corroboration rule needed"}
            <p>{branch.contradictions || "Contradiction handling needed"}</p>
            <p>{branch.quality || "Quality criteria needed"}</p>
            <span>These rules do not establish that evidence has been validated.</span>
            <button onClick={() => select(branch.id, "validation")}>
              Edit validation <ChevronRight size={12} />
            </button>
          </dd>
        </div>
        <div>
          <dt>
            Gaps <Status value={c.status} />
          </dt>
          <dd>
            {c.missing.length
              ? c.missing.map((r) => (
                  <button key={r.id} onClick={() => select(branch.id, r.id)}>
                    {r.detail}
                    <ChevronRight size={12} />
                  </button>
                ))
              : "All plan requirements configured"}
          </dd>
        </div>
      </dl>
    </div>
  );
}
