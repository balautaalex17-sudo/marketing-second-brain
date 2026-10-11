/** Small outline glyphs matching the supplied sidebar, with Lucide's 24px grid. */
export function MarketReferenceIcon({ kind }: { kind: "research" | "evidence" | "investigation" }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === "research" ? (
        <>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <circle cx="10.5" cy="10.5" r="3.5" />
          <path d="m13 13 4 4" />
        </>
      ) : kind === "evidence" ? (
        <>
          <rect x="3" y="3" width="18" height="18" rx="1" />
          <path d="m12 7 5 5-5 5-5-5Z" />
        </>
      ) : (
        <>
          <path d="M8 8V6a4 4 0 0 1 8 0v2M6 8h12l2 12H4Z" />
          <circle cx="12" cy="12" r="1" />
          <path d="M12 13v3" />
        </>
      )}
    </svg>
  );
}
