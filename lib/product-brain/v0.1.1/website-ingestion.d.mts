import type { WebsiteAuthorization } from "../pb2-website-onboarding.mjs";

export const PRODUCT_BRAIN_V011_WEBSITE_MAX_PAGES: 25;
export const PRODUCT_BRAIN_V011_WEBSITE_DEFAULT_MAX_PAGES: 15;
export const PRODUCT_BRAIN_V011_WEBSITE_PARSER_VERSION: "PB11_BOUNDED_WEBSITE_V2";
export const PRODUCT_BRAIN_V011_WEBSITE_PARSER_SHA256: string;

export type WebsiteCandidateState = "OBSERVATION" | "HYPOTHESIS" | "UNKNOWN";

export interface WebsiteDiscoveryPage {
  readonly url: string;
  readonly page_class: string;
  readonly priority: number;
  readonly discovery_source: string;
}

export interface WebsiteStagingCandidate {
  readonly candidate_id: string;
  readonly ingestion_run_id: string;
  readonly tenant_id: string;
  readonly business_id: string;
  readonly source_version_id: string;
  readonly candidate_kind: string;
  readonly value: string;
  readonly state: WebsiteCandidateState;
  readonly authority: "UNTRUSTED_STAGING";
  readonly review_status: "PENDING_REVIEW";
  readonly source_locator: string;
  readonly page_class: string;
  readonly staging_only: true;
  readonly promotion_blocked: true;
}

export interface WebsiteExtractionResult {
  readonly extraction_risk_flags: readonly string[];
  readonly candidates: readonly WebsiteStagingCandidate[];
}

export interface WebsiteSourceVersion {
  readonly source_version_id: string;
  readonly stable_id: string;
  readonly source_id: string;
  readonly tenant_id: string;
  readonly business_id: string;
  readonly canonical_locator: string;
  readonly created_at: string;
  readonly content_hash: string;
  readonly parser_version: string;
  readonly parser_sha256: string;
  readonly body_stored: false;
  readonly raw_html_retained: false;
  readonly supersedes_source_version_id: string | null;
}

export function discoverWebsitePages(input: {
  readonly authorization: WebsiteAuthorization;
  readonly homepageHtml?: string;
  readonly sitemapXml?: string;
  readonly additionalUrls?: readonly string[];
  readonly maxPages?: number;
}): readonly WebsiteDiscoveryPage[];

export function extractWebsiteStagingCandidates(input: {
  readonly authorization: WebsiteAuthorization;
  readonly html: string;
  readonly finalUrl: string;
  readonly sourceVersion: Readonly<Record<string, unknown>>;
  readonly ingestionRunId: string;
  readonly fetchedAt: string;
}): WebsiteExtractionResult;

export interface WebsiteIngestionResult {
  readonly ingestion_run_id: string;
  readonly tenant_id: string;
  readonly business_id: string;
  readonly authorization_id: string | null;
  readonly status: "STAGING_ONLY";
  readonly max_pages: number;
  readonly pages: readonly Readonly<Record<string, unknown>>[];
  readonly source_id: string;
  readonly source_versions: readonly WebsiteSourceVersion[];
  readonly supersessions: readonly {
    readonly previous_source_version_id: string;
    readonly new_source_version_id: string;
    readonly reason: "CONTENT_HASH_CHANGED" | "PARSER_VERSION_CHANGED";
  }[];
  readonly candidates: readonly WebsiteStagingCandidate[];
  readonly extraction_risk_flags: readonly string[];
  readonly facts: readonly [];
  readonly directives: readonly [];
  readonly approvals: readonly [];
  readonly rights: readonly [];
  readonly actions: readonly [];
  readonly no_authoritative_writes: true;
  readonly raw_html_retained: false;
}

export function ingestProductWebsite(input: {
  readonly authorization: WebsiteAuthorization;
  readonly fetchImpl?: unknown;
  readonly resolveHost?: unknown;
  readonly now?: Date | string | (() => Date | string);
  readonly maxPages?: number;
  readonly sitemapUrl?: string;
  readonly sitemapXml?: string;
  readonly additionalUrls?: readonly string[];
  readonly previousSourceVersions?: readonly Readonly<Record<string, unknown>>[];
  readonly ingestionRunId?: string;
}): Promise<WebsiteIngestionResult>;
