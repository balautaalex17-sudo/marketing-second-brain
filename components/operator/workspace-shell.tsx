"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { WorkspaceFrame } from "./workspace-frame";
import { OperatorIcon } from "./operator-icon";
import { ResearchShellTools } from "./research/shell-tools";
import type { OperatorBusiness } from "@/lib/operator/contracts";
import { researchNavigationViews } from "@/lib/operator/workspace-navigation";

const navigation = [
  ["Overview", ""],
  ["Business", "/brief"],
  ["Brain", "/brain"],
  ["Channels", "/channels"],
  ["Execution", "/execution"],
  ["Activity", "/activity"],
  ["Settings", "/settings"],
] as const;

export function BusinessSwitcher({
  businesses,
  selected,
  demo,
}: {
  businesses: readonly OperatorBusiness[];
  selected?: string;
  demo: boolean;
}) {
  const router = useRouter();
  return (
    <label className="op-business-switcher">
      <span>Business</span>
      <select
        aria-label="Switch business"
        value={selected ?? ""}
        onChange={(event) =>
          router.push(`${demo ? "/demo" : "/app/businesses"}/${event.target.value}`)
        }
      >
        <option value="" disabled>
          Select a business
        </option>
        {businesses.map((business) => (
          <option key={business.id} value={business.id}>
            {business.name}
          </option>
        ))}
      </select>
    </label>
  );
}
export function WorkspaceShell({
  businesses,
  tenantName,
  email,
  signOutAction,
  demo = false,
  unconnected = false,
  connectionAvailable = false,
  children,
}: {
  businesses: readonly OperatorBusiness[];
  tenantName: string;
  email?: string;
  signOutAction?: () => Promise<void>;
  demo?: boolean;
  unconnected?: boolean;
  connectionAvailable?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const intelligencePreview =
    pathname.startsWith("/preview/intelligence") ||
    pathname.startsWith("/preview/strategy") ||
    pathname.startsWith("/preview/research") ||
    pathname.startsWith("/preview/delivery");
  const previewOverview = pathname === "/preview/overview";
  const previewShell = intelligencePreview || previewOverview;
  const workspaceNavigation = previewShell
    ? ([
        ["Overview", "/preview/overview"],
        ["Workspace", "/preview/intelligence"],
        ["Channels", "/workspace/channels"],
        ["Activity", "/workspace/activity"],
        ["Settings", "/workspace/settings"],
      ] as const)
    : navigation
        .filter(([label]) => label !== "Channels" || (!demo && !unconnected))
        .filter(([label]) => demo || unconnected || (label !== "Brain" && label !== "Execution"))
        .map(
          ([label, suffix]) =>
            [
              label === "Business" && !demo && !unconnected ? "Workspace" : label,
              label === "Business" && !demo && !unconnected ? "/execution" : suffix,
            ] as const,
        );
  const [search, setSearch] = useState("");
  const searchDialog = useRef<HTMLDialogElement>(null);
  const searchButton = useRef<HTMLButtonElement>(null);
  const selected = businesses.find((business) => pathname.includes(`/${business.id}`));
  const base = previewShell
    ? ""
    : unconnected
      ? "/workspace"
      : selected
        ? `${demo ? "/demo" : "/app/businesses"}/${selected.id}`
        : "/app/businesses";
  const researchRoute =
    pathname.startsWith("/preview/research") ||
    Boolean(selected && pathname.startsWith(`${base}/research`));
  const Main = "div";
  const isWorkspace =
    researchRoute ||
    intelligencePreview ||
    (!demo &&
      !unconnected &&
      Boolean(selected) &&
      (pathname === `${base}/brief` ||
        pathname === `${base}/memory` ||
        pathname === `${base}/execution` ||
        pathname === `${base}/strategy` ||
        pathname === `${base}/research` ||
        pathname === `${base}/delivery`));
  const active = previewOverview
    ? "Overview"
    : isWorkspace
      ? "Workspace"
      : (demo || unconnected) && pathname.endsWith("/measurement")
        ? "Brain"
        : pathname.endsWith("/diagnosis")
          ? "Diagnosis"
          : pathname.endsWith("/reviews")
            ? "Review inbox"
            : pathname.endsWith("/canary")
              ? "Execution"
              : (workspaceNavigation.find(
                  ([, suffix]) => suffix && pathname.startsWith(base + suffix),
                )?.[0] ?? (selected || unconnected ? "Overview" : "Businesses"));
  const destinationBase = previewShell ? "/preview" : base;
  const destinationMemory = previewShell ? "/preview/intelligence" : base + "/memory";
  const destinations: readonly (readonly [string, string])[] =
    previewShell || selected
      ? [
          ["Home", previewShell ? "/preview/overview" : base + "/brief"],
          ...researchNavigationViews
            .filter((view) => view.id !== "gaps")
            .map(
              (view) =>
                [
                  view.id === "research" ? "Research briefing" : view.label,
                  destinationBase + "/research?tab=" + view.id + "&area=research",
                ] as const,
            ),
          ["Knowledge", destinationMemory + "?section=knowledge"],
          ["Evidence", destinationMemory + "?section=evidence"],
          ["Source Library", destinationMemory + "?section=sources"],
          ["Assumptions", destinationMemory + "?section=assumptions"],
          ["Investigations", destinationMemory + "?section=gaps"],
          ["Work", destinationBase + "/delivery?tab=work"],
          ["Experiments", destinationBase + "/delivery?tab=experiments"],
          ["Performance", destinationBase + "/delivery?tab=review"],
          ["Strategy", destinationBase + "/strategy"],
          ["Connections", previewShell ? "/workspace/settings" : base + "/channels"],
          ["Settings", previewShell ? "/workspace/settings" : base + "/settings"],
        ]
      : unconnected
        ? [
            ["Home", "/workspace"],
            ["Business", "/workspace/brief"],
            ["Knowledge", "/workspace/brain"],
            ["Work", "/workspace/execution"],
            ["Data", "/workspace/measurement"],
            ["Review inbox", "/workspace/reviews"],
            ["Diagnosis", "/workspace/diagnosis"],
            ["Activity", "/workspace/activity"],
            ["Settings", "/workspace/settings"],
          ]
        : [
            ["Businesses", "/app/businesses"],
            ["Import business", "/app/businesses/import"],
            ["New business", "/app/businesses/new"],
          ];
  function closeSearch() {
    searchDialog.current?.close();
    searchButton.current?.focus();
  }
  useEffect(() => {
    const openSearch = () => {
      setSearch("");
      if (researchRoute) window.dispatchEvent(new Event("research-command"));
      else searchDialog.current?.showModal();
    };
    const key = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("workspace-search", openSearch);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("workspace-search", openSearch);
    };
  }, [researchRoute]);
  const shellTools = (
    <div className="op-topbar-actions">
      <button
        ref={searchButton}
        className="op-icon-button"
        type="button"
        aria-label="Search workspace"
        title={isWorkspace ? "Search workspace pages" : "Search workspace (Ctrl+K)"}
        onClick={() => {
          setSearch("");
          if (researchRoute) window.dispatchEvent(new Event("research-command"));
          else searchDialog.current?.showModal();
        }}
      >
        <OperatorIcon name="search" />
      </button>
      <details className="op-account">
        <summary aria-label="Account and business">
          <span className="op-avatar">
            {unconnected || researchRoute ? (
              <OperatorIcon name="people" />
            ) : (
              tenantName.slice(0, 1).toUpperCase()
            )}
          </span>
        </summary>
        <div className="op-account-menu">
          <strong>{tenantName}</strong>
          {email ? (
            <p>{email}</p>
          ) : (
            <p>{unconnected ? "No business connected" : "Synthetic workspace"}</p>
          )}
          {!unconnected && (
            <BusinessSwitcher businesses={businesses} selected={selected?.id} demo={demo} />
          )}
          {signOutAction ? (
            <form action={signOutAction}>
              <button className="op-button op-button-secondary" type="submit">
                Sign out
              </button>
            </form>
          ) : !unconnected || connectionAvailable ? (
            <Link className="op-text-link" href="/login">
              Open your workspace →
            </Link>
          ) : (
            <p>Account connection is not available in this preview yet.</p>
          )}
        </div>
      </details>
    </div>
  );
  const simpleFrameNavigation: readonly (readonly [string, string])[] | undefined = unconnected
    ? [
        ["Home", "/workspace"],
        ["Business", "/workspace/brief"],
        ["Knowledge", "/workspace/brain"],
        ["Work", "/workspace/execution"],
        ["Data", "/workspace/measurement"],
        ["Review inbox", "/workspace/reviews"],
        ["Activity", "/workspace/activity"],
        ["Explore sample", "/preview/research?tab=market"],
      ]
    : !selected && !previewShell
      ? [
          ["Businesses", "/app/businesses"],
          ["Import business", "/app/businesses/import"],
          ["New business", "/app/businesses/new"],
        ]
      : undefined;
  const workspaceContent = (
    <div className="op-workspace">
      <div className="op-workspace-line">
        <span className="op-environment">
          <i />
          {unconnected
            ? "No business connected"
            : demo
              ? "Synthetic demo · no spending"
              : "Review mode · execution disabled"}
        </span>
      </div>
      <Main
        id="operator-main"
        className={`op-main ${isWorkspace ? "unified-workspace" : ""}`}
        tabIndex={-1}
      >
        {children}
      </Main>
      <footer className="op-workspace-footer">
        <span>Operator Desk</span>
        <span>
          {unconnected
            ? "Your business data will appear after you connect your workspace."
            : demo
              ? "Fictional business. Demo changes stay in this browser."
              : "Evidence informs decisions. Drafts do not authorize execution."}
        </span>
      </footer>
    </div>
  );
  return (
    <ResearchShellTools.Provider value={shellTools}>
      <div
        className={`op-shell op-shell-reference ${isWorkspace ? "op-shell-brief" : ""} ${researchRoute ? "op-shell-research" : ""}`}
        data-page={active.toLowerCase().replaceAll(" ", "-")}
      >
        <a className="op-skip" href="#operator-main">
          Skip to content
        </a>
        {researchRoute ? (
          workspaceContent
        ) : (
          <Suspense fallback={<p className="app-frame-loading">Loading workspace…</p>}>
            <WorkspaceFrame
              businessName={selected?.name || tenantName}
              businessId={selected?.id}
              sample={demo || unconnected}
              contextualTools={
                intelligencePreview ||
                Boolean(
                  selected &&
                  ["memory", "strategy", "delivery"].some((route) =>
                    pathname.endsWith("/" + route),
                  ),
                )
              }
              navigation={simpleFrameNavigation}
            >
              {workspaceContent}
            </WorkspaceFrame>
          </Suspense>
        )}
        <dialog
          ref={searchDialog}
          aria-label="Search workspace pages"
          className="op-search-dialog research-design-scope rd-market-theme"
          onCancel={() => searchButton.current?.focus()}
        >
          <div className="op-search-input">
            <OperatorIcon name="search" />
            <input
              aria-label="Search pages"
              placeholder="Where would you like to go?"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <button
              type="button"
              className="op-icon-button"
              aria-label="Close search"
              onClick={closeSearch}
            >
              <OperatorIcon name="close" />
            </button>
          </div>
          <div className="op-search-results">
            {destinations
              .filter(([label]) => label.toLowerCase().includes(search.toLowerCase()))
              .map(([label, suffix]) => (
                <Link key={label} href={suffix} onClick={closeSearch}>
                  {label}
                  <OperatorIcon name="arrow" />
                </Link>
              ))}
            {destinations.every(
              ([label]) => !label.toLowerCase().includes(search.toLowerCase()),
            ) ? (
              <p>
                No pages found. Try{" "}
                {researchRoute ? "“Research” or “Knowledge”." : "“Data” or “Reviews”."}
              </p>
            ) : null}
          </div>
          <div className="op-search-hint">
            Search workspace pages <kbd>Esc to close</kbd>
          </div>
        </dialog>
      </div>
    </ResearchShellTools.Provider>
  );
}
