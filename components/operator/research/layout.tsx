"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { researchNavigationViews } from "@/lib/operator/workspace-navigation";
import { useContext, type CSSProperties, type ReactNode } from "react";
import {
  ChevronRight,
  ChevronDown,
  FileText,
  FlaskConical,
  Layers3,
  Search,
  Settings2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ResearchShellTools } from "./shell-tools";
import { useResearchUrl } from "./url-state";

type ResearchLayoutProps = {
  businessName: string;
  businessId: string;
  sample: boolean;
  navigation: ReactNode;
  viewLabel: string;
  light?: boolean;
  marketView?: boolean;
  activeView: string;
  areaLabel?: string;
  simpleNavigation?: readonly (readonly [string, string])[];
  contextualTools?: boolean;
  children: ReactNode;
};

export function ResearchLayout(props: ResearchLayoutProps) {
  return (
    <TooltipProvider>
      <SidebarProvider
        className={`research-design-scope rd-app-shell${props.light ? " rd-market-theme" : ""}${props.marketView ? " rd-market-view" : ""}${props.marketView && ["market", "competitors", "gaps"].includes(props.activeView) ? " rd-research-browser" : ""}${props.marketView && props.activeView === "market" ? " rd-market-reference" : ""}${props.marketView && props.activeView === "competitors" ? " rd-competitor-reference" : ""}${props.activeView === "gaps" ? " rd-gaps-view" : ""}`}
        style={
          {
            "--sidebar-width":
              props.marketView && ["market", "competitors", "gaps"].includes(props.activeView)
                ? "196px"
                : "208px",
            "--sidebar-width-icon": "48px",
          } as CSSProperties
        }
      >
        <ResearchFrame {...props} />
      </SidebarProvider>
    </TooltipProvider>
  );
}

function ResearchFrame({
  businessName,
  businessId,
  sample,
  viewLabel,
  light,
  marketView,
  activeView,
  areaLabel = "Research",
  simpleNavigation,
  contextualTools = false,
  children,
}: ResearchLayoutProps) {
  const tools = useContext(ResearchShellTools);
  const marketReference = marketView && activeView === "market";
  const competitorReference = marketView && activeView === "competitors";
  const researchBrowser = marketReference || competitorReference || activeView === "gaps";
  const { params } = useResearchUrl();
  const pathname = usePathname();
  const inResearch = pathname.includes("/research");
  const { setOpenMobile, isMobile } = useSidebar();
  const base = sample ? "/preview" : `/app/businesses/${businessId}`;
  const business = simpleNavigation?.[0]?.[1] || (sample ? "/preview/overview" : `${base}/brief`);
  const researchHref = (tab: string) =>
    `${base}/research?${new URLSearchParams({
      tab,
      area: "research",
      ...(params.get("cycle") ? { cycle: params.get("cycle")! } : {}),
      ...(params.get("run") ? { run: params.get("run")! } : {}),
    })}`;
  const researchMenu = (
    <details className="mw-research-group" open>
      <summary>
        <FlaskConical size={14} />
        <span>Research</span>
        <ChevronDown size={12} />
      </summary>
      <nav aria-label="Research views">
        {researchNavigationViews.map(({ id, label }) => (
          <Link
            key={id}
            href={researchHref(id)}
            aria-current={
              inResearch && (activeView === id || (id === "market" && activeView === "customers"))
                ? "page"
                : undefined
            }
          >
            {id === "market" ? <FileText size={14} /> : <Layers3 size={14} />}
            <span>{label}</span>
          </Link>
        ))}
        {activeView === "gaps" && (
          <Link
            href={`${base}/${sample ? "intelligence" : "memory"}?section=gaps`}
            aria-current="page"
          >
            <Layers3 size={14} />
            <span>Gaps</span>
          </Link>
        )}
      </nav>
    </details>
  );
  const lightRail = (
    <div
      className="rd-rail mw-reference-rail"
      onClickCapture={(event) => {
        if (isMobile && (event.target as HTMLElement).closest('[aria-label="Search workspace"]')) {
          event.preventDefault();
          event.stopPropagation();
          setOpenMobile(false);
          requestAnimationFrame(() => window.dispatchEvent(new Event("workspace-search")));
        }
      }}
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a")) setOpenMobile(false);
      }}
    >
      {isMobile && (
        <Button
          variant="ghost"
          className="rd-navigation-close"
          aria-label="Close navigation"
          onClick={() => setOpenMobile(false)}
        >
          <X size={18} />
        </Button>
      )}
      <Link className="rd-rail-brand" href={business}>
        <span className="rd-brand-mark" aria-hidden="true">
          S
        </span>
        <span>Second Brain</span>
      </Link>
      <nav className="mw-primary-navigation" aria-label="Workspace pages">
        {researchMenu}
      </nav>
      <footer className="rd-rail-footer mw-reference-footer">
        {researchBrowser ? (
          <>
            <Button
              variant="ghost"
              className="mf-sidebar-search"
              aria-label="Search workspace"
              onClick={() => {
                setOpenMobile(false);
                requestAnimationFrame(() => window.dispatchEvent(new Event("workspace-search")));
              }}
            >
              <Search size={16} />
              <span>Search</span>
            </Button>
          </>
        ) : (
          <>
            {contextualTools && (
              <Button
                variant="ghost"
                className="app-workspace-tools"
                onClick={() => {
                  setOpenMobile(false);
                  requestAnimationFrame(() => window.dispatchEvent(new Event("workspace-tools")));
                }}
              >
                <Settings2 size={14} /> Workspace tools
              </Button>
            )}
            <div className="mw-shell-tools">
              {tools}
              <span className="mw-account-label">{businessName}</span>
            </div>
          </>
        )}
      </footer>
    </div>
  );
  const rail = (
    <div
      className="rd-rail"
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("a")) setOpenMobile(false);
      }}
    >
      {isMobile && (
        <Button
          variant="ghost"
          className="rd-navigation-close"
          aria-label="Close navigation"
          onClick={() => setOpenMobile(false)}
        >
          <X size={18} />
        </Button>
      )}
      <Link className="rd-rail-brand" href={business}>
        <span className="rd-brand-mark" aria-hidden="true">
          <Layers3 size={18} />
        </span>
        <span>Second Brain</span>
      </Link>
      <Link className="rd-business-link" href={business}>
        <span className="rd-business-monogram" aria-hidden="true">
          {businessName.slice(0, 1)}
        </span>
        <span>
          <strong>{businessName}</strong>
          <small>{sample ? "Sample workspace" : "Business workspace"}</small>
        </span>
        <ChevronRight size={14} />
      </Link>
      <nav className="mw-primary-navigation" aria-label="Workspace pages">
        {researchMenu}
      </nav>
      <div className="rd-rail-footer">
        <p>{sample ? "Illustrative data · no live research" : "Evidence informs decisions"}</p>
      </div>
    </div>
  );
  return (
    <>
      <Sidebar
        variant={light ? "sidebar" : "inset"}
        collapsible="icon"
        className={`research-design-scope rd-sidebar-container${light ? " rd-market-theme" : ""}`}
        aria-label="Workspace navigation"
      >
        {light ? lightRail : rail}
      </Sidebar>
      <SidebarInset className="rd-app-main">
        <header className="rd-app-header">
          <div className="rd-app-breadcrumb">
            <SidebarTrigger className="rd-sidebar-trigger" aria-label="Toggle navigation" />
            {!light && (
              <>
                <span className="rd-header-divider" />
                <Link href={business}>Workspace</Link>
                <ChevronRight size={13} />
              </>
            )}
            <span>{areaLabel}</span>
            {researchBrowser ? (
              <nav className="rd-research-tabs" aria-label="Research tabs">
                {researchNavigationViews.map(({ id, label }) => (
                  <Link
                    key={id}
                    href={researchHref(id)}
                    aria-current={activeView === id ? "page" : undefined}
                  >
                    {label}
                  </Link>
                ))}
                {activeView === "gaps" && (
                  <Link
                    href={`${base}/${sample ? "intelligence" : "memory"}?section=gaps`}
                    aria-current="page"
                  >
                    Gaps
                  </Link>
                )}
              </nav>
            ) : (
              viewLabel !== areaLabel && (
                <>
                  <ChevronRight size={13} />
                  <strong>{viewLabel}</strong>
                </>
              )
            )}
          </div>
          {!light && tools}
        </header>
        <div className="in-content rd-canvas">{children}</div>
      </SidebarInset>
    </>
  );
}
