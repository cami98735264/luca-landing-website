/**
 * The app version in the footer (decision 0022 in luca-inventory): "Luca 0.7.412 · versión de prueba".
 * Source of truth: the API's GET /v1/version. The publication build (`pnpm build:publish`, `pnpm run deploy`) asks it
 * (5 s timeout); offline or failing — and in plain `pnpm build`/tests — the committed `release.json` (last known
 * release, written by luca-app's release step) is used, so the page builds offline and needs no JS. No visitor-side
 * request: the footer is plain HTML.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export interface SiteRelease {
  version: string;
  build: number;
  commit: string;
  releasedAt: string;
  notes: string | null;
  minSupportedBuild: number | null;
}

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Same rules as @luca/core parseRelease (the site doesn't depend on luca-app). */
export function parseRelease(b: unknown): SiteRelease | null {
  if (!b || typeof b !== "object") return null;
  const r = b as Record<string, unknown>;
  if (typeof r.version !== "string" || !/^\d{1,4}\.\d{1,4}\.\d{1,9}$/.test(r.version)) return null;
  if (typeof r.build !== "number" || !Number.isInteger(r.build) || r.build < 1 || !r.version.endsWith(`.${r.build}`)) return null;
  if (typeof r.commit !== "string" || typeof r.releasedAt !== "string" || Number.isNaN(Date.parse(r.releasedAt))) return null;
  return {
    version: r.version, build: r.build, commit: r.commit, releasedAt: r.releasedAt,
    notes: typeof r.notes === "string" ? r.notes : null,
    minSupportedBuild: typeof r.minSupportedBuild === "number" ? r.minSupportedBuild : null,
  };
}

export function readFallback(file = join(SITE, "release.json")): SiteRelease | null {
  return parseRelease((JSON.parse(readFileSync(file, "utf8")) as { release?: unknown }).release);
}

type Fetch = (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

export async function loadRelease(opts: { api: string; ask: boolean; fetch?: Fetch; fallback?: SiteRelease | null; timeoutMs?: number; warn?: (s: string) => void }): Promise<{ release: SiteRelease | null; source: "api" | "fallback" }> {
  const fallback = opts.fallback === undefined ? readFallback() : opts.fallback;
  if (!opts.ask) return { release: fallback, source: "fallback" };
  const warn = opts.warn ?? ((s: string) => console.warn(s));
  try {
    const res = await (opts.fetch ?? fetch)(`${opts.api.replace(/\/$/, "")}/v1/version`, { signal: AbortSignal.timeout(opts.timeoutMs ?? 5000), headers: { accept: "application/json" } });
    const r = res.ok ? parseRelease(await res.json()) : null;
    if (r) {
      if (!fallback || fallback.build !== r.build) warn(`release.json is behind the API (${fallback?.version ?? "none"} → ${r.version}): run \`node scripts/version/release.mjs docs\` in luca-app and commit it here`);
      return { release: r, source: "api" };
    }
  } catch { /* offline: keep the committed value */ }
  warn(`GET /v1/version unavailable: footer uses release.json (${fallback?.version ?? "no release"})`);
  return { release: fallback, source: "fallback" };
}

/** Footer's first item. Before the first release, just "Luca". */
export const versionText = (r: SiteRelease | null) => (r ? `Luca ${r.version} · versión de prueba` : "Luca");

/** Set by build.ts before any page is rendered; the footer reads it. */
export const RELEASE: { current: SiteRelease | null } = { current: null };
