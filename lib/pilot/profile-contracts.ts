import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);
const key = text(100).regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/);
const category = z.enum([
  "identity",
  "offers",
  "customers",
  "market",
  "economics",
  "goals",
  "operations",
  "brand",
  "journey",
]);
export const businessProfileSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    id: key,
    asOf: z.iso.date(),
    business: z.strictObject({
      name: text(160),
      slug: key,
      description: text(4000),
      industry: text(160),
      websiteUrl: z.url().max(2000),
    }),
    sources: z
      .array(
        z.strictObject({
          id: key,
          title: text(300),
          locator: text(2000),
          summary: text(4000),
          recordedAt: z.iso.date(),
          version: text(120),
          permittedUse: text(1000),
        }),
      )
      .min(1)
      .max(30),
    facts: z
      .array(
        z.strictObject({
          key,
          category,
          label: text(160),
          statement: text(4000),
          sourceId: key,
          verification: text(300),
          limitation: text(1000),
        }),
      )
      .max(60),
    hypotheses: z
      .array(
        z.strictObject({
          key,
          category,
          label: text(160),
          statement: text(4000),
          sourceId: key,
          rationale: text(4000),
          verificationPlan: text(4000),
        }),
      )
      .max(30),
    unknowns: z
      .array(
        z.strictObject({
          category,
          question: text(2000),
          whyItMatters: text(2000),
          evidenceNeeded: text(2000),
          blocking: z.boolean(),
        }),
      )
      .max(40),
    directives: z
      .array(
        z.strictObject({
          type: z.enum([
            "OBJECTIVE",
            "CONSTRAINT",
            "PREFERENCE",
            "PROHIBITION",
            "BUDGET_POLICY",
            "APPROVAL_POLICY",
          ]),
          statement: text(4000),
        }),
      )
      .max(20),
    session: z.strictObject({
      title: text(160),
      question: text(2000),
      successCriteria: text(4000),
    }),
  })
  .superRefine((profile, ctx) => {
    const sources = new Set(profile.sources.map((s) => s.id));
    if (sources.size !== profile.sources.length)
      ctx.addIssue({ code: "custom", message: "Source IDs must be unique." });
    for (const record of [...profile.facts, ...profile.hypotheses]) {
      if (!sources.has(record.sourceId))
        ctx.addIssue({ code: "custom", message: `Missing source for ${record.key}.` });
    }
    const keys = [...profile.facts, ...profile.hypotheses].map((r) => r.key);
    if (new Set(keys).size !== keys.length)
      ctx.addIssue({ code: "custom", message: "Record keys must be unique." });
  });
export type BusinessProfile = z.infer<typeof businessProfileSchema>;
export const profileImportReceiptSchema = z.object({
  businessId: z.uuid(),
  sessionId: z.uuid(),
  replayed: z.boolean(),
});

export const sessionBriefSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  question: z.string(),
  summary: z.string(),
  created_at: z.string(),
});
export type SessionBrief = z.infer<typeof sessionBriefSchema>;
