import { z } from "zod";

import { isValidTenantSlug, normalizeTenantSlug } from "@/lib/tenancy/slug";

export const tenantOnboardingSchema = z.object({
  name: z.string().trim().min(1, "Enter a business name.").max(120),
  slug: z
    .string()
    .trim()
    .min(1, "Enter a workspace URL.")
    .max(120)
    .transform(normalizeTenantSlug)
    .refine(isValidTenantSlug, "Use lowercase letters, numbers, and single hyphens."),
});

export type TenantOnboardingInput = z.infer<typeof tenantOnboardingSchema>;
