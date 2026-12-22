/**
 * POST /avisame: the public site's waitlist (decision 0018; design/docs/site/landing-page.md §4).
 * Stores only email, created_at and consent_version. Works as a plain form post (303 to a static page) and with fetch
 * (`Accept: application/json` → JSON state). Duplicates and honeypot hits look exactly like a success.
 */
// The privacy policy's version, moved in the same deploy that publishes it. 1.3 = the text of 2026-12-18 (samples, ideas,
// admin panel); 1.4 = the draft of 2026-12-22 (design/docs/launch/politica-de-privacidad.md, note 6i).
export const CONSENT_VERSION = "1.4";
export const RATE_LIMIT_MAX = 5;
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
export const MAX_BODY_BYTES = 4096;

export type WaitlistEnv = { DB: D1Database; RATE_LIMIT_SECRET?: string };

/** GET /avisame/cuantos: how many people are on the waitlist (a number only; owner 2026-12-18). Cached 60 s. */
export async function handleCount(req: Request, env: WaitlistEnv): Promise<Response> {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  try {
    const row = await env.DB.prepare("SELECT count(*) AS n FROM waitlist").first<{ n: number }>();
    return new Response(JSON.stringify({ count: Number(row?.n ?? 0) }), {
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" },
    });
  } catch {
    return new Response(JSON.stringify({ count: null }), { status: 500, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
  }
}
export type WaitlistState = "ok" | "invalid_email" | "no_consent" | "rate_limited" | "error";

const PAGE: Record<WaitlistState, string> = {
  ok: "/gracias",
  invalid_email: "/avisame/revisa",
  no_consent: "/avisame/revisa",
  rate_limited: "/avisame/espera",
  error: "/avisame/error",
};
const STATUS: Record<WaitlistState, number> = { ok: 200, invalid_email: 400, no_consent: 400, rate_limited: 429, error: 500 };

/** Lower-cased, trimmed; null when it isn't a plausible address (one @, a dot in the domain, no spaces, ≤ 254). */
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const e = raw.trim().toLowerCase();
  if (e.length < 6 || e.length > 254) return null;
  if (!/^[^\s@<>()",;:]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(e)) return null;
  const [local] = e.split("@");
  if (!local || local.length > 64) return null;
  return e;
}

/** Truncated HMAC-SHA-256 of the client IP, keyed with a Worker secret: the IP itself is never stored. */
export async function rateKey(ip: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(ip)));
  return Array.from(sig.slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Counts this post; true when the connection is over the limit. Expired rows are deleted on every call. */
export async function overLimit(db: D1Database, key: string, now: number): Promise<boolean> {
  await db.prepare("DELETE FROM rate_limit WHERE expires_at <= ?").bind(now).run();
  const row = await db
    .prepare(
      "INSERT INTO rate_limit (key, count, expires_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = count + 1 RETURNING count",
    )
    .bind(key, now + RATE_LIMIT_WINDOW_MS)
    .first<{ count: number }>();
  return Number(row?.count ?? 1) > RATE_LIMIT_MAX;
}

function respond(state: WaitlistState, json: boolean): Response {
  if (json) {
    return new Response(JSON.stringify({ state }), {
      status: STATUS[state],
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return new Response(null, { status: 303, headers: { Location: PAGE[state], "Cache-Control": "no-store" } });
}

async function readForm(req: Request): Promise<Record<string, string> | null> {
  const len = Number(req.headers.get("Content-Length") ?? "0");
  if (len > MAX_BODY_BYTES) return null;
  const type = (req.headers.get("Content-Type") ?? "").toLowerCase();
  const text = await req.text();
  if (text.length > MAX_BODY_BYTES) return null;
  if (type.startsWith("application/json")) {
    try {
      const o = JSON.parse(text) as Record<string, unknown>;
      return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "string" ? v : v === true ? "on" : ""]));
    } catch {
      return null;
    }
  }
  return Object.fromEntries(new URLSearchParams(text));
}

export async function handleWaitlist(req: Request, env: WaitlistEnv, now = Date.now()): Promise<Response> {
  if (req.method !== "POST") {
    return new Response("Usa el formulario de la página para dejar tu correo.", {
      status: 405,
      headers: { Allow: "POST", "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  const json = (req.headers.get("Accept") ?? "").includes("application/json");
  try {
    const ip = req.headers.get("CF-Connecting-IP") ?? "unknown";
    const key = await rateKey(ip, env.RATE_LIMIT_SECRET || "luca-site-dev-only");
    if (await overLimit(env.DB, key, now)) return respond("rate_limited", json);

    const form = await readForm(req);
    if (!form) return respond("invalid_email", json);
    // Honeypot: people never see this field; bots fill it. Same answer as a success, nothing stored.
    if ((form.sitio_web ?? "").trim() !== "") return respond("ok", json);
    const email = normalizeEmail(form.correo);
    if (!email) return respond("invalid_email", json);
    if (!["on", "si", "true", "1"].includes((form.consentimiento ?? "").toLowerCase())) return respond("no_consent", json);

    await env.DB.prepare("INSERT INTO waitlist (email, created_at, consent_version) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING")
      .bind(email, new Date(now).toISOString(), CONSENT_VERSION)
      .run();
    return respond("ok", json);
  } catch {
    return respond("error", json);
  }
}
