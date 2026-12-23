/**
 * Builds the site into a temp folder and checks the promises the page makes about itself (decision 0018):
 * no third-party requests, no cookies or storage, a CSP that matches the inline blocks, the JS budget, images with
 * explicit sizes, only verified claims, and no personal data in the privacy page of a non-publication build.
 * v2 (2026-12-18): the demo video (self-hosted, within budget, never autoplays, captions track) and a short page.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";

const SITE = new URL("..", import.meta.url).pathname;
const DIST = SITE + ".test-dist";
let index = "";
let privacy = "";
let headers = "";
let jsFiles: string[] = [];
let pruebalo = "";
const read = (p: string) => readFileSync(DIST + p, "utf8");

beforeAll(async () => {
  process.env.LUCA_SITE_DIST = DIST;
  delete process.env.LUCA_POLICY_PUBLISH;
  const build = "../scripts/build.ts";
  await import(/* @vite-ignore */ build);
  index = read("/index.html");
  privacy = read("/privacidad.html");
  headers = read("/_headers");
  pruebalo = read("/pruebalo.html");
  jsFiles = readdirSync(DIST + "/js").map((f) => "/js/" + f);
}, 60_000);

describe("site build", () => {
  it("writes every page", () => {
    for (const p of ["/index.html", "/pruebalo.html", "/video/luca.mp4", "/video/luca.webm", "/video/luca-poster.webp", "/video/luca.es.vtt", "/privacidad.html", "/gracias.html", "/avisame/revisa.html", "/avisame/espera.html", "/avisame/error.html", "/404.html", "/_headers", "/favicon.svg", "/luca-reversed.svg"]) {
      expect(existsSync(DIST + p), p).toBe(true);
    }
  });

  it("requests nothing from other origins", () => {
    const files = ["/index.html", "/pruebalo.html", "/privacidad.html", "/gracias.html", ...jsFiles, ...readdirSync(DIST + "/css").map((f) => "/css/" + f)];
    for (const f of files) {
      const s = read(f);
      // Resources (src, srcset, stylesheet/preload links, CSS url(), imports, fetch) must be same-origin paths.
      expect(s.match(/(?:src|srcset|poster)="(?!\/)[^"]*"/g) ?? [], f).toEqual([]);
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
    // Luca's reader loads only on /pruebalo.
    expect(index).not.toMatch(/\/js\/pruebalo-/);
    expect(pruebalo).toMatch(/<script src="\/js\/pruebalo-[0-9a-f]+\.js" type="module"><\/script>/);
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
    expect(text).toContain("Luca es gratis");
    // Honest status: Gmail for everyone and SMS on Play still depend on Google (no store badge).
    expect(text).toContain("necesita la verificación de Google");
    expect(pruebalo.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ")).toContain("Esto pasa en tu navegador. No se envía nada.");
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

  it("the hero's phone animates over the pictures it was measured on (node scripts/hero.mjs)", () => {
    type Box = [number, number, number, number];
    const g = JSON.parse(readFileSync(SITE + "public/img/hero.json", "utf8")) as Record<"antes" | "despues", { list: Box; row: Box; balance: Box; tabs: Box }>;
    const css = readFileSync(SITE + "web/site.css", "utf8"), at = (n: number) => `calc(100cqw * ${Math.round(n * 10) / 10} / 390)`;
    const rule = (sel: string) => css.slice(css.indexOf(sel + " {"), css.indexOf("}", css.indexOf(sel + " {")));
    expect(g.antes.balance).toEqual(g.despues.balance);
    expect(rule(".p-saldo")).toContain(`top: ${at(g.antes.balance[1])}; height: ${at(g.antes.balance[3])}`);
    expect(rule(".portada > .p-caja")).toContain(`top: ${at(g.antes.list[1])}; height: ${at(g.antes.tabs[1] - g.antes.list[1])}`);
    expect(rule(".portada > .p-nueva")).toContain(`top: ${at(g.despues.row[1])}; height: ${at(g.despues.row[3])}`);
    expect(css).toContain(`translateY(${at(g.antes.row[3])})`);
  });

  it("shows the real-app video: self-hosted, within budget, never autoplays, captions track, no-JS stills", () => {
    const video = index.match(/<video [^>]*>/)?.[0] ?? "";
    expect(video).toMatch(/preload="none"/);
    expect(video).toMatch(/\scontrols\b/);
    expect(video).toMatch(/poster="\/video\/luca-poster\.webp"/);
    expect(video).not.toMatch(/autoplay/);
    expect(index).toMatch(/<track kind="captions" srclang="es" label="Español" src="\/video\/luca\.es\.vtt">/);
    expect(index).toMatch(/<source src="\/video\/luca\.webm" type='video\/webm; codecs="vp9"'>/);
    expect(index).toMatch(/<source src="\/video\/luca\.mp4" type="video\/mp4">/);
    expect(headers).toContain("media-src 'self'");
    for (const f of ["/video/luca.mp4", "/video/luca.webm"]) expect(statSync(DIST + f).size, f).toBeLessThanOrEqual(3 * 1024 * 1024);
    const meta = JSON.parse(read("/video/video.json")) as { duration: number; steps: { step: number; captions: string[] }[] };
    expect(meta.duration).toBeGreaterThanOrEqual(30);
    expect(meta.duration).toBeLessThanOrEqual(60);
    const vtt = read("/video/luca.es.vtt");
    expect(vtt.startsWith("WEBVTT")).toBe(true);
    for (const s of meta.steps) for (const c of s.captions) expect(vtt).toContain(c);
    // The page's steps are the video's steps, each with a button that plays from its cue.
    expect(index.match(/data-seek="/g)?.length).toBe(meta.steps.length);
    expect(index).toMatch(/<noscript><ol class="stills"/);
  });

  it("stays short: one idea per place (v2 limits)", () => {
    const main = index.slice(index.indexOf("<main"), index.indexOf("</main>")).replace(/<(style|script|noscript)[^>]*>[\s\S]*?<\/\1>/g, " ").replace(/<[^>]+>/g, " ");
    const words = (main.match(/[\p{L}\p{N}$][\p{L}\p{N}$.,'’%-]*/gu) ?? []).length;
    expect(words).toBeLessThanOrEqual(650);
    expect(index.match(/<section /g)?.length).toBeLessThanOrEqual(6);
    expect(index.match(/<form class="wl"/g)?.length).toBe(2);
  });
});
