/**
 * Builds the site into a temp folder and checks the promises the page makes about itself (decision 0018):
 * no third-party requests, no cookies or storage, a CSP that matches the inline blocks, the JS budget, images with
 * explicit sizes, only verified claims, and no personal data in the privacy page of a non-publication build.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";

const SITE = new URL("..", import.meta.url).pathname;
const DIST = SITE + ".test-dist";
let index = "";
let privacy = "";
let headers = "";
let jsFiles: string[] = [];
const read = (p: string) => readFileSync(DIST + p, "utf8");

beforeAll(async () => {
  process.env.LUCA_SITE_DIST = DIST;
  delete process.env.LUCA_POLICY_PUBLISH;
  const build = "../scripts/build.ts";
  await import(/* @vite-ignore */ build);
  index = read("/index.html");
  privacy = read("/privacidad.html");
  headers = read("/_headers");
  jsFiles = readdirSync(DIST + "/js").map((f) => "/js/" + f);
}, 60_000);

describe("site build", () => {
  it("writes every page", () => {
    for (const p of ["/index.html", "/privacidad.html", "/gracias.html", "/avisame/revisa.html", "/avisame/espera.html", "/avisame/error.html", "/404.html", "/_headers", "/favicon.svg", "/luca-reversed.svg"]) {
      expect(existsSync(DIST + p), p).toBe(true);
    }
  });

  it("requests nothing from other origins", () => {
    const files = ["/index.html", "/privacidad.html", "/gracias.html", ...jsFiles, ...readdirSync(DIST + "/css").map((f) => "/css/" + f)];
    for (const f of files) {
      const s = read(f);
      // Resources (src, srcset, stylesheet/preload links, CSS url(), imports, fetch) must be same-origin paths.
      expect(s.match(/(?:src|srcset)="(?!\/)[^"]*"/g) ?? [], f).toEqual([]);
      expect(s.match(/<link[^>]+href="(?:https?:)?\/\/[^"]*"/g) ?? [], f).toEqual([]);
      expect(s.match(/url\((?!["']?\/)[^)]*\)/g) ?? [], f).toEqual([]);
      expect(s.match(/(?:import\(|fetch\()["'`]https?:/g) ?? [], f).toEqual([]);
    }
  });

  it("uses no cookies, storage or analytics", () => {
    for (const f of jsFiles) {
      const s = read(f);
      for (const bad of ["document.cookie", "localStorage", "sessionStorage", "indexedDB", "sendBeacon", "navigator.serviceWorker"]) expect(s.includes(bad), `${f} ${bad}`).toBe(false);
    }
    expect(index).not.toMatch(/gtag|analytics|googletagmanager|plausible|umami/i);
  });

  it("allows the inline blocks by hash and forbids inline style attributes", () => {
    expect(index).not.toMatch(/\sstyle="/);
    expect(headers).toMatch(/Content-Security-Policy: default-src 'none'; script-src 'self' 'sha256-[^']+'; style-src 'self' 'sha256-[^']+'/);
    expect(headers).toContain("X-Content-Type-Options: nosniff");
    expect(headers).toContain("Referrer-Policy: no-referrer");
    expect(headers).toContain("frame-ancestors 'none'");
  });

  it("keeps all JS within 35 KB gzip, deferred or lazy", () => {
    const total = jsFiles.reduce((n, f) => n + gzipSync(read(f), { level: 9 }).length, 0);
    expect(total).toBeLessThanOrEqual(35 * 1024);
    expect(index).toMatch(/<script src="\/js\/core-[0-9a-f]+\.js" type="module"><\/script>/);
    expect(index).not.toMatch(/<script src="\/js\/tell-/);
  });

  it("gives every image explicit width and height", () => {
    for (const img of index.match(/<img [^>]*>/g) ?? []) {
      expect(img, img).toMatch(/width="\d+"/);
      expect(img, img).toMatch(/height="\d+"/);
      expect(img, img).toMatch(/alt="/);
    }
  });

  it("shows the app version from the committed release.json in every footer (decision 0022)", () => {
    const raw = JSON.parse(readFileSync(SITE + "release.json", "utf8")) as { release: { version: string } | null };
    const label = raw.release ? `Luca ${raw.release.version} · versión de prueba` : "Luca";
    for (const page of [index, privacy, read("/404.html")]) expect(page).toContain(`<footer class="site-footer"><div class="wrap"><span>${label}</span>`);
  });

  it("makes only the verified claims", () => {
    const text = index.replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    for (const s of ["Nequi SMS, correo, notificación", "Lulo Bank SMS, correo, notificación", "Davivienda SMS, correo", "AV Villas SMS", "Nu correo", "RappiCard correo", "Transfiya SMS"]) expect(text).toContain(s);
    expect(text).toContain("Pronto: Bancolombia y DaviPlata.");
    expect(text).toContain("Luca es gratis.");
    // Honest status: Gmail for everyone and SMS on Play still depend on Google (no store badge).
    expect(text).toContain("necesita la verificación de Google");
    expect(text).toContain("Esto pasa en tu navegador. No se envía nada.");
    // Bancolombia/DaviPlata never appear as banks Luca reads today.
    expect(text).not.toMatch(/Bancolombia (SMS|correo|notificación)/);
    for (const bad of [/App Store/i, /descargas/i, /\d[\d.]* usuarios/i, /\d+ ?%/, /anuncio/i, /publicidad/i, /testimonio/i, /(disponible en|desc[aá]rga\w* en|get it on) Google Play/i]) expect(text).not.toMatch(bad);
  });

  it("hides the responsable's name outside a publication build (the published policy carries the rest)", async () => {
    const md2 = "../scripts/markdown";
    const { responsableName } = await import(/* @vite-ignore */ md2);
    const md = readFileSync(SITE + "design/docs/launch/politica-de-privacidad.md", "utf8");
    const name = responsableName(md) as string | null;
    expect(name).toBeTruthy();
    expect(privacy).not.toContain(name!);
    expect(privacy).toContain("[NOMBRE DEL RESPONSABLE]");
    expect(privacy).not.toContain("REVIEW NOTE");
    expect(privacy).toContain("Lista de espera del sitio web");
    // Only the first name signs the founder note.
    const [first, ...rest] = name!.split(/\s+/);
    expect(index).toContain(`${first}, quien hace Luca`);
    for (const part of rest) expect(index).not.toContain(part);
  });
});
