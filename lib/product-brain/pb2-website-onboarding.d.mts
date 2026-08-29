export interface WebsiteAuthorization {
  readonly authorization_id: string;
  readonly tenant_id: string;
  readonly business_id: string;
  readonly canonical_url: string;
  readonly canonical_origin: string;
  readonly authorized_by: string;
  readonly authorized_at: string;
  readonly robots_allowed: boolean;
  readonly robots_checked_at: string;
  readonly terms_acknowledged: boolean;
  readonly allowed_paths: readonly string[];
  readonly max_pages: number;
  readonly max_bytes: number;
  readonly timeout_ms: number;
  readonly max_redirects: number;
}

export function createWebsiteAuthorization(input: {
  readonly tenantId: string;
  readonly businessId: string;
  readonly canonicalUrl: string;
  readonly authorizedBy: string;
  readonly authorizedAt: string;
  readonly robotsAllowed: boolean;
  readonly robotsCheckedAt: string;
  readonly termsAcknowledged: boolean;
  readonly allowedPaths?: readonly string[];
  readonly maxPages?: number;
  readonly maxBytes?: number;
  readonly timeoutMs?: number;
  readonly maxRedirects?: number;
}): WebsiteAuthorization;

export function fetchAuthorizedWebsite(input: {
  readonly authorization: WebsiteAuthorization;
  readonly fetchImpl?: unknown;
  readonly resolveHost?: unknown;
  readonly now?: Date | string | (() => Date | string);
  readonly resourceKind?: "HTML" | "SITEMAP_XML";
}): Promise<{
  readonly html: string;
  readonly final_url: string;
  readonly fetched_at: string;
  readonly redirect_chain: readonly Readonly<Record<string, unknown>>[];
}>;
