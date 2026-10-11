/** A single HTTP byte range, resolved only after the whole artifact is authorized. */
export function artifactByteRange(size: number, range: string | null) {
  if (!Number.isSafeInteger(size) || size < 0) throw new Error("Invalid artifact size.");
  const full = {
    status: 200,
    start: 0,
    endExclusive: size,
    headers: { "Accept-Ranges": "bytes", "Content-Length": String(size) } as Record<string, string>,
  };
  // Unsupported units and multipart requests may be ignored per HTTP semantics.
  if (!range || !range.startsWith("bytes=") || range.includes(",")) return full;
  const invalid = {
    status: 416,
    start: 0,
    endExclusive: 0,
    headers: { ...full.headers, "Content-Length": "0", "Content-Range": `bytes */${size}` },
  };
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2]) || size === 0) return invalid;
  const first = Number(match[1]),
    last = Number(match[2]);
  if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last)) return invalid;
  const start = match[1] ? first : Math.max(0, size - last);
  const end = match[1] && match[2] ? Math.min(last, size - 1) : size - 1;
  if (start >= size || end < start) return invalid;
  return {
    status: 206,
    start,
    endExclusive: end + 1,
    headers: {
      ...full.headers,
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${size}`,
    },
  };
}
