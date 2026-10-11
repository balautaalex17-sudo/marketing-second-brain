"use client";
import { usePathname, useSearchParams } from "next/navigation";

/** Native history updates retain the existing scroll container and avoid a server fetch per key. */
export function useResearchUrl() {
  const pathname = usePathname();
  const params = useSearchParams();
  const update = (values: Record<string, string | string[] | null>, push = false) => {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(values)) {
      next.delete(key);
      if (Array.isArray(value)) value.forEach((item) => next.append(key, item));
      else if (value) next.set(key, value);
    }
    window.history[push ? "pushState" : "replaceState"](null, "", `${pathname}?${next}`);
  };
  return { params, update };
}

export function rememberResearchPosition(element: HTMLElement) {
  const scroll = element.closest(".in-content");
  if (!scroll) return;
  try {
    sessionStorage.setItem(
      `research-position:${location.pathname}${location.search}`,
      String(scroll.scrollTop),
    );
  } catch {
    // Position restoration is optional when browser storage is unavailable.
  }
}
