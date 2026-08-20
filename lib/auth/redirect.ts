const redirectOrigin = "https://marketing-second-brain.invalid";
const unsafeRedirectCharacter = /[\\\u0000-\u001f\u007f]/;

export function safeRedirectPath(value: string | null | undefined, fallback: string): string {
  if (
    !value ||
    value !== value.trim() ||
    unsafeRedirectCharacter.test(value) ||
    !value.startsWith("/") ||
    value.startsWith("//")
  ) {
    return fallback;
  }

  try {
    const resolved = new URL(value, redirectOrigin);
    if (resolved.origin !== redirectOrigin) return fallback;

    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return fallback;
  }
}
