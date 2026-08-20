const disallowedSlugCharacters = /[^a-z0-9]+/g;

export function normalizeTenantSlug(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(disallowedSlugCharacters, "-")
    .replace(/^-+|-+$/g, "");
}

export function isValidTenantSlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 80;
}
