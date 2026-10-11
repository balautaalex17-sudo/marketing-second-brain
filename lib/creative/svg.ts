import { Resvg } from "@resvg/resvg-js";
import { creativeInputSchema, svgSpecSchema, CreativeError } from "./contracts";

export const escapeXml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!,
  );
export function renderSvg(raw: unknown): { svg: Buffer; png: Buffer } {
  const spec = svgSpecSchema.parse(raw);
  if (new Set(spec.elements.map((e) => e.id)).size !== spec.elements.length)
    throw new CreativeError("SVG_INVALID", "SVG element identifiers must be unique.");
  const shapes = spec.elements.map((element) => {
    const { tag, ...attrs } = element;
    const text = tag === "text" ? element.text : null;
    // The vetted font supports Latin/European scripts. Other scripts require a new reviewed font preset.
    if (text && /[^\u0020-\u007e\u00a0-\u024f\u1e00-\u1eff\u2010-\u2027]/u.test(text))
      throw new CreativeError(
        "FONT_UNSUPPORTED",
        "This text needs a verified font preset for its characters.",
      );
    const attributes = Object.entries(attrs)
      .filter(([key]) => key !== "text")
      .map(
        ([key, value]) => `${key === "fontSize" ? "font-size" : key}="${escapeXml(String(value))}"`,
      )
      .join(" ");
    const node =
      text === null
        ? `<${tag} ${attributes}/>`
        : `<text ${attributes} font-family="DejaVu Sans, Arial">${escapeXml(text)}</text>`;
    // Measure each node after font layout. Bounds include actual glyph widths, not character estimates.
    const probe = new Resvg(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${spec.width}" height="${spec.height}">${node}</svg>`,
    );
    const box = probe.getBBox();
    if (
      !box ||
      box.x < 0 ||
      box.y < 0 ||
      box.x + box.width > spec.width ||
      box.y + box.height > spec.height
    )
      throw new CreativeError(
        "SVG_CLIPPING",
        `Element ${element.id} is empty or clipped. Adjust its layout.`,
      );
    return node;
  });
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${spec.width}" height="${spec.height}" viewBox="0 0 ${spec.width} ${spec.height}"><title>${escapeXml(spec.title)}</title><rect width="100%" height="100%" fill="${spec.background}"/>${shapes.join("")}</svg>`,
  );
  return { svg, png: Buffer.from(new Resvg(svg).render().asPng()) };
}
/** Used by the existing work editor; no provider call or model-authored code. */
export function annotationInput(customer: string, hook: string, copy: string, metric: string) {
  const lines = copy
    .match(/.{1,35}(?:\s|$)/g)
    ?.slice(0, 6)
    .map((s) => s.trim()) ?? [copy.slice(0, 35)];
  return creativeInputSchema.parse({
    brief: {
      customer: customer || "Unconfirmed audience",
      problem: "Explain the proposed value",
      promise: hook || "Private concept",
      proof: null,
      hook: hook || "Private concept",
      callToAction: "Review the proposed offer",
      destination: null,
      outcomeMetric: metric,
      intendedUse: "private_draft",
      claimEvidenceIds: [],
      promptVersion: "annotation-template.v1",
      modelVersion: null,
    },
    sources: [],
    spec: {
      engine: "svg",
      title: hook.slice(0, 100) || "Private concept",
      width: 1080,
      height: 1350,
      background: "#FDFCF8",
      elements: [
        { tag: "rect", id: "accent", x: 80, y: 90, width: 80, height: 8, rx: 4, fill: "#5D7052" },
        {
          tag: "text",
          id: "label",
          x: 80,
          y: 160,
          fontSize: 24,
          fill: "#5D7052",
          text: "PRIVATE CONCEPT / REVIEW REQUIRED",
        },
        ...lines.map((line, i) => ({
          tag: "text",
          id: `line-${i}`,
          x: 80,
          y: 310 + i * 75,
          fontSize: 38,
          fill: "#18271D",
          text: line,
        })),
        {
          tag: "text",
          id: "cta",
          x: 80,
          y: 1200,
          fontSize: 30,
          fill: "#5D7052",
          text: "Review the proposed offer",
        },
      ],
    },
  });
}
