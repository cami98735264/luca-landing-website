import { describe, expect, it } from "vitest";
import worker from "../src/worker";
import { CONSENT_VERSION, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS, handleCount, handleWaitlist, normalizeEmail } from "../src/waitlist";
import { d1 } from "./bindings";

const NOW = Date.parse("2026-12-18T12:00:00Z");

function post(fields: Record<string, string>, opts: { json?: boolean; ip?: string } = {}) {
  return new Request("https://luca.web-projects.app/avisame", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "CF-Connecting-IP": opts.ip ?? "203.0.113.7",
      ...(opts.json ? { Accept: "application/json" } : {}),
    },
    body: new URLSearchParams(fields).toString(),
  });
}
const valid = { correo: "  Ana.Perez@Example.com ", consentimiento: "on", sitio_web: "" };
const rows = (raw: ReturnType<typeof d1>["raw"]) => raw.prepare("SELECT * FROM waitlist").all();

describe("POST /avisame", () => {
  it("stores a valid email (normalised) with created_at and the consent version, then 303 → /gracias", async () => {
    const { db, raw } = d1();
    const res = await handleWaitlist(post(valid), { DB: db, RATE_LIMIT_SECRET: "s" }, NOW);
    expect(res.status).toBe(303);
    expect(res.headers.get("Location")).toBe("/gracias");
    expect(rows(raw)).toEqual([{ email: "ana.perez@example.com", created_at: "2026-12-18T12:00:00.000Z", consent_version: CONSENT_VERSION }]);
  });

  it("answers JSON to fetch requests", async () => {
    const { db } = d1();
    const res = await handleWaitlist(post(valid, { json: true }), { DB: db, RATE_LIMIT_SECRET: "s" }, NOW);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ state: "ok" });
  });

  it("treats a duplicate exactly like a new email and keeps one row (first date kept)", async () => {
    const { db, raw } = d1();
    const env = { DB: db, RATE_LIMIT_SECRET: "s" };
    const a = await handleWaitlist(post(valid, { json: true }), env, NOW);
    const b = await handleWaitlist(post({ ...valid, correo: "ana.perez@example.com" }, { json: true }), env, NOW + 60_000);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(await b.json()).toEqual({ state: "ok" });
    const r = rows(raw);
    expect(r).toHaveLength(1);
    expect(r[0]!.created_at).toBe("2026-12-18T12:00:00.000Z");
    const c = await handleWaitlist(post(valid), env, NOW + 120_000);
    expect(c.headers.get("Location")).toBe("/gracias");
  });

  it("refuses without consent and stores nothing", async () => {
    const { db, raw } = d1();
    const env = { DB: db, RATE_LIMIT_SECRET: "s" };
    const res = await handleWaitlist(post({ correo: "ana@example.com", sitio_web: "" }, { json: true }), env, NOW);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ state: "no_consent" });
    const plain = await handleWaitlist(post({ correo: "ana@example.com", consentimiento: "" }), env, NOW);
    expect(plain.status).toBe(303);
    expect(plain.headers.get("Location")).toBe("/avisame/revisa");
    expect(rows(raw)).toHaveLength(0);
  });

  it("silently drops honeypot posts: same success answer, nothing stored", async () => {
    const { db, raw } = d1();
    const env = { DB: db, RATE_LIMIT_SECRET: "s" };
    const res = await handleWaitlist(post({ ...valid, sitio_web: "http://spam.example" }, { json: true }), env, NOW);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ state: "ok" });
    const plain = await handleWaitlist(post({ ...valid, sitio_web: "x" }), env, NOW);
    expect(plain.headers.get("Location")).toBe("/gracias");
    expect(rows(raw)).toHaveLength(0);
  });

  it("rejects bad emails", async () => {
    const { db, raw } = d1();
    const env = { DB: db, RATE_LIMIT_SECRET: "s" };
    for (const correo of ["", "ana", "ana@", "@example.com", "ana@example", "ana perez@example.com", "a@b.c" + "o".repeat(260)]) {
      const res = await handleWaitlist(post({ ...valid, correo }, { json: true, ip: `198.51.100.${correo.length}` }), env, NOW);
      expect(res.status, correo).toBe(400);
      expect(await res.json()).toEqual({ state: "invalid_email" });
    }
    const plain = await handleWaitlist(post({ ...valid, correo: "nope" }, { ip: "198.51.100.99" }), env, NOW);
    expect(plain.headers.get("Location")).toBe("/avisame/revisa");
    expect(rows(raw)).toHaveLength(0);
    expect(normalizeEmail("Ana@Example.COM")).toBe("ana@example.com");
  });

  it(`rate-limits a connection after ${RATE_LIMIT_MAX} posts in 10 minutes, without storing the IP`, async () => {
    const { db, raw } = d1();
    const env = { DB: db, RATE_LIMIT_SECRET: "s" };
    for (let i = 0; i < RATE_LIMIT_MAX; i++) {
      const res = await handleWaitlist(post({ ...valid, correo: `p${i}@example.com` }, { json: true }), env, NOW + i);
      expect(res.status).toBe(200);
    }
    const blocked = await handleWaitlist(post({ ...valid, correo: "late@example.com" }, { json: true }), env, NOW + 10);
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toEqual({ state: "rate_limited" });
    const plain = await handleWaitlist(post({ ...valid, correo: "late@example.com" }), env, NOW + 11);
    expect(plain.headers.get("Location")).toBe("/avisame/espera");
    // Another connection is not affected.
    const other = await handleWaitlist(post({ ...valid, correo: "other@example.com" }, { json: true, ip: "192.0.2.1" }), env, NOW + 12);
    expect(other.status).toBe(200);
    // The window expires and its rows are deleted.
    const later = await handleWaitlist(post({ ...valid, correo: "late@example.com" }, { json: true }), env, NOW + RATE_LIMIT_WINDOW_MS + 20);
    expect(later.status).toBe(200);
    const keys = raw.prepare("SELECT key, count FROM rate_limit").all();
    expect(keys.some((k) => String(k.key).includes("203.0.113.7"))).toBe(false);
    expect(JSON.stringify(keys)).not.toMatch(/\d+\.\d+\.\d+\.\d+/);
    expect(keys.every((k) => /^[0-9a-f]{24}$/.test(String(k.key)))).toBe(true);
    // No table links an email to a connection.
    const cols = raw.prepare("SELECT name FROM pragma_table_info('waitlist')").all().map((c) => c.name);
    expect(cols).toEqual(["email", "created_at", "consent_version"]);
    expect(rows(raw).map((r) => r.email)).toContain("late@example.com");
  });

  it("answers 405 with Allow: POST to other methods, through the Worker with security headers", async () => {
    const { db } = d1();
    const env = { DB: db, RATE_LIMIT_SECRET: "s", ASSETS: { fetch: async () => new Response("asset") } as unknown as Fetcher };
    for (const method of ["GET", "PUT", "DELETE"]) {
      const res = await worker.fetch(new Request("https://luca.web-projects.app/avisame", { method }), env);
      expect(res.status).toBe(405);
      expect(res.headers.get("Allow")).toBe("POST");
      expect(res.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    }
    const ok = await worker.fetch(post(valid), env);
    expect(ok.status).toBe(303);
    expect(ok.headers.get("Set-Cookie")).toBeNull();
    expect(ok.headers.get("Referrer-Policy")).toBe("no-referrer");
  });

  it("answers the error state when the database fails", async () => {
    const broken = { prepare: () => { throw new Error("down"); } } as unknown as D1Database;
    const res = await handleWaitlist(post(valid, { json: true }), { DB: broken }, NOW);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ state: "error" });
    const plain = await handleWaitlist(post(valid), { DB: broken }, NOW);
    expect(plain.headers.get("Location")).toBe("/avisame/error");
  });

  it("accepts a JSON body too (fetch enhancement)", async () => {
    const { db, raw } = d1();
    const req = new Request("https://luca.web-projects.app/avisame", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ correo: "json@example.com", consentimiento: true, sitio_web: "" }),
    });
    const res = await handleWaitlist(req, { DB: db, RATE_LIMIT_SECRET: "s" }, NOW);
    expect(await res.json()).toEqual({ state: "ok" });
    expect(rows(raw)).toHaveLength(1);
  });
});

describe("GET /avisame/cuantos", () => {
  it("answers only the number of people on the list, cached 60 s", async () => {
    const { db } = d1();
    const get = () => handleCount(new Request("https://luca.web-projects.app/avisame/cuantos"), { DB: db });
    expect(await (await get()).json()).toEqual({ count: 0 });
    await handleWaitlist(post(valid), { DB: db, RATE_LIMIT_SECRET: "s" }, NOW);
    await handleWaitlist(post(valid), { DB: db, RATE_LIMIT_SECRET: "s" }, NOW); // duplicate: still one person
    await handleWaitlist(post({ ...valid, correo: "otra@example.com" }), { DB: db, RATE_LIMIT_SECRET: "s" }, NOW);
    const res = await get();
    expect(await res.json()).toEqual({ count: 2 });
    expect(res.headers.get("Cache-Control")).toBe("public, max-age=60");
    const body = JSON.stringify(await (await get()).json());
    expect(body).not.toContain("@");
    expect((await handleCount(new Request("https://luca.web-projects.app/avisame/cuantos", { method: "POST" }), { DB: db })).status).toBe(405);
  });
});
