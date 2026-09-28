import type { TenantRole } from "@/lib/tenancy/roles";

export type IntegrationState =
  "INTEGRATED" | "READ_ONLY" | "SIMULATION_ONLY" | "BLOCKED_BY_BACKEND" | "NOT_IMPLEMENTED";
export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info";
export interface EvidenceReference {
  id: string;
  title: string;
  kind: "Confirmed fact" | "Assumption" | "Unknown" | "Source" | "Measurement";
  excerpt: string;
  source: string;
  sourceUrl?: string;
  recordedAt?: string;
  limitation?: string;
  technical?: Readonly<Record<string, unknown>>;
}
export interface OperatorBusiness {
  id: string;
  name: string;
  description: string | null;
  industry?: string | null;
}
export interface OperatorAction {
  label: string;
  href: string;
  reason?: string;
}
export interface BusinessOverviewVM {
  reconciliation?: {
    gross: number;
    refunds: number;
    net: number;
    orders: number;
    refundedOrders: number;
    currency: string;
    period: string;
    evidenceId: string;
  };
  business: OperatorBusiness;
  role: TenantRole;
  generatedAt: string;
  integration: IntegrationState;
  synthetic: boolean;
  brief: string;
  nextAction: OperatorAction;
  reviewItems: {
    id: string;
    title: string;
    detail: string;
    href: string;
    tone: StatusTone;
    status: string;
  }[];
  facts: number | null;
  assumptions: number | null;
  unknowns: number | null;
  metrics: { label: string; value: string | null; detail: string; evidenceId?: string }[];
  dataStatus: string;
  dataDetail: string;
  changes: { id: string; title: string; detail: string; href: string }[];
  limitations: string[];
  evidence: EvidenceReference[];
}

export function humanize(value: string): string {
  const text = value.replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatDate(value: string | undefined): string {
  if (!value || !Number.isFinite(Date.parse(value))) return "Date unavailable";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}
