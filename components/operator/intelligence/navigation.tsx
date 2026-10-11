"use client";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import {
  workspaceAreas,
  workspaceDestinationHref,
  type WorkspaceArea,
} from "@/lib/operator/workspace-navigation";
import { Icon } from "./primitives";

export function WorkspaceNavigation({
  active,
  businessId,
  cycle,
  onNavigate,
}: {
  active: string;
  businessId?: string;
  cycle?: string;
  onNavigate: () => void;
}) {
  const activeArea = workspaceAreas.find((area) =>
    area.items.some((item) => item.id === active),
  )!.id;
  const [expanded, setExpanded] = useState<WorkspaceArea | null>(activeArea);
  const navigationId = useId();
  useEffect(() => {
    queueMicrotask(() => setExpanded(activeArea));
  }, [activeArea]);
  return (
    <nav className="ws-area-navigation" aria-label="Workspace areas">
      {workspaceAreas.map((area) => (
        <section key={area.id} className="ws-area" data-active={area.id === activeArea}>
          <button
            className="ws-area-button"
            aria-expanded={expanded === area.id}
            aria-controls={`${navigationId}-${area.id}`}
            onClick={() => setExpanded((current) => (current === area.id ? null : area.id))}
          >
            <Icon name={area.icon} />
            <span>
              <strong>{area.label}</strong>
              <small>{area.description}</small>
            </span>
            <Icon name="down" />
          </button>
          {expanded === area.id && (
            <div id={`${navigationId}-${area.id}`} className="ws-area-links">
              {area.items.map((item) => (
                <Link
                  key={item.id}
                  href={workspaceDestinationHref(item, businessId, cycle)}
                  aria-current={active === item.id ? "page" : undefined}
                  onClick={onNavigate}
                >
                  <span>{item.label}</span>
                  {active === item.id && <i aria-hidden="true" />}
                </Link>
              ))}
            </div>
          )}
        </section>
      ))}
    </nav>
  );
}
