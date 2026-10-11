"use client";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { businessSections, type BusinessSection } from "@/lib/operator/business-sections";

export type CabinetRecord = {
  id: string;
  section: BusinessSection;
  title: string;
  summary: string;
  draft: boolean;
  statusLabel?: string;
};

// Match the physical cabinet, read left to right across each drawer row.
const drawerOrder: BusinessSection[] = [
  "customers",
  "offers",
  "market",
  "economics",
  "goals",
  "operations",
  "brand",
  "journey",
];
export type CabinetProps = {
  selected: BusinessSection | null;
  records: CabinetRecord[];
  onSection: (section: BusinessSection) => void;
  onRecord: (id: string) => void;
};

function CabinetPoster({ failed = false }: { failed?: boolean }) {
  return (
    <div className="bc-poster">
      <Image
        src="/models/business-cabinet.png"
        alt="Business cabinet with labelled section drawers"
        fill
        loading="eager"
        sizes="(max-width: 650px) 100vw, (max-width: 1100px) 42vw, 540px"
      />
      {failed ? <span>Choose a section to continue</span> : <span>Opening your cabinet…</span>}
    </div>
  );
}

class ModelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <CabinetPoster failed /> : this.props.children;
  }
}

const CabinetScene = dynamic(() => import("./cabinet-scene"), {
  ssr: false,
  loading: () => <CabinetPoster />,
});

export function BusinessCabinet(
  props: CabinetProps & {
    sectionCounts: Partial<Record<BusinessSection, number>>;
    onNavigate: () => void;
    basePath: string;
    sourceHref: string;
    storageNotice: string;
  },
) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [hovered, setHovered] = useState<BusinessSection | null>(null);
  const onReady = useCallback(() => setReady(true), []);
  const visibleRecords = props.records.filter((r) => r.section === props.selected);
  const selectedLabel = businessSections.find((s) => s.id === props.selected)?.label;
  useEffect(() => {
    const el = container.current;
    if (!el) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReduceMotion(media.matches);
    updateMotion();
    media.addEventListener("change", updateMotion);
    let visible = false;
    const update = () => setActive(visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return (
    <section
      className="bc-cabinet"
      data-expanded={expanded}
      aria-label="Interactive business cabinet"
    >
      <header>
        <div className="bc-heading">
          <span>Your business cabinet</span>
          <span className="bc-desktop-hint">Choose a drawer or a section</span>
        </div>
        <Link
          className="bc-overview-link"
          href={`${props.basePath}?section=summary`}
          scroll={false}
          onClick={props.onNavigate}
          aria-current={props.selected === "summary" ? "page" : undefined}
        >
          Business overview <span aria-hidden="true">↗</span>
        </Link>
        <button
          className="bc-mobile-toggle"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          aria-controls="business-cabinet-stage"
        >
          {expanded ? "Close 3D" : "Explore 3D"}
        </button>
      </header>
      <div className="bc-body">
        <div id="business-cabinet-stage" className="bc-stage">
          <div className="bc-viewport" ref={container} data-ready={ready} data-active={active}>
            <ModelBoundary>
              {ready || active ? (
                <CabinetScene
                  {...props}
                  active={active}
                  reduceMotion={reduceMotion}
                  onReady={onReady}
                  hovered={hovered}
                  onHover={setHovered}
                />
              ) : (
                <CabinetPoster />
              )}
            </ModelBoundary>
          </div>
        </div>
        <div className="bc-directory">
          <nav className="bc-sections" aria-label="Business sections">
            {drawerOrder.map((id) => {
              const section = businessSections.find((s) => s.id === id)!;
              const count = props.sectionCounts[id] ?? 0;
              const current = props.selected === id;
              return (
                <Link
                  key={id}
                  href={`${props.basePath}?section=${id}`}
                  scroll={false}
                  onClick={() => {
                    setHovered(null);
                    props.onNavigate();
                  }}
                  onPointerEnter={() => setHovered(id)}
                  onPointerLeave={() => setHovered(null)}
                  onFocus={() => setHovered(id)}
                  onBlur={() => setHovered(null)}
                  aria-current={current ? "page" : undefined}
                  data-highlighted={hovered === id}
                >
                  <span className="bc-section-name">{section.label}</span>
                  <span className="bc-section-count">
                    {count} {count === 1 ? "record" : "records"}
                  </span>
                  <span className="bc-section-open">
                    {current ? "Open" : <span aria-hidden="true">↗</span>}
                  </span>
                </Link>
              );
            })}
          </nav>
          <div className="bc-record-preview" aria-live="polite">
            {props.selected && props.selected !== "summary" ? (
              visibleRecords.length ? (
                <>
                  <span className="bc-record-caption">In {selectedLabel}</span>
                  {visibleRecords.slice(0, 3).map((record) => (
                    <button key={record.id} onClick={() => props.onRecord(record.id)}>
                      <span>
                        <strong>{record.title}</strong>
                        <small>
                          {record.statusLabel ?? (record.draft ? "Local draft" : record.summary)}
                        </small>
                      </span>
                      <span aria-hidden="true">↗</span>
                    </button>
                  ))}
                  {visibleRecords.length > 3 ? (
                    <button onClick={() => props.onSection(props.selected!)}>
                      View all {visibleRecords.length} records ↗
                    </button>
                  ) : null}
                </>
              ) : (
                <>
                  <strong>Ready for your information</strong>
                  <span>No supplied details yet. Add them in this section.</span>
                </>
              )
            ) : (
              <>
                <span>Select a section to view its records.</span>
              </>
            )}
          </div>
        </div>
      </div>
      <footer className="bc-footer">
        <span>{props.storageNotice}</span>
        <Link href={props.sourceHref}>
          Source library <span aria-hidden="true">↗</span>
        </Link>
      </footer>
    </section>
  );
}
