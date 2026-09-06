import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { OperatorIcon } from "./operator-icon";

export function BusinessProfile({
  active,
  children,
}: {
  active: "business" | "settings";
  children: ReactNode;
}) {
  return (
    <section className="op-profile">
      <div className="op-profile-cover" aria-hidden="true">
        <Image src="/fieldwork/workspace-cover.svg" alt="" fill unoptimized sizes="100vw" />
      </div>
      <header className="op-profile-header">
        <div className="op-profile-identity">
          <div className="op-profile-logo" aria-hidden="true">
            f.
          </div>
          <div>
            <h2>Fieldwork</h2>
            <p>Considered essentials for a focused workday.</p>
          </div>
        </div>
        <span className="op-profile-type">
          <OperatorIcon name="business" />
          Physical products
        </span>
      </header>
      <nav className="op-profile-tabs" aria-label="Business profile">
        <Link
          href="/demo/fieldwork/brief"
          aria-current={active === "business" ? "page" : undefined}
        >
          Business profile
        </Link>
        <Link
          href="/demo/fieldwork/settings"
          aria-current={active === "settings" ? "page" : undefined}
        >
          Workspace settings
        </Link>
      </nav>
      <div className="op-profile-body">{children}</div>
    </section>
  );
}
export function ProfileRow({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="op-profile-row">
      <div>
        <h3>{title}</h3>
        {description ? <p>{description}</p> : null}
      </div>
      <div className="op-profile-value">{children}</div>
    </section>
  );
}
