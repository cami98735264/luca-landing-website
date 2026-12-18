/**
 * Footer version (decision 0022): the publication build asks GET /v1/version, anything else (offline, error, malformed
 * answer, plain builds and tests) uses the committed release.json; before the first release the footer says just "Luca".
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const mod = "../scripts/release";
const load = async () => (await import(/* @vite-ignore */ mod)) as {
  parseRelease(b: unknown): unknown;
  readFallback(file?: string): { version: string } | null;
  loadRelease(o: Record<string, unknown>): Promise<{ release: { version: string } | null; source: string }>;
  versionText(r: unknown): string;
};
const SITE = new URL("..", import.meta.url).pathname;
const r412 = { version: "0.7.412", build: 412, commit: "1a2b3c4", releasedAt: "2026-12-19T02:10:00.000Z", notes: null, minSupportedBuild: null };
const r430 = { ...r412, version: "0.7.430", build: 430 };
const ok = (body: unknown) => async () => ({ ok: true, json: async () => body });
const quiet = () => {};

describe("footer version", () => {
  it("reads like the design: 'Luca 0.7.412 · versión de prueba', or 'Luca' before the first release", async () => {
    const m = await load();
    expect(m.versionText(r412)).toBe("Luca 0.7.412 · versión de prueba");
    expect(m.versionText(null)).toBe("Luca");
  });

  it("the committed fallback is valid (a release or null)", async () => {
    const m = await load();
    const raw = JSON.parse(readFileSync(SITE + "release.json", "utf8")) as { release: unknown };
    expect("release" in raw).toBe(true);
    expect(raw.release === null || m.parseRelease(raw.release) !== null).toBe(true);
  });

  it("publication builds use the API's answer", async () => {
    const m = await load();
    const warnings: string[] = [];
    const r = await m.loadRelease({ api: "https://api.test/", ask: true, fetch: ok(r430), fallback: r412, warn: (s: string) => warnings.push(s) });
    expect(r).toEqual({ release: r430, source: "api" });
    expect(warnings.join(" ")).toMatch(/behind the API/); // tells the operator to refresh release.json
  });

  it("falls back to release.json when the API is offline, failing or malformed, and never asks in plain builds", async () => {
    const m = await load();
    for (const f of [async () => { throw new TypeError("fetch failed"); }, async () => ({ ok: false, json: async () => ({ error: "no_release" }) }), ok({ version: "0.7.430", build: "430" })]) {
      expect(await m.loadRelease({ api: "https://api.test", ask: true, fetch: f, fallback: r412, warn: quiet })).toEqual({ release: r412, source: "fallback" });
    }
    let called = false;
    const r = await m.loadRelease({ api: "https://api.test", ask: false, fetch: async () => { called = true; return { ok: true, json: async () => r430 }; }, fallback: r412, warn: quiet });
    expect(called).toBe(false);
    expect(r.release).toEqual(r412);
  });
});
