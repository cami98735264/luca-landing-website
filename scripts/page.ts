/**
 * The landing page markup (design/docs/site/landing-page.md, decision 0018; v2 2026-12-18: the demo video + one idea
 * per place). Pure functions: the build passes the helpers (icons, bank marks, CSS) and the video's metadata
 * (public/video/video.json) and writes dist/index.html. Every key sentence is real text in the page, also without JS.
 */
import { BANKS, CONTRIBUTIONS_LIVE, DEFAULT_ACCOUNT_BANKS, EXTRAS, STEPS, type Bank } from "./site-data";
import { RELEASE, versionText } from "./release";

export type Helpers = {
  icon: (name: string, cls?: string) => string;
  bankImg: (b: Bank, size: number) => string;
};

/** public/video/video.json, written by luca-app scripts/site-video/encode.mjs. */
export type VideoMeta = {
  width: number; height: number; duration: number; poster: string; vtt: string;
  mp4: { file: string; bytes: number }; webm: { file: string; bytes: number };
  stillSize: { width: number; height: number };
  steps: { step: number; start: number; still: string; captions: string[] }[];
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const bank = (id: string) => BANKS.find((b) => b.id === id)!;

export function waitlistForm(id: string, h: Helpers, onBrand = true): string {
  return `<form class="wl" id="${id}" action="/avisame" method="post" data-wl>
  <label class="field-label" for="${id}-correo">Tu correo</label>
  <div class="row">
    <input id="${id}-correo" name="correo" type="email" inputmode="email" autocomplete="email" required maxlength="254" placeholder="tucorreo@ejemplo.com" aria-describedby="${id}-msg">
    <button class="btn ${onBrand ? "btn-onbrand" : "btn-primary"} magnetic" type="submit">Avísame cuando salga</button>
  </div>
  <label class="consent"><input type="checkbox" name="consentimiento" value="on" required> <span>Acepto que Luca guarde mi correo para avisarme cuando salga, como dice la <a href="/privacidad">política de privacidad</a>.</span></label>
  <div class="hp" aria-hidden="true"><label for="${id}-web">No llenes este campo</label><input id="${id}-web" name="sitio_web" type="text" tabindex="-1" autocomplete="off"></div>
  <div class="msg" id="${id}-msg" role="status" aria-live="polite"></div>
  <p class="privacy-line">${h.icon("shield-check")}Sin cookies, sin rastreadores. Solo tu correo, para avisarte.</p>
  <p class="wl-count" data-wl-count hidden></p>
</form>`;
}

const NAV = `<a href="#como-funciona">Cómo funciona</a><a href="#bancos">Bancos</a><a href="#privacidad">Privacidad</a><a href="#preguntas">Preguntas</a>${CONTRIBUTIONS_LIVE ? '<a href="/aportar">Aporta muestras</a>' : ""}`;

/** The demo video (real app footage, luca-app scripts/site-video): poster + play, never autoplays, captions burned in + VTT. */
export type DemoOpen = { js: string; manifest: string; aviso: { title: string; text: string } };
/** The hero's phone. With JS it opens the interactive demo (web/js/demo/); the video is what plays without JS or if that fails. */
function demoVideo(h: Helpers, v: VideoMeta, d: DemoOpen): string {
  const secs = Math.round(v.duration);
  return `<figure class="demo" aria-labelledby="video-titulo" data-demo="${d.js}" data-manifiesto="${d.manifest}">
  <div class="demo-frame"><div class="fono">
    <video id="demo-video" controls preload="none" playsinline width="${v.width}" height="${v.height}" poster="/video/${v.poster}" aria-describedby="pasos">
      <source src="/video/${v.webm.file}" type='video/webm; codecs="vp9"'>
      <source src="/video/${v.mp4.file}" type="video/mp4">
      <track kind="captions" srclang="es" label="Español" src="/video/${v.vtt}">
      <p>Tu navegador no reproduce el video. <a href="/video/${v.mp4.file}">Descárgalo (MP4)</a>.</p>
    </video>
    <div class="portada js-only">
      <img src="/img/hero-despues.webp" width="640" height="1385" alt="Inicio de Luca, con la compra en Rappi ya anotada" fetchpriority="high">
      <span class="p-saldo" aria-hidden="true"></span><span class="p-nueva" aria-hidden="true"></span><span class="p-caja" aria-hidden="true"><i class="p-lista"></i></span>
      <button type="button" class="p-toca" data-abre="inicio" aria-label="Probar la demo en este teléfono"></button>
      <button type="button" class="hero-aviso" data-abre="aviso"><img src="/favicon.svg" width="36" height="36" alt=""><span><strong>${esc(d.aviso.title)}</strong> ${esc(d.aviso.text)}</span></button>
    </div>
  </div></div>
  <figcaption id="video-titulo"><span class="js-only" data-pie-demo>Toca el teléfono: Luca te responde. Los datos son de ejemplo.</span><span class="no-js-only" data-pie-video>Así funciona Luca: la app real, ${secs} segundos, con subtítulos y sin sonido.</span></figcaption>
</figure>`;
}

export function indexPage(h: Helpers, opts: { css: string; headScript: string; coreJs: string; video: VideoMeta; demo: DemoOpen }): string {
  const v = opts.video;
  const starts = new Map(v.steps.map((s) => [s.step, s.start]));
  const channelsRows = BANKS.filter((b) => !b.pronto).map((b) => `<tr><td><span class="bank-cell">${b.file ? h.bankImg(b, 28) : '<span class="noimg" aria-hidden="true"></span>'}${esc(b.name)}</span></td><td>${b.channels.join(", ")}</td></tr>`).join("\n");
  const steps = STEPS.map((s) => {
    const t = starts.get(s.step);
    if (t === undefined) throw new Error(`video.json has no step ${s.step}`);
    return `<li class="step" data-step="${s.step}"><div><h3 class="h3">${esc(s.title)}</h3><p>${esc(s.text)}</p></div><button type="button" class="seek js-only" data-seek="${t}" aria-label="Probar el paso ${s.step} en la demo">${h.icon("play")}Pruébalo</button></li>`;
  }).join("\n");
  const stills = v.steps.map((s) => `<li><img src="/video/${s.still}" width="${v.stillSize.width}" height="${v.stillSize.height}" alt="Paso ${s.step} del video: ${esc(s.captions.join(" "))}" loading="lazy" decoding="async"></li>`).join("");
  const extras = EXTRAS.map((e) => `<li>${h.icon(e.icon)}<span>${esc(e.text)}</span></li>`).join("\n");

  return `<!doctype html>
<html lang="es-CO" data-theme="bosque">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Luca · Tus gastos se anotan solos</title>
<meta name="description" content="Luca lee en tu celular Android las alertas de Nequi, Davivienda, Nu y otros bancos, y anota cada movimiento por ti. Gratis y sin claves de tu banco. Prueba la demo aquí mismo.">
<meta name="theme-color" content="#0F3B28">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${["400Regular", "500Medium", "700Bold", "800ExtraBold"].map((w) => `<link rel="preload" href="/fonts/PlusJakartaSans-${w}.woff2" as="font" type="font/woff2" crossorigin>`).join("\n")}
<link rel="preload" as="image" href="/img/hero-despues.webp" fetchpriority="high">
<script>${opts.headScript}</script>
<style>${opts.css}</style>
<script src="${opts.coreJs}" type="module"></script>
</head>
<body>
<a class="skip" href="#contenido">Saltar al contenido</a>
<header class="site-header">
  <div class="wrap">
    <a class="wordmark" href="#inicio" aria-label="Luca, inicio"><img src="/luca-reversed.svg" alt="luca." width="73" height="26"></a>
    <nav class="nav" aria-label="Secciones">${NAV}</nav>
    <div class="header-actions">
      <details class="menu"><summary class="icon-btn" aria-label="Secciones">${h.icon("menu")}</summary>
        <nav class="menu-panel" aria-label="Secciones">${NAV}</nav>
      </details>
      <button type="button" class="icon-btn mode-btn js-only" aria-pressed="false" aria-label="Modo oscuro" data-mode-toggle>${h.icon("moon", "sun")}${h.icon("sun", "moon")}</button>
      <a class="btn btn-onbrand" href="#avisame-final">Avísame</a>
    </div>
  </div>
</header>
<div class="progress" aria-hidden="true"><span></span></div>

<main id="contenido">
<section class="hero brand" id="inicio" aria-labelledby="titulo">
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <h1 class="display" id="titulo">Tus gastos se anotan solos<span class="sr-only">.</span><span class="dot dot-in" aria-hidden="true"></span></h1>
      <p class="lead">Luca lee en tu celular Android las alertas que te mandan Nequi, Davivienda, Nu y otros bancos, y anota cada movimiento por ti.</p>
      <ul class="facts-row" role="list">
        <li>${h.icon("gift")}Luca es gratis</li>
        <li>${h.icon("key-round")}Sin claves de tu banco</li>
        <li>${h.icon("lock")}Tus movimientos solo los ves tú</li>
      </ul>
      <div class="prueba js-only"><button type="button" class="btn btn-accent" data-abre="inicio">${h.icon("play")}<span>Probar la demo</span></button><p>Sin instalar nada. A tu ritmo, con voz o sin ella.</p></div>
      ${waitlistForm("avisame", h)}
    </div>
    <div class="hero-visual" id="video">
      ${demoVideo(h, v, opts.demo)}
    </div>
  </div>
</section>

<section class="section" id="como-funciona" aria-labelledby="pasos-titulo">
  <div class="wrap how">
    <div>
      <h2 class="h2" id="pasos-titulo">Lo que haces con Luca</h2>
      <ol class="steps" id="pasos" role="list">
${steps}
      </ol>
      <noscript><ol class="stills" role="list" aria-label="El video, paso a paso">${stills}</ol></noscript>
    </div>
    <div class="also">
      <h3 class="h3">Y también</h3>
      <ul class="extras" role="list">
${extras}
      </ul>
      <a class="try-link" href="/pruebalo">${h.icon("scan-text")}Prueba el lector de Luca en tu navegador</a>
    </div>
  </div>
</section>

<section class="section" id="bancos" aria-labelledby="bancos-titulo">
  <div class="wrap">
    <h2 class="h2" id="bancos-titulo">Bancos que Luca lee hoy</h2>
    <div class="honest">
    <div>
      <table class="banks-table" aria-labelledby="bancos-titulo">
        <thead><tr><th scope="col">Banco</th><th scope="col">Por dónde</th></tr></thead>
        <tbody>
${channelsRows}
        </tbody>
      </table>
    </div>
    <div class="facts">
      <p><strong>Transferencias Bre-B:</strong> desde Nequi, Davivienda y Lulo Bank.</p>
      <p><strong>Saldos desde tus extractos:</strong> Davivienda, Nequi, Nu, RappiCard, RappiCuenta, AV Villas y Global66.</p>
      <p><strong>Pronto:</strong> Bancolombia y DaviPlata.</p>${CONTRIBUTIONS_LIVE ? `
      <p>¿Tu banco no está? <a href="/aportar">Ayúdanos a leerlo</a>.</p>` : ""}
    </div>
    </div>
  </div>
</section>

<section class="section brand" id="privacidad" aria-labelledby="privacidad-titulo">
  <div class="wrap trust-grid">
    <h2 class="h2" id="privacidad-titulo">Lo que Luca nunca hace</h2>
    <div>
      <h3>Luca nunca…</h3>
      <ul class="never" role="list">
        <li>${h.icon("ban")}mueve tu plata: no tiene botón para transferir.</li>
        <li>${h.icon("phone-off")}te llama.</li>
        <li>${h.icon("message-square-off")}te pide códigos por mensaje.</li>
      </ul>
      <p class="lead">Tus movimientos se guardan cifrados en tu celular. Tu respaldo sale cifrado: nuestro servidor no lo puede leer.</p>
      <p class="lead">Nuestra <a href="/privacidad">política de privacidad</a> sigue la Ley 1581 de 2012.</p>
    </div>
  </div>
</section>

<section class="section" id="preguntas" aria-labelledby="faq-titulo">
  <div class="wrap">
    <div class="section-head"><h2 class="h2" id="faq-titulo">Preguntas</h2></div>
    <div class="faq">
      <details><summary>¿Qué pasa si cambio de celular o borro la app?${h.icon("chevron-down")}</summary><p>Con tu cuenta y tu código de recuperación, vuelve todo. Sin cuenta, tus datos viven solo en ese celular y se pierden si borras la app.</p></details>
      <details><summary>¿Hay app para iPhone?${h.icon("chevron-down")}</summary><p>Todavía no. Después vienen la Play Store, más bancos e iPhone. Sin fechas todavía.</p></details>${CONTRIBUTIONS_LIVE ? `
      <details><summary>¿Y si mi banco no está?${h.icon("chevron-down")}</summary><p>Mándanos capturas de sus alertas y aprendemos a leerlo: <a href="/aportar">ayúdanos a leer tu banco</a>. Mientras tanto, esos movimientos se los cuentas a Luca.</p></details>
      <details><summary>¿Le falta algo a Luca?${h.icon("chevron-down")}</summary><p>Cuéntanos: <a href="/ideas">envíanos una idea</a>. La leemos nosotros, las personas que hacemos Luca.</p></details>` : ""}
    </div>
    <p class="ask">¿Preguntas? Escríbenos a <a href="mailto:soporte@luca.web-projects.app">soporte@luca.web-projects.app</a></p>
  </div>
</section>
<section class="section brand closing" id="cierre" aria-labelledby="cierre-titulo">
  <div class="wrap">
    <h2 class="display" id="cierre-titulo">Avísame cuando salga<span class="sr-only">.</span><span class="dot rest" aria-hidden="true"></span></h2>
    <p class="lead status">Luca está en prueba. Leer Gmail para cualquier persona necesita la verificación de Google, y leer SMS desde la Play Store, la aprobación de Google Play; por ahora funciona solo para quienes invitamos.</p>
    ${waitlistForm("avisame-final", h)}
    <figure class="founder-line"><blockquote><p>«Hice Luca porque quería saber en qué se me iba la plata sin anotar cada gasto.»</p></blockquote><figcaption>— Cristián, quien hace Luca</figcaption></figure>
  </div>
</section>

</main>
${footer()}
</body>
</html>
`;
}

/** /pruebalo (v1 chapter 5, moved to its own page in v2): Luca's real reader in the browser; the static example works without JS. */
export function pruebaloBody(h: Helpers): string {
  const accounts = DEFAULT_ACCOUNT_BANKS.map((id) => bank(id).account!.name).concat("Efectivo");
  return `<div class="try">
  <div class="section-head">
    <p class="eyebrow">Pruébalo</p>
    <h1 class="h2">¿Pagaste en efectivo? Cuéntaselo.</h1>
    <p class="lead">Escribe un movimiento como se lo dirías a un amigo. Luca lo vuelve un borrador y te pregunta lo que falte. Nada se guarda sin tu OK.</p>
    <p class="local-line">${h.icon("lock")}Esto pasa en tu navegador. No se envía nada.</p>
  </div>
  <div class="card try-box" data-try>
    <form class="try-form js-only" data-try-form>
      <label for="frase">Cuéntale a Luca</label>
      <div class="row"><input id="frase" name="frase" type="text" autocomplete="off" maxlength="300" placeholder="pagué 25 mil de almuerzo con Nequi" aria-describedby="cuentas-ejemplo"><button class="btn btn-primary" type="submit">Leer</button></div>
    </form>
    <div class="chips js-only" role="group" aria-label="Frases de ejemplo">
      <button type="button" class="chip sugg" data-sugg>le presté 50 mil a mi hermano</button>
      <button type="button" class="chip sugg" data-sugg>compré mercado por 180 mil y 12 mil de taxi</button>
      <button type="button" class="chip sugg" data-sugg>me pagaron 3 millones de nómina</button>
    </div>
    <p class="accounts-line js-only" id="cuentas-ejemplo">Cuentas de ejemplo: <span data-accounts>${accounts.join(", ")}</span>.</p>
    <div data-try-out aria-live="polite">
      <p class="example-tag">Ejemplo: “pagué 25 mil de almuerzo con Nequi”</p>
      <div class="drafts"><article class="draft">
        <div class="top"><p class="title">Almuerzo</p><p class="amount">−$25.000</p></div>
        <dl><div><dt>Tipo</dt><dd>Gasto</dd></div><div><dt>Categoría</dt><dd>Comida fuera</dd></div><div><dt>Cuenta</dt><dd>Nequi</dd></div><div><dt>Fecha</dt><dd>Hoy</dd></div></dl>
        <p class="by">Entendido por: Lector de Luca</p>
      </article></div>
    </div>
  </div>
  <p class="try-back"><a class="try-link" href="/#como-funciona">${h.icon("arrow-left")}Volver a ver cómo funciona Luca</a></p>
</div>`;
}

export function footer(): string {
  return `<footer class="site-footer"><div class="wrap"><span>${esc(versionText(RELEASE.current))}</span><span>Sin cookies ni analítica</span><a href="/privacidad">Política de privacidad</a><a href="/eliminar-cuenta">Eliminar tu cuenta</a>${CONTRIBUTIONS_LIVE ? '<a href="/aportar">Aporta muestras de tu banco</a><a href="/ideas">Envíanos una idea</a>' : ""}<a href="mailto:soporte@luca.web-projects.app">soporte@luca.web-projects.app</a><p class="disclaimer">Luca no está afiliado a los bancos que muestra; sus marcas son de sus dueños.</p></div></footer>`;
}

/** Shell for the simple pages (privacy, waitlist results, 404). External CSS only. */
export function simplePage(opts: { title: string; description: string; cssHref: string; body: string; noindex?: boolean; scripts?: string[] }): string {
  return `<!doctype html>
<html lang="es-CO" data-theme="bosque">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(opts.title)}</title>
<meta name="description" content="${esc(opts.description)}">
${opts.noindex ? '<meta name="robots" content="noindex">\n' : ""}<meta name="theme-color" content="#0F3B28">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${opts.cssHref}">
${(opts.scripts ?? []).map((s) => `<script src="${s}" type="module"></script>\n`).join("")}</head>
<body>
<a class="skip" href="#contenido">Saltar al contenido</a>
<header class="site-header"><div class="wrap"><a class="wordmark" href="/" aria-label="Luca, inicio"><img src="/luca-reversed.svg" alt="luca." width="73" height="26"></a><div class="header-actions"><a class="btn btn-onbrand" href="/#avisame">Volver al inicio</a></div></div></header>
<main id="contenido" class="page"><div class="wrap">
${opts.body}
</div></main>
${footer()}
</body>
</html>
`;
}
