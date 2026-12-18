import { describe, expect, it } from "vitest";
import worker from "../src/worker";
import { parseRange, serveVideo } from "../src/video";

// v2 (2026-12-18): /video/* answers byte ranges (Safari plays video only from 206 responses).
const FILE = new Uint8Array(Array.from({ length: 1000 }, (_, i) => i % 256));
const assets = { fetch: async (r: Request) => (new URL(r.url).pathname === "/video/luca.mp4" && !r.headers.get("Range")
  ? new Response(FILE, { headers: { "Content-Type": "video/mp4" } }) : new Response("no", { status: 404 })) } as unknown as Fetcher;
const get = (range?: string, method = "GET") => new Request("https://luca.web-projects.app/video/luca.mp4", { method, headers: range ? { Range: range } : {} });

describe("parseRange", () => {
  it("reads the three single-range forms and refuses the rest", () => {
    expect(parseRange("bytes=0-1", 1000)).toEqual({ start: 0, end: 1 });
    expect(parseRange("bytes=900-", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange("bytes=-100", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange("bytes=990-5000", 1000)).toEqual({ start: 990, end: 999 });
    expect(parseRange("bytes=1000-", 1000)).toBe("unsatisfiable");
    expect(parseRange("bytes=0-1,5-6", 1000)).toBeNull();
    expect(parseRange(null, 1000)).toBeNull();
  });
});

describe("GET /video/*", () => {
  it("answers 206 with the bytes asked for", async () => {
    const res = await serveVideo(get("bytes=0-1"), assets);
    expect(res.status).toBe(206);
    expect(res.headers.get("Content-Range")).toBe("bytes 0-1/1000");
    expect(res.headers.get("Accept-Ranges")).toBe("bytes");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([0, 1]));
  });
  it("answers 200 with the whole file and Accept-Ranges without a Range header, 416 past the end", async () => {
    const full = await serveVideo(get(), assets);
    expect(full.status).toBe(200);
    expect(full.headers.get("Accept-Ranges")).toBe("bytes");
    expect((await full.arrayBuffer()).byteLength).toBe(1000);
    expect((await serveVideo(get("bytes=5000-"), assets)).status).toBe(416);
    expect((await serveVideo(get(undefined, "POST"), assets)).status).toBe(405);
  });
  it("goes through the Worker with the security headers", async () => {
    const res = await worker.fetch(get("bytes=10-19"), { ASSETS: assets } as never);
    expect(res.status).toBe(206);
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect((await res.arrayBuffer()).byteLength).toBe(10);
  });
});
