import { describe, expect, it } from "vitest";
import { artifactByteRange } from "@/lib/creative/byte-range";

describe("private artifact byte ranges", () => {
  it.each([
    [null, 200, 0, 100],
    ["bytes=0-9", 206, 0, 10],
    ["bytes=90-", 206, 90, 100],
    ["bytes=-10", 206, 90, 100],
    ["bytes=-200", 206, 0, 100],
    ["bytes=95-200", 206, 95, 100],
    ["bytes=100-", 416, 0, 0],
    ["bytes=30-20", 416, 0, 0],
    ["bytes=-0", 416, 0, 0],
    ["bytes=-", 416, 0, 0],
    ["bytes=0-9007199254740992", 416, 0, 0],
    ["bytes=0-9,20-29", 200, 0, 100],
    ["items=0-9", 200, 0, 100],
  ])("resolves %s", (range, status, start, endExclusive) => {
    const resolved = artifactByteRange(100, range as string | null);
    expect(resolved).toMatchObject({ status, start, endExclusive });
    expect(resolved.headers["Content-Length"]).toBe(String(Number(endExclusive) - Number(start)));
    if (status === 206)
      expect(resolved.headers["Content-Range"]).toBe(
        `bytes ${start}-${Number(endExclusive) - 1}/100`,
      );
    if (status === 416) expect(resolved.headers["Content-Range"]).toBe("bytes */100");
  });
  it("handles empty bodies without inventing a byte", () => {
    expect(artifactByteRange(0, null).status).toBe(200);
    expect(artifactByteRange(0, "bytes=0-").status).toBe(416);
  });
});
