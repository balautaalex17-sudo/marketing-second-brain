import type { WebsiteAuthorization } from "../pb2-website-onboarding.mjs";

export const PRODUCT_BRAIN_V011_WEBSITE_MAX_PAGES: 25;
export const PRODUCT_BRAIN_V011_WEBSITE_DEFAULT_MAX_PAGES: 15;

export function discoverWebsitePages(input: {
  readonly authorization: WebsiteAuthorization;
  readonly homepageHtml?: string;
  readonly sitemapXml?: string;
  readonly additionalUrls?: readonly string[];
  readonly maxPages?: number;
}): readonly {
  readonly url: string;
  readonly page_class: string;
  readonly priority: number;
  readonly discovery_source: string;
}[];

export function extractWebsiteStagingCandidates(input: {
  readonly authorization: WebsiteAuthorization;
  readonly html: string;
  readonly finalUrl: string;
  readonly sourceVersion: Readonly<Record<string, unknown>>;
  readonly ingestionRunId: string;
  readonly fetchedAt: string;
}): {
  readonly extraction_risk_flags: readonly string[];
  readonly candidates: readonly Readonly<Record<string, unknown>>[];
};

export interface WebsiteIngestionResult {
  readonly ingestion_run_id: string;
  readonly tenant_id: string;
  readonly business_id: string;
  readonly status: "STAGING_ONLY";
  readonly max_pages: number;
  readonly pages: readonly Readonly<Record<string, unknown>>[];
  readonly source_versions: readonly {
    readonly source_version_id: string;
    readonly canonical_locator: string;
    readonly created_at: string;
    readonly content_hash: string;
    readonly parser_version: string;
    readonly body_stored: false;
    readonly raw_html_retained: false;
  }[];
  readonly candidates: readonly {
    readonly candidate_id: string;
    readonly source_version_id: string;
    readonly candidate_kind: string;
    readonly value: string;
    readonly state: "OBSERVATION" | "HYPOTHESIS" | "UNKNOWN";
    readonly source_locator: string;
    readonly page_class: string;
  }[];
  readonly extraction_risk_flags: readonly string[];
  readonly no_authoritative_writes: true;
  readonly raw_html_retained: false;
}

export function ingestProductWebsite(input: {
  readonly authorization: WebsiteAuthorization;
  readonly maxPages?: number;
  readonly sitemapUrl?: string;
  readonly additionalUrls?: readonly string[];
  readonly previousSourceVersions?: readonly Readonly<Record<string, unknown>>[];
  readonly ingestionRunId: string;
  readonly now?: Date | string | (() => Date | string);
}): Promise<WebsiteIngestionResult>;
