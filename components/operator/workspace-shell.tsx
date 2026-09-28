"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { OperatorIcon } from "./operator-icon";
import type { OperatorBusiness } from "@/lib/operator/contracts";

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
    pathname.startsWith("/preview/research");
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const menuButton = useRef<HTMLButtonElement>(null);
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
  const isWorkspace =
    intelligencePreview ||
    (!demo &&
      !unconnected &&
      Boolean(selected) &&
      (pathname === `${base}/brief` ||
        pathname === `${base}/memory` ||
        pathname === `${base}/execution` ||
        pathname === `${base}/strategy` ||
        pathname === `${base}/research`));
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
  const destinations =
    selected || unconnected || previewShell
      ? [
          ...workspaceNavigation,
          ["Review inbox", "/reviews"],
          ["Diagnosis", "/diagnosis"],
          ["Campaign review", "/execution?view=campaigns"],
        ]
      : [["Businesses", ""]];
  function closeSearch() {
    searchDialog.current?.close();
    searchButton.current?.focus();
  }
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && menuOpen) {
        setMenuOpen(false);
        menuButton.current?.focus();
      }
      if (!isWorkspace && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchDialog.current?.showModal();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [menuOpen, isWorkspace]);
  return (
    <div
      className={`op-shell ${isWorkspace ? "op-shell-brief" : ""}`}
      data-page={active.toLowerCase().replaceAll(" ", "-")}
    >
      <a className="op-skip" href="#operator-main">
        Skip to content
      </a>
      <header className="op-topbar">
        <Link
          className="op-brand"
          href={unconnected ? "/workspace" : demo ? "/demo/fieldwork" : "/app/businesses"}
          aria-label="Operator Desk home"
        >
          <span className="op-brand-symbol" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>
            Operator<span className="op-brand-desk">Desk</span>
          </span>
        </Link>
        <nav
          id="operator-navigation"
          aria-label="Main navigation"
          className={`op-topnav ${menuOpen ? "op-nav-open" : ""}`}
        >
          {(selected || unconnected || previewShell
            ? workspaceNavigation
            : [["Businesses", ""]]
          ).map(([label, suffix]) => (
            <Link
              key={label}
              href={base + suffix}
              aria-current={active === label ? "page" : undefined}
              onClick={() => setMenuOpen(false)}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="op-topbar-actions">
          <button
            ref={searchButton}
            className="op-icon-button"
            type="button"
            aria-label="Search workspace"
            title={isWorkspace ? "Search workspace pages" : "Search workspace (Ctrl+K)"}
            onClick={() => {
              setSearch("");
              searchDialog.current?.showModal();
            }}
          >
            <OperatorIcon name="search" />
          </button>
          <details className="op-account">
            <summary aria-label="Account and business">
              <span className="op-avatar">
                {unconnected ? (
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
          <button
            ref={menuButton}
            type="button"
            className="op-menu-button"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
            aria-controls="operator-navigation"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <OperatorIcon name={menuOpen ? "close" : "menu"} />
          </button>
        </div>
      </header>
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
        <main
          id="operator-main"
          className={`op-main ${isWorkspace ? "unified-workspace" : ""}`}
          tabIndex={-1}
        >
          {children}
        </main>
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
      <dialog
        ref={searchDialog}
        className="op-search-dialog"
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
              <Link key={label} href={base + suffix} onClick={closeSearch}>
                {label}
                <OperatorIcon name="arrow" />
              </Link>
            ))}
          {destinations.every(([label]) => !label.toLowerCase().includes(search.toLowerCase())) ? (
            <p>No pages found. Try “Data” or “Reviews”.</p>
          ) : null}
        </div>
        <div className="op-search-hint">
          Search workspace pages <kbd>Esc to close</kbd>
        </div>
      </dialog>
    </div>
  );
}
