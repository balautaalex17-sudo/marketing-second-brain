"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "../intelligence/primitives";
import { pageTitles, type DeliveryPage } from "@/lib/delivery/contracts";
const groups: { name: string; icon: string; pages: DeliveryPage[] }[] = [
  {
    name: "Execution",
    icon: "orders",
    pages: [
      "work",
      "experiments",
      "campaigns",
      "creative",
      "live",
      "review",
      "learnings",
      "decisions",
    ],
  },
];
export function DeliveryNavigation({ base, onNavigate }: { base: string; onNavigate: () => void }) {
  const path = usePathname();
  const params = useSearchParams();
  const active = path === base;
  const tab = params.get("tab") || "work";
  const [open, setOpen] = useState(
    groups.map((g) => active && g.pages.includes(tab as DeliveryPage)),
  );
  useEffect(() => {
    if (!active) return;
    queueMicrotask(() =>
      setOpen((previous) =>
        previous.map((value, i) => value || groups[i].pages.includes(tab as DeliveryPage)),
      ),
    );
  }, [active, tab]);
  return (
    <>
      {groups.map((g, i) => (
        <div key={g.name}>
          <button
            className="in-context-toggle"
            onClick={() => setOpen((v) => v.map((x, j) => (i === j ? !x : x)))}
            aria-expanded={open[i]}
          >
            <Icon name={g.icon} />
            <span>{g.name}</span>
            <Icon name="down" />
          </button>
          {open[i] && (
            <nav className="in-subnav" aria-label={g.name}>
              {g.pages.map((page) => (
                <Link
                  key={page}
                  href={`${base}?tab=${page}`}
                  aria-current={active && tab === page ? "page" : undefined}
                  onClick={onNavigate}
                >
                  {pageTitles[page]}
                </Link>
              ))}
            </nav>
          )}
        </div>
      ))}
    </>
  );
}
