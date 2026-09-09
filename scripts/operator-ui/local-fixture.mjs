import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, writeFile, access } from "node:fs/promises";
import { constants as fsConstants } from "node:fs";
import path from "node:path";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const root = process.cwd();
const stateDir = path.join(root, ".operator-ui");
const statePath = path.join(stateDir, "local-fixture.json");
const envPath = path.join(root, ".env.local");

function localStatus() {
  const bin = path.join(root, "node_modules", "supabase", "dist", "supabase.js");
  const raw = execFileSync(process.execPath, [bin, "status", "-o", "json"], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const start = raw.indexOf("{");
  if (start < 0) throw new Error("Supabase status did not return JSON.");
  return JSON.parse(raw.slice(start));
}

function assertLoopback(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== "http:" || !["127.0.0.1", "localhost", "::1"].includes(parsed.hostname)) {
    throw new Error(`Refusing non-loopback Supabase URL: ${url}`);
  }
}

async function must(result, label) {
  if (result.error) throw new Error(`${label}: ${result.error.message}`);
  return result.data;
}

function hash(value) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function sqlText(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function dbQuery(sql) {
  const output = execFileSync(
    "docker.exe",
    [
      "exec",
      "supabase_db_marketing-second-brain",
      "psql",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "-At",
      "-q",
      "-v",
      "ON_ERROR_STOP=1",
      "-c",
      sql,
    ],
    { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  return output.trim();
}

const status = localStatus();
const apiUrl = status.API_URL;
assertLoopback(apiUrl);
if (apiUrl !== "http://127.0.0.1:54321")
  throw new Error(`Unexpected local Supabase API URL: ${apiUrl}`);
if (!status.SERVICE_ROLE_KEY || !status.ANON_KEY)
  throw new Error("Supabase status did not expose local keys.");

const admin = createClient(apiUrl, status.SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const password = "FieldworkFixture-2026!";
const users = [
  ["owner", "owner@fieldwork.local"],
  ["admin", "admin@fieldwork.local"],
  ["editor", "editor@fieldwork.local"],
  ["viewer", "viewer@fieldwork.local"],
  ["revoked", "revoked@fieldwork.local"],
];

async function findUser(email) {
  for (let page = 1; page <= 20; page += 1) {
    const listed = await must(
      await admin.auth.admin.listUsers({ page, perPage: 100 }),
      "list local auth users",
    );
    const found = listed.users.find((user) => user.email?.toLowerCase() === email);
    if (found) return found;
    if (listed.users.length < 100) return null;
  }
  throw new Error("Could not find synthetic auth user after 2,000 users.");
}

const userIds = {};
for (const [role, email] of users) {
  let user = await findUser(email);
  if (!user)
    user = (
      await must(
        await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { display_name: `Fieldwork ${role}` },
        }),
        `create ${role} user`,
      )
    ).user;
  else
    await must(
      await admin.auth.admin.updateUserById(user.id, {
        password,
        email_confirm: true,
        user_metadata: { display_name: `Fieldwork ${role}` },
      }),
      `refresh ${role} user`,
    );
  userIds[role] = user.id;
}

const tenantSlug = "fieldwork-local-fixture";
const tenantId =
  dbQuery(`select id from public.tenants where slug = ${sqlText(tenantSlug)} limit 1`) ||
  "91000000-0000-4000-8000-000000000010";
if (!dbQuery(`select 1 from public.tenants where id = ${sqlText(tenantId)}`))
  dbQuery(
    `insert into public.tenants (id,name,slug,created_by) values (${sqlText(tenantId)},'Fieldwork (Local Fixture)',${sqlText(tenantSlug)},${sqlText(userIds.owner)})`,
  );
const businessId =
  dbQuery(
    `select id from public.businesses where tenant_id = ${sqlText(tenantId)} and slug = 'fieldwork' limit 1`,
  ) || "92000000-0000-4000-8000-000000000010";
if (!dbQuery(`select 1 from public.businesses where id = ${sqlText(businessId)}`))
  dbQuery(
    `insert into public.businesses (id,tenant_id,name,slug,description,industry,website_url,created_by) values (${sqlText(businessId)},${sqlText(tenantId)},'Fieldwork','fieldwork','Reusable desk kits for focused work.','physical_product','https://fieldwork.example',${sqlText(userIds.owner)})`,
  );
const tenant = { id: tenantId };
const business = { id: businessId };
const roleSql = users
  .map(
    ([role]) =>
      `(${sqlText(tenantId)},${sqlText(userIds[role])},${sqlText(role === "revoked" ? "viewer" : role)})`,
  )
  .join(",");
dbQuery(
  `insert into public.tenant_memberships (tenant_id,user_id,role) values ${roleSql} on conflict (tenant_id,user_id) do update set role=excluded.role`,
);
dbQuery(
  `insert into public.business_memberships (tenant_id,business_id,user_id,role) values (${sqlText(tenantId)},${sqlText(businessId)},${sqlText(userIds.owner)},'owner'),(${sqlText(tenantId)},${sqlText(businessId)},${sqlText(userIds.admin)},'admin'),(${sqlText(tenantId)},${sqlText(businessId)},${sqlText(userIds.editor)},'editor'),(${sqlText(tenantId)},${sqlText(businessId)},${sqlText(userIds.viewer)},'viewer') on conflict (business_id,user_id) do update set role=excluded.role`,
);
dbQuery(
  `delete from public.business_memberships where tenant_id=${sqlText(tenantId)} and business_id=${sqlText(businessId)} and user_id=${sqlText(userIds.revoked)}`,
);

const entityId = "93000000-0000-4000-8000-000000000010";
dbQuery(
  `insert into public.business_entities (id,tenant_id,business_id,entity_type,canonical_key,name,aliases,created_by,updated_by) values (${sqlText(entityId)},${sqlText(tenantId)},${sqlText(businessId)},'PRODUCT','flagship-desk-kit','Flagship Desk Kit','["desk kit","Fieldwork kit"]'::jsonb,${sqlText(userIds.owner)},${sqlText(userIds.owner)}) on conflict (tenant_id,business_id,entity_type,canonical_key) do update set name=excluded.name,aliases=excluded.aliases,updated_by=excluded.updated_by`,
);
const entity = { id: entityId };

const factRows = [
  {
    fact_key: "flagship-kit-price",
    label: "Flagship kit price",
    statement: "Fieldwork sells the flagship reusable desk kit for EUR 80.",
    value: { amount_minor: 8000, currency: "EUR", product: "flagship-desk-kit" },
    category: "PRICING",
    importance: "HIGH",
  },
  {
    fact_key: "august-2026-orders",
    label: "August 2026 orders",
    statement: "Fieldwork recorded 120 flagship kit orders during August 2026.",
    value: { orders: 120, period: "2026-08" },
    category: "SALES",
    importance: "HIGH",
  },
  {
    fact_key: "august-2026-gross-revenue",
    label: "August 2026 gross revenue",
    statement: "August 2026 gross revenue was EUR 9,600 from 120 orders at EUR 80 each.",
    value: {
      amount_minor: 960000,
      currency: "EUR",
      orders: 120,
      unit_price_minor: 8000,
      period: "2026-08",
    },
    category: "REVENUE",
    importance: "HIGH",
  },
  {
    fact_key: "august-2026-refunds",
    label: "August 2026 refunds",
    statement: "Fieldwork recorded 4 refunds of EUR 80 each during August 2026, totaling EUR 320.",
    value: {
      amount_minor: 32000,
      currency: "EUR",
      refunds: 4,
      unit_refund_minor: 8000,
      period: "2026-08",
    },
    category: "REFUNDS",
    importance: "HIGH",
  },
  {
    fact_key: "august-2026-revenue-after-refunds",
    label: "August 2026 revenue after refunds",
    statement: "August 2026 revenue after refunds was EUR 9,280.",
    value: { amount_minor: 928000, currency: "EUR", period: "2026-08", formula: "9600 - 320" },
    category: "REVENUE",
    importance: "HIGH",
  },
  {
    fact_key: "fulfillment-costs",
    label: "Fulfillment costs",
    statement:
      "Fulfillment costs for August 2026 are unknown and require manual import or confirmation.",
    value: { status: "UNKNOWN", period: "2026-08" },
    category: "UNIT_ECONOMICS",
    importance: "CRITICAL",
  },
  {
    fact_key: "GROWTH_BUSINESS_MODEL",
    label: "Growth business model",
    statement: "Fieldwork is an ecommerce business selling reusable desk kits.",
    value: { schema_version: "growth-business-model.v0.1", business_model: "ECOMMERCE" },
    category: "BUSINESS_MODEL",
    importance: "HIGH",
  },
];
for (const [index, row] of factRows.entries()) {
  const factId = `94000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
  const confidence = row.fact_key === "fulfillment-costs" ? 1 : 0.98;
  dbQuery(
    `insert into public.business_facts (id,tenant_id,business_id,category,fact_key,label,statement,value,memory_state,memory_type,review_status,evidence_quality,confidence,confidence_basis,verification_method,subject_entity_id,confirmed_at,confirmed_by,valid_from,valid_until,origin,created_by,updated_by) values (${sqlText(factId)},${sqlText(tenantId)},${sqlText(businessId)},${sqlText(row.category)},${sqlText(row.fact_key)},${sqlText(row.label)},${sqlText(row.statement)},${sqlText(JSON.stringify(row.value))}::jsonb,'FACT','BUSINESS','APPROVED','OBSERVATIONAL',${confidence},'Synthetic fixture baseline for browser verification.','MANUAL_CONFIRMATION',${sqlText(entity.id)},'2026-08-31T12:00:00Z',${sqlText(userIds.owner)},'2026-08-01T00:00:00Z','2026-09-01T00:00:00Z','MANUAL_ENTRY',${sqlText(userIds.owner)},${sqlText(userIds.owner)}) on conflict (id) do update set statement=excluded.statement,value=excluded.value,updated_by=excluded.updated_by`,
  );
}

const runId = "91000000-0000-4000-8000-000000000001";
const itemId = "92000000-0000-4000-8000-000000000001";
const candidateId = "93000000-0000-4000-8000-000000000001";
dbQuery(
  `insert into public.ingestion_runs (id,tenant_id,business_id,source_kind,status,requested_by,requested_at,completed_at,metadata) values (${sqlText(runId)},${sqlText(tenantId)},${sqlText(businessId)},'WEBSITE','SUCCEEDED',${sqlText(userIds.owner)},'2026-08-31T12:00:00Z','2026-08-31T12:05:00Z','{"synthetic":true,"fixture":"fieldwork"}'::jsonb) on conflict (id) do update set status='SUCCEEDED',metadata=excluded.metadata`,
);
dbQuery(
  `insert into public.ingestion_items (id,tenant_id,business_id,ingestion_run_id,source_url,content_hash,page_kind,fetched_at,metadata) values (${sqlText(itemId)},${sqlText(tenantId)},${sqlText(businessId)},${sqlText(runId)},'https://fieldwork.example/pricing',${sqlText(hash("fieldwork-pricing-august-2026"))},'PRICING','2026-08-31T12:04:00Z','{"synthetic":true,"fixture":"fieldwork"}'::jsonb) on conflict (id) do update set content_hash=excluded.content_hash`,
);
dbQuery(
  `insert into public.extraction_candidates (id,tenant_id,business_id,ingestion_item_id,candidate_type,payload,confidence,status,prompt_injection_flags,source_locator,content_hash,created_at) values (${sqlText(candidateId)},${sqlText(tenantId)},${sqlText(businessId)},${sqlText(itemId)},'PRODUCT_PRICE','{"product_name":"Flagship Desk Kit","amount_minor":7200,"currency":"EUR","source_date":"2026-08-31","note":"Conflicts with the confirmed EUR 80 price."}'::jsonb,0.84,'PENDING','[]'::jsonb,'pricing page / flagship desk kit price',${sqlText(hash("fieldwork-outdated-price-candidate"))},'2026-08-31T12:04:30Z') on conflict (id) do update set payload=excluded.payload,status='PENDING'`,
);

const purchaseDefinitionId = "95000000-0000-4000-8000-000000000010";
dbQuery(
  `insert into public.measurement_event_definitions (id,tenant_id,business_id,canonical_event_name,version,status,effective_from,effective_until,mapping_rule,required_fields,source_constraints,definition_hash,approved_by,approved_at,created_by) values (${sqlText(purchaseDefinitionId)},${sqlText(tenantId)},${sqlText(businessId)},'purchase.completed',1,'APPROVED','2026-08-01T00:00:00Z','2026-09-01T00:00:00Z','{"event":"purchase.completed"}'::jsonb,'["order_id","amount_minor","currency"]'::jsonb,'{"provider":"manual"}'::jsonb,${sqlText(hash({ name: "purchase.completed", version: 1 }))},${sqlText(userIds.owner)},'2026-08-31T12:00:00Z',${sqlText(userIds.owner)}) on conflict (id) do nothing`,
);
const purchaseDefinition = { id: purchaseDefinitionId };
const metrics = [
  [
    "gross_revenue",
    "REVENUE",
    ["REVENUE"],
    { description: "Positive revenue entries before refunds." },
  ],
  [
    "refund_amount",
    "REFUND_RATE",
    ["REFUND"],
    { description: "Refund entries in the reporting period." },
  ],
  [
    "net_revenue_after_refunds",
    "REVENUE",
    ["REVENUE", "REFUND"],
    { description: "Gross revenue less refunds." },
  ],
];
for (const [metric_key, kind, financial_entry_kinds, payload] of metrics) {
  const metricId = `96000000-0000-4000-8000-${String(metrics.indexOf(metrics.find(([key]) => key === metric_key)) + 1).padStart(12, "0")}`;
  dbQuery(
    `insert into public.measurement_metric_definitions (id,tenant_id,business_id,metric_key,kind,version,status,owner_id,approved_by,approved_at,effective_from,effective_until,event_names,financial_entry_kinds,included_cost_categories,reporting_currency,definition_payload,definition_hash,created_by) values (${sqlText(metricId)},${sqlText(tenantId)},${sqlText(businessId)},${sqlText(metric_key)},${sqlText(kind)},1,'APPROVED',${sqlText(userIds.owner)},${sqlText(userIds.owner)},'2026-08-31T12:00:00Z','2026-08-01T00:00:00Z','2026-09-01T00:00:00Z','["purchase.completed"]'::jsonb,${sqlText(JSON.stringify(financial_entry_kinds))}::jsonb,'[]'::jsonb,'EUR',${sqlText(JSON.stringify(payload))}::jsonb,${sqlText(hash({ metric_key, version: 1 }))},${sqlText(userIds.owner)}) on conflict (id) do nothing`,
  );
}

await mkdir(stateDir, { recursive: true });
const state = {
  fixture: "fieldwork",
  local_only: true,
  api_url: apiUrl,
  tenant_id: tenant.id,
  business_id: business.id,
  users: Object.fromEntries(
    users.map(([role, email]) => [role, { email, user_id: userIds[role], password }]),
  ),
  roles: { owner: "owner", admin: "admin", editor: "editor", viewer: "viewer", revoked: "revoked" },
  product_entity_id: entity.id,
  measurement_event_definition_id: purchaseDefinition.id,
  seeded_period: "2026-08",
  seeded_currency: "EUR",
  seeded_amounts_minor: {
    flagship_price: 8000,
    gross_revenue: 960000,
    refunds: 32000,
    revenue_after_refunds: 928000,
  },
  generated_at: new Date().toISOString(),
};
await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`, { encoding: "utf8" });
try {
  await access(envPath, fsConstants.F_OK);
} catch {
  await writeFile(
    envPath,
    `NEXT_PUBLIC_SUPABASE_URL=${apiUrl}\nNEXT_PUBLIC_SUPABASE_ANON_KEY=${status.ANON_KEY}\nSUPABASE_SERVICE_ROLE_KEY=${status.SERVICE_ROLE_KEY}\nNEXT_PUBLIC_APP_URL=http://localhost:3100\n`,
    { encoding: "utf8", flag: "wx" },
  );
}

const counts = {};
for (const [table, label] of [
  ["tenant_memberships", "tenant_memberships"],
  ["business_memberships", "business_memberships"],
  ["business_facts", "business_facts"],
  ["extraction_candidates", "extraction_candidates"],
  ["measurement_metric_definitions", "measurement_metric_definitions"],
]) {
  const scope =
    table === "tenant_memberships"
      ? `tenant_id=${sqlText(tenant.id)}`
      : `business_id=${sqlText(business.id)}`;
  counts[label] = Number(dbQuery(`select count(*) from public.${table} where ${scope}`));
}
console.log(
  JSON.stringify({
    fixture: "fieldwork",
    local_only: true,
    api_url: apiUrl,
    tenant_id: tenant.id,
    business_id: business.id,
    users: Object.fromEntries(users.map(([role]) => [role, userIds[role]])),
    active_viewer: userIds.viewer,
    revoked_member: userIds.revoked,
    counts,
    state_path: statePath,
  }),
);
