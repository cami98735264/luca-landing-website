/**
 * Builds the public site into dist/ (decision 0018). Inputs, all inside apps/site:
 *   design/   — submodule of the PUBLIC luca-inventory repo: tokens (luca.css, themes.css), logos, privacy-policy draft
 *   public/   — committed static files: font subsets (scripts/subset-fonts.sh), images (scripts/images.ts)
 *   vendor/   — Luca's reader, generated from luca-app (see the header of vendor/luca-tell.js)
 *   web/      — CSS, browser scripts, icons
 * Output: index.html with inlined CSS, simple pages (privacidad, gracias, avisame/*, 404), hashed JS/CSS, _headers.
 */
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { build, transform } from "esbuild";
import { contentSecurityPolicy, securityHeaders } from "../src/headers";
import { indexPage, monthCss, simplePage } from "./page";
import { BANKS, CONTRIB_API, CONTRIBUTIONS_LIVE, contributionsBuilt, SCHEMES, SHOTS, type Bank } from "./site-data";
import { markdownToHtml, privacyHtml } from "./markdown";
import { aportarBody, aportarResultBodies, ideasBody, ideasResultBodies } from "./aportar";
import { loadRelease, RELEASE } from "./release";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const DESIGN = process.env.LUCA_DESIGN_DIR ?? join(SITE, "design");
const DIST = process.env.LUCA_SITE_DIST ?? join(SITE, "dist");
if (!existsSync(join(DESIGN, "tokens/luca.css"))) {
  throw new Error(`Design tokens not found in ${DESIGN}. Run \`git submodule update --init apps/site/design\` (luca-inventory).`);
}

const read = (p: string) => readFileSync(p, "utf8");
const hash = (s: string | Uint8Array) => createHash("sha256").update(s).digest("hex").slice(0, 10);
const b64sha = (s: string) => "sha256-" + createHash("sha256").update(s).digest("base64");

rmSync(DIST, { recursive: true, force: true });
mkdirSync(join(DIST, "js"), { recursive: true });
mkdirSync(join(DIST, "css"), { recursive: true });
cpSync(join(SITE, "public"), DIST, { recursive: true });
cpSync(join(DESIGN, "logos/luca-reversed.svg"), join(DIST, "luca-reversed.svg"));
cpSync(join(DESIGN, "logos/luca-icon.svg"), join(DIST, "favicon.svg"));

/* ---------- CSS: generated tokens + automatic dark mode (no JS) + site styles ---------- */
const tokens = read(join(DESIGN, "tokens/luca.css"));
const themes = read(join(DESIGN, "tokens/themes.css"));
// Bosque dark block → the same values under prefers-color-scheme while no mode was picked (JS sets data-mode on any change).
const darkBlock = /\[data-mode="dark"\], \[data-mode="dark"\] \[data-theme="bosque"\][^{]*\{([^}]*)\}/.exec(themes);
if (!darkBlock) throw new Error("Bosque dark block not found in themes.css");
const SITE_DARK = "--bezel: var(--color-surface-sunken); --shadow: none;";
const autoDark = `@media (prefers-color-scheme: dark) { :root:not([data-mode]) {${darkBlock[1]} ${SITE_DARK} } }
[data-mode="dark"] { ${SITE_DARK} }`;
const cssSrc = [tokens, themes, autoDark, read(join(SITE, "web/site.css")), monthCss()].join("\n");
const css = (await transform(cssSrc, { loader: "css", minify: true, target: ["chrome111", "safari16", "firefox115"] })).code.trim();
const cssFile = `/css/site-${hash(css)}.css`;
writeFileSync(join(DIST, cssFile), css);

/* ---------- JS: the reader chunk first (its URL goes into core), then core ---------- */
const bundle = async (entry: string, define: Record<string, string> = {}) =>
  (await build({ entryPoints: [join(SITE, entry)], bundle: true, format: "esm", platform: "browser", target: ["es2020"], minify: true, write: false, define, legalComments: "none" })).outputFiles[0]!.text;
const tellJs = await bundle("web/js/tell.ts");
const tellFile = `/js/tell-${hash(tellJs)}.js`;
writeFileSync(join(DIST, tellFile), tellJs);
const coreJs = await bundle("web/js/core.ts", { TELL_URL: JSON.stringify(tellFile) });
const coreFile = `/js/core-${hash(coreJs)}.js`;
writeFileSync(join(DIST, coreFile), coreJs);
// Runs before first paint: marks JS (so JS-only controls take their space at once) and the reveal fallback.
const headScript = `document.documentElement.classList.add("js");if(!(window.CSS&&CSS.supports("animation-timeline: view()")))document.documentElement.classList.add("js-io");`;

/* ---------- App version for the footer (decision 0022): the API on publication builds, else the committed release.json ---------- */
const release = await loadRelease({ api: CONTRIB_API, ask: process.env.LUCA_POLICY_PUBLISH === "1" && process.env.LUCA_VERSION_FETCH !== "0" });
RELEASE.current = release.release;

/* ---------- Helpers for the markup ---------- */
const ICONS = JSON.parse(read(join(SITE, "web/icons.json"))).icons as Record<string, [string, Record<string, string>][]>;
const icon = (name: string, cls = "") => {
  const node = ICONS[name];
  if (!node) throw new Error(`icon ${name} missing from web/icons.json`);
  const inner = node.map(([t, a]) => `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
  return `<svg${cls ? ` class="${cls}"` : ""} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;
};
const SIZE = JSON.parse(read(join(SITE, "public/img/shots/size.json"))) as { width: number; height: number };
const shot = (id: string, o: { alt: string; eager?: boolean; scheme?: string; cls?: string }) => {
  const name = (mode: string) => (id === "inicio" ? `inicio-${o.scheme ?? "bosque"}-${mode}` : `${id}-${mode}`);
  for (const m of ["light", "dark"]) for (const ext of ["avif", "webp"]) {
    if (!existsSync(join(SITE, `public/img/shots/${name(m)}.${ext}`))) throw new Error(`missing image ${name(m)}.${ext}: run pnpm images`);
  }
  return `<picture data-shot="${id}"${o.cls ? ` class="${o.cls}"` : ""}>` +
    `<source type="image/avif" media="(prefers-color-scheme: dark)" srcset="/img/shots/${name("dark")}.avif">` +
    `<source type="image/webp" media="(prefers-color-scheme: dark)" srcset="/img/shots/${name("dark")}.webp">` +
    `<source type="image/avif" srcset="/img/shots/${name("light")}.avif">` +
    `<img src="/img/shots/${name("light")}.webp" width="${SIZE.width}" height="${SIZE.height}" alt="${o.alt.replace(/"/g, "&quot;")}" ${o.eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></picture>`;
};
const bankImg = (b: Bank, size: number) => (b.file ? `<img src="/img/banks/${b.id}.webp" width="${size}" height="${size}" alt="" loading="lazy" decoding="async">` : "");

/* ---------- Pages ---------- */
const fontHref = "/fonts/PlusJakartaSans-800ExtraBold.woff2";
const heroPreload = `<link rel="preload" as="image" type="image/avif" href="/img/shots/inicio-bosque-light.avif" media="(prefers-color-scheme: light)" fetchpriority="high">
<link rel="preload" as="image" type="image/avif" href="/img/shots/inicio-bosque-dark.avif" media="(prefers-color-scheme: dark)" fetchpriority="high">`;
const html = indexPage({ icon, shot, bankImg }, { css, headScript, coreJs: coreFile, fontHref, heroPreload });
writeFileSync(join(DIST, "index.html"), html);

const page = (path: string, title: string, description: string, body: string, noindex = true, scripts: string[] = []) => {
  const file = join(DIST, path + ".html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, simplePage({ title, description, cssHref: cssFile, body, noindex, scripts }));
};
const statusCard = (kind: "ok" | "error" | "warn", title: string, text: string) =>
  `<div class="card status-card"><h1>${title}</h1><div class="msg msg-${kind}">${icon(kind === "ok" ? "circle-check" : "info")}<span>${text}</span></div>` +
  `<a class="btn btn-primary" href="/">${icon("arrow-left")}Volver a Luca</a></div>`;
const retryForm = `<form class="wl" id="avisame" action="/avisame" method="post">` +
  `<label class="field-label" for="avisame-correo">Tu correo</label><div class="row"><input id="avisame-correo" name="correo" type="email" autocomplete="email" required maxlength="254" placeholder="tucorreo@ejemplo.com">` +
  `<button class="btn btn-primary" type="submit">Avísame cuando salga</button></div>` +
  `<label class="consent"><input type="checkbox" name="consentimiento" value="on" required> <span>Acepto que Luca guarde mi correo para avisarme cuando salga, como dice la <a href="/privacidad">política de privacidad</a>.</span></label>` +
  `<div class="hp" aria-hidden="true"><label for="avisame-web">No llenes este campo</label><input id="avisame-web" name="sitio_web" type="text" tabindex="-1" autocomplete="off"></div></form>`;

page("gracias", "Listo · Luca", "Te avisamos cuando Luca salga.",
  statusCard("ok", "Listo. Te avisamos cuando Luca salga.", "Solo te escribiremos para eso. Si quieres que borremos tu correo, escribe a <a href=\"mailto:privacidad@luca.web-projects.app\">privacidad@luca.web-projects.app</a>."));
page("avisame/revisa", "Revisa tus datos · Luca", "Falta algo para guardar tu correo.",
  `<div class="card status-card"><h1>Falta algo para guardar tu correo</h1><div class="msg msg-error">${icon("info")}<span>Revisa tu correo: parece que le falta algo, como la @. Y marca la casilla para que podamos guardarlo.</span></div>${retryForm}</div>`);
page("avisame/espera", "Espera unos minutos · Luca", "Recibimos varios intentos seguidos.",
  statusCard("warn", "Espera unos minutos", "Recibimos varios intentos seguidos desde tu conexión. Espera unos minutos y vuelve a intentarlo."));
page("avisame/error", "No pudimos guardar tu correo · Luca", "Intenta otra vez en un rato.",
  statusCard("error", "No pudimos guardar tu correo", "Intenta otra vez en un rato."));
page("404", "No encontramos esta página · Luca", "Esta página no existe.",
  statusCard("warn", "No encontramos esta página", "Puede que el enlace esté mal escrito."));
const policy = privacyHtml(read(join(DESIGN, "docs/launch/politica-de-privacidad.md")), process.env.LUCA_POLICY_PUBLISH === "1");
page("privacidad", "Política de privacidad · Luca", "Cómo trata Luca tus datos personales, según la Ley 1581 de 2012.", `<article class="prose">${policy}</article>`, false);

/* ---------- Aportar muestras + Envíanos una idea (decision 0020 §2, §8, §9) ----------
 * One switch (owner, 2026-12-18): until policy 1.3 is approved and CONTRIBUTIONS_LIVE is on, none of these pages exist
 * (they 404) and nothing links to them; the API refuses submissions while CONTRIBUTIONS_OPEN is unset.
 * LUCA_CONTRIBUTIONS_PREVIEW=1 builds them noindex for local checks. */
let aportarJs = "";
let ideasJs = "";
if (contributionsBuilt()) {
  const hidden = !CONTRIBUTIONS_LIVE; // a preview build is never indexed
  aportarJs = await bundle("web/js/aportar.ts");
  const aportarFile = `/js/aportar-${hash(aportarJs)}.js`;
  writeFileSync(join(DIST, aportarFile), aportarJs);
  const r = aportarResultBodies(icon);
  page("aportar", "Ayúdanos a leer tu banco · Luca", "Mándanos capturas de las alertas de tu banco para que Luca aprenda a leerlo.", aportarBody(icon), hidden, [aportarFile]);
  page("aportar/gracias", "Gracias · Luca", "Recibimos tu muestra.", r.gracias);
  page("aportar/revisa", "No pudimos recibir tu muestra · Luca", "Revisa los datos e inténtalo otra vez.", r.revisa, true, [aportarFile]);
  const terms = read(join(DESIGN, "docs/launch/condiciones-aportes.md")).replace(/^>.*\n+/, "");
  page("aportar/condiciones", "Condiciones para aportar muestras e ideas · Luca", "Qué pasa con las capturas e ideas que nos envías.", `<article class="prose">${markdownToHtml(terms)}</article>`, hidden);

  ideasJs = await bundle("web/js/ideas.ts");
  const ideasFile = `/js/ideas-${hash(ideasJs)}.js`;
  writeFileSync(join(DIST, ideasFile), ideasJs);
  const ir = ideasResultBodies(icon);
  page("ideas", "Envíanos una idea · Luca", "¿Qué le falta a Luca? Cuéntanos tu idea.", ideasBody(icon), hidden, [ideasFile]);
  page("ideas/gracias", "Gracias · Luca", "Recibimos tu idea.", ir.gracias);
  page("ideas/revisa", "No pudimos recibir tu idea · Luca", "Revisa los datos e inténtalo otra vez.", ir.revisa, true, [ideasFile]);
}

writeFileSync(join(DIST, "robots.txt"), "User-agent: *\nAllow: /\n");

/* ---------- Security headers for the static assets ---------- */
const csp = contentSecurityPolicy([b64sha(css)], [b64sha(headScript)], contributionsBuilt() ? [new URL(CONTRIB_API).origin] : []);
const headerLines = Object.entries({ ...securityHeaders(csp) }).map(([k, v]) => `  ${k}: ${v}`).join("\n");
writeFileSync(join(DIST, "_headers"), `/*\n${headerLines}\n\n/js/*\n  Cache-Control: public, max-age=31536000, immutable\n/css/*\n  Cache-Control: public, max-age=31536000, immutable\n/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/img/*\n  Cache-Control: public, max-age=604800\n`);

/* ---------- Report ---------- */
const gz = (s: string) => gzipSync(s, { level: 9 }).length;
const report = {
  coreJs: { file: coreFile, bytes: coreJs.length, gzip: gz(coreJs) },
  tellJs: { file: tellFile, bytes: tellJs.length, gzip: gz(tellJs) },
  headScript: { bytes: headScript.length, gzip: gz(headScript) },
  totalJsGzip: gz(coreJs) + gz(tellJs) + gz(headScript) + (aportarJs ? gz(aportarJs) : 0) + (ideasJs ? gz(ideasJs) : 0),
  aportarJs: aportarJs ? { bytes: aportarJs.length, gzip: gz(aportarJs) } : null,
  ideasJs: ideasJs ? { bytes: ideasJs.length, gzip: gz(ideasJs) } : null,
  css: { bytes: css.length, gzip: gz(css) },
  indexHtml: { bytes: html.length, gzip: gz(html) },
  schemes: SCHEMES.length, shots: SHOTS.length, banks: BANKS.length,
  appVersion: { version: release.release?.version ?? null, source: release.source },
};
writeFileSync(join(SITE, ".build-report.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
