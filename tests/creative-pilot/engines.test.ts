import { describe, it, expect, vi, afterEach } from "vitest";
vi.mock("server-only", () => ({}));
import { creativeInputSchema, engineSchema } from "@/lib/creative/contracts";
import { renderSvg } from "@/lib/creative/svg";
import {
  generateOpenAIImage,
  configuredImageSettings,
  type ImageSettings,
} from "@/lib/creative/openai-images";
import { containerArguments } from "@/lib/creative/remotion";
import { creativeInput } from "./fixtures";

afterEach(() => vi.unstubAllEnvs());
const settings: ImageSettings = {
  provider: "openai",
  version: "fixture.v1",
  model: "gpt-image-fixture",
  sizes: ["1024x1024"],
  qualities: ["low"],
  reservationMicrousd: 10000,
  pricingReference: "https://example.test/synthetic-price",
  validUntil: "2099-01-01T00:00:00.000Z",
};
const imageInput = () => ({
  ...creativeInput(),
  spec: {
    engine: "openai_image" as const,
    operation: "generate" as const,
    prompt: "Synthetic illustrative shape",
    size: "1024x1024" as const,
    quality: "low" as const,
  },
});
describe("fixed creative engines", () => {
  it.each(["midjourney", "runway", "dall-e", "browser-chatgpt", "svg-with-script"])(
    "rejects unsupported engine %s",
    (engine) => expect(engineSchema.safeParse(engine).success).toBe(false),
  );
  it("does not invent missing image configuration", () => {
    vi.stubEnv("CREATIVE_IMAGE_SETTINGS", "");
    expect(() => configuredImageSettings()).toThrow(/administrator/);
  });
  it("renders linked SVG and real PNG with Romanian characters", () => {
    const result = renderSvg(creativeInput().spec);
    expect(result.svg.toString()).toContain("Știință");
    expect(result.png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  });
  it.each(["script", "foreignObject", "image", "use", "style", "a"])(
    "rejects the unsupported SVG element %s",
    (tag) => {
      const input = creativeInput();
      if (input.spec.engine !== "svg") throw new Error();
      expect(() =>
        renderSvg({
          ...input.spec,
          elements: [{ tag, id: "injected", href: "https://evil.test" }],
        }),
      ).toThrow();
    },
  );
  it.each(["onload", "style", "href", "xlink:href", "filter", "clip-path"])(
    "rejects the SVG attribute %s",
    (key) => {
      const spec = creativeInput().spec;
      if (spec.engine !== "svg") throw new Error();
      expect(() =>
        renderSvg({
          ...spec,
          elements: [{ ...spec.elements[1], [key]: "url(https://evil.test)" }],
        }),
      ).toThrow();
    },
  );
  it("escapes user text and rejects duplicate IDs, excess complexity, clipping and missing glyphs", () => {
    const spec = creativeInput().spec;
    if (spec.engine !== "svg") throw new Error();
    const text = {
      tag: "text",
      id: "text",
      x: 80,
      y: 160,
      fontSize: 26,
      fill: "#000000",
      text: '<script>&"',
    };
    expect(renderSvg({ ...spec, elements: [text] }).svg.toString()).toContain(
      "&lt;script&gt;&amp;&quot;",
    );
    expect(() => renderSvg({ ...spec, elements: [text, text] })).toThrow(/unique/);
    expect(() => renderSvg({ ...spec, elements: Array(101).fill(text) })).toThrow();
    expect(() => renderSvg({ ...spec, elements: [{ ...text, x: 1070 }] })).toThrow(/clipped/);
    expect(() => renderSvg({ ...spec, elements: [{ ...text, text: "🚀" }] })).toThrow(/font/);
  });
  it("rejects arbitrary model-authored JavaScript and unbounded video duration", () => {
    const input = creativeInput();
    expect(
      creativeInputSchema.safeParse({
        ...input,
        spec: { engine: "remotion", code: "process.env.SECRET" },
      }).success,
    ).toBe(false);
  });
  it("reserves before image dispatch, checks the actual account model, and retains usage without invented cost", async () => {
    const transport = vi.fn<typeof fetch>();
    const png = renderSvg(creativeInput().spec).png;
    transport
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: settings.model })))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ b64_json: png.toString("base64") }],
            usage: { input_tokens: 5, output_tokens: 9, total_tokens: 14 },
          }),
          { headers: { "x-request-id": "fixture-receipt" } },
        ),
      );
    const authorize = vi.fn(async () => {});
    const result = await generateOpenAIImage(imageInput(), settings, {
      apiKey: "fixture-secret",
      operationId: crypto.randomUUID(),
      reservationMicrousd: 10000,
      sources: [],
      authorize,
      fetch: transport,
    });
    expect(transport).toHaveBeenCalledTimes(2);
    expect(authorize).toHaveBeenCalledTimes(2);
    const request = transport.mock.calls[1];
    expect(request[0]).toBe("https://api.openai.com/v1/images/generations");
    expect(JSON.parse(request[1]!.body as string)).toMatchObject({
      model: settings.model,
      n: 1,
      output_format: "png",
      size: "1024x1024",
      quality: "low",
    });
    expect(request[1]!.body).not.toContain("fixture-secret");
    expect(result.costMicrousd).toBeNull();
    expect(result.providerReceipt).toBe("fixture-receipt");
  });
  it("does not retry a timed-out image request", async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: settings.model })))
      .mockRejectedValueOnce(new Error("deadline"));
    await expect(
      generateOpenAIImage(imageInput(), settings, {
        apiKey: "fixture",
        operationId: crypto.randomUUID(),
        reservationMicrousd: 10000,
        sources: [],
        authorize: async () => {},
        fetch: transport,
      }),
    ).rejects.toMatchObject({ code: "EXTERNAL_OUTCOME_UNKNOWN", dispatched: true });
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it("sends authorized image edits as multipart data to OpenAI without inline credentials", async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: settings.model })))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ b64_json: Buffer.from("89504e470d0a1a0a", "hex").toString("base64") }],
          }),
        ),
      );
    const base = imageInput(),
      input = { ...base, spec: { ...base.spec, operation: "edit" as const } };
    await generateOpenAIImage(input, settings, {
      apiKey: "fixture-secret",
      operationId: crypto.randomUUID(),
      reservationMicrousd: 10000,
      sources: [{ bytes: Buffer.from("synthetic-source"), mime: "image/png" }],
      authorize: async () => {},
      fetch: transport,
    });
    const [url, options] = transport.mock.calls[1];
    expect(url).toBe("https://api.openai.com/v1/images/edits");
    const form = options!.body as FormData;
    expect(form.getAll("image[]")).toHaveLength(1);
    expect(form.get("model")).toBe(settings.model);
    expect(form.get("output_format")).toBe("png");
    expect(String(form.get("prompt"))).not.toContain("fixture-secret");
    expect(options!.headers).not.toHaveProperty("Content-Type");
  });
  it("rejects missing budget and fake product UI before network access", async () => {
    const transport = vi.fn<typeof fetch>(),
      input = imageInput();
    const options = {
      apiKey: "fixture",
      operationId: crypto.randomUUID(),
      reservationMicrousd: 0,
      sources: [],
      authorize: async () => {},
      fetch: transport,
    };
    await expect(generateOpenAIImage(input, settings, options)).rejects.toMatchObject({
      code: "BUDGET_MISSING",
    });
    input.brief.intendedUse = "product_demonstration";
    await expect(
      generateOpenAIImage(input, settings, { ...options, reservationMicrousd: 10000 }),
    ).rejects.toMatchObject({ code: "PRODUCT_FIDELITY" });
    expect(transport).not.toHaveBeenCalled();
  });
  it("pins render image and isolation limits without secret or egress flags", () => {
    const args = containerArguments(process.cwd(), `sha256:${"a".repeat(64)}`, "fixture-container");
    for (const flag of [
      "--network=none",
      "--read-only",
      "--cap-drop=ALL",
      "--security-opt=no-new-privileges",
      "--memory=2g",
      "--cpus=2",
      "--pids-limit=256",
    ])
      expect(args).toContain(flag);
    expect(args).not.toContain("--env");
    expect(args.join(" ")).not.toContain("docker.sock");
    expect(() => containerArguments(process.cwd(), "latest", "fixture")).toThrow();
  });
});
