import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ResearchObjectLink } from "@/components/operator/research/research-object-link";
import { researchTargetHref } from "@/lib/research-studio/navigation";

describe("research object navigation", () => {
  it("keeps the investigation and exact source in a copied destination", () => {
    const href = researchTargetHref({
      investigationId: "study & 1",
      view: "Sources",
      objectId: "source/2",
    });
    const url = new URL(href, "https://example.test");
    expect(url.pathname).toBe("/preview/overview");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      id: "study & 1",
      view: "Sources",
      source: "source/2",
    });
    expect(
      researchTargetHref({
        investigationId: "study",
        view: "Sources",
        objectId: "source",
        focus: "access",
      }),
    ).toContain("focus=access");
    expect(
      researchTargetHref(
        { investigationId: "study", view: "Sources", objectId: "source" },
        "origin-branch",
      ),
    ).toContain("branch=origin-branch");
  });

  it("keeps branch selection, requirement and proposal review together", () => {
    const href = researchTargetHref({
      investigationId: "study",
      view: "Research Plan",
      objectId: "branch",
      focus: "sources",
      proposalId: "proposal",
    });
    expect(Object.fromEntries(new URL(href, "https://example.test").searchParams)).toEqual({
      id: "study",
      view: "Research Plan",
      planView: "Outline",
      branch: "branch",
      requirement: "sources",
      review: "proposal",
    });
    expect(
      researchTargetHref({ investigationId: "study", view: "Brief", focus: "population" }),
    ).toContain("focus=population");
  });

  it("renders a native link for standard browser navigation", () => {
    const html = renderToStaticMarkup(
      createElement(ResearchObjectLink, {
        type: "branch",
        label: "Landscape",
        href: "/preview/overview?id=study&branch=landscape",
        variant: "preview",
        description: "Buyer research",
      }),
    );
    expect(html).toContain("<a ");
    expect(html).toContain("Research branch");
    expect(html).toContain("Buyer research");
    expect(html).toContain("lucide-chevron-right");
    expect(html).not.toContain("lucide-arrow-up-right");
  });

  it("makes disabled objects non-navigable and excludes them from the Tab order", () => {
    const html = renderToStaticMarkup(
      createElement(ResearchObjectLink, {
        type: "source",
        label: "Removed source",
        href: "/preview/overview?source=removed",
        variant: "compact",
        disabled: true,
      }),
    );
    expect(html).toContain('role="link"');
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toContain("href=");
    expect(html).not.toContain("tabindex=");
    expect(html).not.toContain("<a ");
  });

  it("identifies new views and protects external source tabs", () => {
    const html = renderToStaticMarkup(
      createElement(ResearchObjectLink, {
        type: "source",
        label: "Original report",
        href: "https://example.test/report",
        variant: "compact",
        target: "_blank",
      }),
    );
    expect(html).toContain("lucide-arrow-up-right");
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain("opens in a new tab");
    expect(html).not.toContain("lucide-chevron-right");
  });
});
