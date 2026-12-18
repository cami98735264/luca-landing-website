/**
 * Byte ranges for the demo video (v2, 2026-12-18). Workers static assets answer a `Range` request with the whole file
 * and 200 (Cloudflare documents it as a limitation), but Safari — every browser on iPhone — only plays video from a
 * server that answers 206, and seeking needs it everywhere. `/video/*` is listed in `run_worker_first`, so this reads the
 * file from the assets binding (≤ 3 MB, the build enforces it) and returns the bytes asked for.
 */
export type Range = { start: number; end: number };

/** One `bytes=` range (`a-b`, `a-`, `-n`); null = serve the whole file (no header, several ranges, other unit). */
export function parseRange(header: string | null, size: number): Range | null | "unsatisfiable" {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === "" && m[2] === "")) return null;
  let start: number, end: number;
  if (m[1] === "") {
    const n = Number(m[2]);
    if (n === 0) return "unsatisfiable";
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (start >= size || start > end) return "unsatisfiable";
  return { start, end };
}

export async function serveVideo(req: Request, assets: Fetcher): Promise<Response> {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  // The whole file, without the client's Range or validators.
  const asset = await assets.fetch(new Request(req.url));
  if (!asset.ok) return asset;
  const body = await asset.arrayBuffer();
  const size = body.byteLength;
  const headers = new Headers(asset.headers);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", "public, max-age=604800");
  const range = parseRange(req.headers.get("Range"), size);
  if (range === "unsatisfiable") return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}`, "Accept-Ranges": "bytes" } });
  const head = req.method === "HEAD";
  if (!range) {
    headers.set("Content-Length", String(size));
    return new Response(head ? null : body, { status: 200, headers });
  }
  headers.set("Content-Range", `bytes ${range.start}-${range.end}/${size}`);
  headers.set("Content-Length", String(range.end - range.start + 1));
  return new Response(head ? null : body.slice(range.start, range.end + 1), { status: 206, headers });
}
