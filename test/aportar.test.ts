/**
 * /aportar (decision 0020): a preview build (LUCA_CONTRIBUTIONS_PREVIEW=1) writes the form, its result pages and the
 * terms; the form works without JS (multipart post to the API), the CSP allows only that extra origin, and nothing
 * links to the pages while CONTRIBUTIONS_LIVE is off. Live since the owner approved policy 1.3 (2026-12-18): the pages
 * are built, indexed and linked from the home page (menu, FAQ, footer).
 */
import { CONTRIBUTIONS_LIVE } from "../scripts/site-data";
import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const SITE = new URL("..", import.meta.url).pathname;
const DIST = SITE + ".test-dist-aportar";
const read = (p: string) => readFileSync(DIST + p, "utf8");
let form = "";
let headers = "";
let index = "";

beforeAll(async () => {
  process.env.LUCA_SITE_DIST = DIST;
  process.env.LUCA_CONTRIBUTIONS_PREVIEW = "1";
  process.env.LUCA_CONTRIB_API = "https://luca.api.web-projects.app";
  delete process.env.LUCA_POLICY_PUBLISH;
  const build = "../scripts/build.ts";
  await import(/* @vite-ignore */ build);
  form = read("/aportar.html");
  headers = read("/_headers");
  index = read("/index.html");
}, 60_000);

describe("aportar pages", () => {
  it("writes the form, the no-JS results and the terms; indexed only when live", () => {
    for (const p of ["/aportar.html", "/aportar/gracias.html", "/aportar/revisa.html", "/aportar/condiciones.html"]) expect(existsSync(DIST + p), p).toBe(true);
    expect(form.includes('<meta name="robots" content="noindex">')).toBe(!CONTRIBUTIONS_LIVE);
    expect(read("/aportar/condiciones.html")).toContain("Condiciones para aportar muestras");
    expect(read("/aportar/condiciones.html")).not.toContain("Contribution terms"); // the English summary line is dropped
  });

  it("posts a plain multipart form to the API with every field the API reads", () => {
    expect(form).toContain('action="https://luca.api.web-projects.app/v1/contributions" method="post" enctype="multipart/form-data"');
    for (const name of ["origen", "app", "app_otra", "tipo", "movimiento", "pais", "imagen", "texto", "nota", "correo", "consentimiento", "sitio_web"]) expect(form, name).toContain(`name="${name}"`);
    expect(form).toContain('name="consentimiento" value="aportes-1.0" required');
    expect(form).toContain('accept="image/png,image/jpeg,image/webp" multiple required');
    // Every visible control has a label.
    for (const id of form.match(/<(?:input|select|textarea)[^>]* id="([^"]+)"/g)?.map((t) => /id="([^"]+)"/.exec(t)![1]!) ?? []) {
      if (id === "aportar-web") continue;
      const labelled = form.includes(`for="${id}"`) || new RegExp(`<label[^>]*>\\s*<input[^>]*id="${id}"`).test(form);
      expect(labelled, id).toBe(true);
    }
  });

  it("allows only the API origin besides the site in the CSP", () => {
    expect(headers).toContain("connect-src 'self' https://luca.api.web-projects.app;");
    expect(headers).toContain("form-action 'self' https://luca.api.web-projects.app;");
  });

  it("keeps the extra script small and storage-free", () => {
    const js = readdirSync(DIST + "/js").filter((f) => f.startsWith("aportar-"));
    expect(js).toHaveLength(1);
    const s = read("/js/" + js[0]);
    expect(s.length).toBeLessThan(8000);
    for (const bad of ["localStorage", "sessionStorage", "indexedDB", "document.cookie"]) expect(s.includes(bad), bad).toBe(false);
  });

  it("is linked from the home page exactly when CONTRIBUTIONS_LIVE is on (live since 2026-12-18)", () => {
    expect(CONTRIBUTIONS_LIVE).toBe(true);
    expect(index.includes('href="/aportar"')).toBe(CONTRIBUTIONS_LIVE);
    expect(index.includes('href="/ideas"')).toBe(CONTRIBUTIONS_LIVE);
  });

  it.skipIf(CONTRIBUTIONS_LIVE)("while off and without the preview none of the pages exist (404) and the CSP stays 'self' (owner decision 2026-12-18)", async () => {
    const { execFileSync } = await import("node:child_process");
    const out = SITE + ".test-dist-aportar-closed";
    execFileSync("npx", ["tsx", "scripts/build.ts"], { cwd: SITE, env: { ...process.env, LUCA_SITE_DIST: out, LUCA_CONTRIBUTIONS_PREVIEW: "" }, stdio: "ignore" });
    for (const p of ["/aportar.html", "/aportar/condiciones.html", "/aportar/gracias.html", "/ideas.html", "/ideas/gracias.html"]) expect(existsSync(out + p), p).toBe(false);
    expect(readFileSync(out + "/_headers", "utf8")).toContain("form-action 'self';");
    expect(readFileSync(out + "/index.html", "utf8")).not.toMatch(/href="\/(aportar|ideas)"/);
  }, 60_000);

  it("/ideas posts every field the API reads, with labels, up to 3 optional screenshots", () => {
    const ideas = read("/ideas.html");
    expect(ideas).toContain('action="https://luca.api.web-projects.app/v1/suggestions" method="post" enctype="multipart/form-data"');
    for (const name of ["origen", "categoria", "titulo", "descripcion", "imagen", "correo", "consentimiento", "sitio_web"]) expect(ideas, name).toContain(`name="${name}"`);
    expect(ideas).toContain('accept="image/png,image/jpeg,image/webp" multiple aria-describedby');
    expect(ideas).not.toMatch(/name="imagen"[^>]*required/);
    expect(ideas).toContain("No incluyas datos de tu plata.");
    expect(ideas).toContain("reportes de fallos");
    for (const id of ideas.match(/<(?:input|select|textarea)[^>]* id="([^"]+)"/g)?.map((t) => /id="([^"]+)"/.exec(t)![1]!) ?? []) {
      if (id === "idea-web") continue;
      expect(ideas.includes(`for="${id}"`) || new RegExp(`<label[^>]*>\\s*<input[^>]*id="${id}"`).test(ideas), id).toBe(true);
    }
    for (const p of ["/ideas/gracias.html", "/ideas/revisa.html"]) expect(existsSync(DIST + p), p).toBe(true);
  });
});
