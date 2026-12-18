/**
 * The landing page markup (design/docs/site/landing-page.md, decision 0018). Pure functions: the build passes the
 * helpers (icons, pictures, CSS) and writes dist/index.html. Every key sentence is real text in the page, also
 * without JS; animations only decorate it.
 */
import { ALERTS, BANKS, CONTRIBUTIONS_LIVE, DEFAULT_ACCOUNT_BANKS, MONTH, SCHEMES, SHOTS, cop, type Bank } from "./site-data";
import { RELEASE, versionText } from "./release";

export type Helpers = {
  icon: (name: string, cls?: string) => string;
  /** <picture> for a screen shot (light + dark sources, explicit size). */
  shot: (id: string, opts: { alt: string; eager?: boolean; scheme?: string; cls?: string }) => string;
  bankImg: (b: Bank, size: number) => string;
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

function bankChips(h: Helpers): string {
  return BANKS.map((b) => `<button type="button" class="chip${b.file ? "" : " text-only"}" aria-pressed="false" data-bank="${b.id}">${b.file ? h.bankImg(b, 24).replace("<img", '<img class="logo"') : ""}${esc(b.name)}${b.pronto ? ' <span class="tag">Pronto</span>' : ""}${h.icon("check", "check")}</button>`).join("\n");
}

function alertCards(h: Helpers): string {
  const cards = ALERTS.map((a, i) => {
    const b = bank(a.bank);
    return `<article class="alert-card depth d${(i % 3) + 1}${i % 3 === 1 ? " back" : ""}" data-bank="${b.id}">
  <header>${b.file ? h.bankImg(b, 24) : ""}<span>${esc(b.name)} · ${a.channel}</span><span class="time">${a.time}</span></header>
  ${a.subject ? `<p class="subject">${esc(a.subject)}</p>` : ""}<p class="text">${esc(a.text)}</p>
</article>`;
  });
  cards.splice(3, 0, `<article class="alert-card note depth" data-bank="efectivo"><header>${h.icon("banknote")}<span>Efectivo</span></header><p class="text">El tinto, el bus, la tienda… no queda en ningún lado.</p></article>`);
  cards.push(`<div class="scrap depth d3 back"><table><tbody><tr><td>Almuerzo</td><td>15.000</td></tr><tr><td>Taxi</td><td>12.000</td></tr><tr><td>Mercado</td><td>¿?</td></tr><tr><td>…</td><td></td></tr></tbody></table></div>`);
  cards.push(`<div class="scrap depth d2 back"><p class="scrawl">Notas: almuerzo 15, taxi 12, ¿y el resto?</p></div>`);
  return cards.join("\n");
}

function sceneRows(h: Helpers): string {
  const row = (cls: string, img: string, v1: string, v2: string | null, amount: string, extra = "") =>
    `<div class="pu-row ${cls}"${cls === "r-a2" || cls === "r-c" ? ' aria-hidden="true"' : ""}>${extra}${img}<div class="t">${v2 ? `<div class="v-stack"><span class="v v-1" aria-hidden="true">${v1}</span><span class="v v-2">${v2}</span></div>` : v1}</div>${amount}</div>`;
  const img = (id: string) => h.bankImg(bank(id), 30);
  return [
    row("r-a", img("davivienda"),
      `<b>Supermercado</b> <span>Davivienda · SMS · 5:47 p. m.</span>`,
      `<b>Supermercado</b> <span>Davivienda · SMS y correo</span> <span class="tag">Cuenta una vez</span>`,
      `<span class="amount">−$180.000</span>`, `<span class="pulse" aria-hidden="true"></span>`),
    row("r-a2", img("davivienda"), `<b>Supermercado</b> <span>Davivienda · correo · 5:48 p. m.</span>`, null, `<span class="amount">−$180.000</span>`),
    row("r-b", img("nequi"),
      `<b>Envío por Bre-B</b> <span>Nequi · correo</span>`,
      `<b>Pago Tarjeta Nu</b> <span>Nequi → Nu</span> <span class="tag">Entre tus cuentas</span>`,
      `<span class="amount transfer">⇄ $250.000</span>`),
    row("r-c", img("nu"), `<b>Pago recibido</b> <span>Nu · correo</span>`, null, `<span class="amount transfer">$250.000</span>`),
    row("r-e", img("nequi"), `<b>Rappi</b> <span>Nequi · SMS · 1:24 p. m.</span>`, null, `<span class="amount">−$42.900</span>`),
    row("r-f", img("nequi"), `<b>Bre-B de Camila</b> <span>Nequi · notificación</span>`, null, `<span class="amount income">+$45.000</span>`),
  ].join("\n");
}

function monthBars(): string {
  const max = 1_200_000;
  return MONTH.categories.map((c) => `<li class="bar" data-cat="${c.id}"${c.amount ? "" : " hidden"}>
  <span class="name"><span class="sw c-${c.color}" aria-hidden="true"></span>${c.name}</span><span class="amount" data-amt>${cop(c.amount, "none")}</span>
  <span class="track" aria-hidden="true"><span class="fill c-${c.color}" data-w="${(c.amount / max).toFixed(4)}"></span></span>
</li>`).join("\n");
}

export function indexPage(h: Helpers, opts: { css: string; headScript: string; coreJs: string; fontHref: string; heroPreload: string }): string {
  const spent = MONTH.categories.reduce((s, c) => s + c.amount, 0);
  const left = MONTH.income - spent;
  const budgetUsed = MONTH.categories.find((c) => c.id === MONTH.budget.category)!.amount;
  const defaultAccounts = DEFAULT_ACCOUNT_BANKS.map((id) => bank(id).account!.name).concat("Efectivo");
  const channelsRows = BANKS.filter((b) => !b.pronto).map((b) => `<tr><td><span class="bank-cell">${b.file ? h.bankImg(b, 28) : '<span class="noimg" aria-hidden="true"></span>'}${esc(b.name)}</span></td><td>${b.channels.join(", ")}</td></tr>`).join("\n");
  const shotSteps = SHOTS.map((s, i) => `<li class="tour-step" data-shot="${s.id}">
  <div><span class="tour-num" aria-hidden="true">${i + 1}</span><h3>${esc(s.title)}</h3><p>${esc(s.caption)}</p></div>
  <div class="phone">${h.shot(s.id, { alt: s.alt })}</div>
</li>`).join("\n");
  const tourPhone = SHOTS.map((s, i) => h.shot(s.id, { alt: s.alt, cls: i === 0 ? "on" : "" })).join("\n");

  return `<!doctype html>
<html lang="es-CO" data-theme="bosque">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Luca · Por fin sabes en qué se te va la plata</title>
<meta name="description" content="Luca lee las alertas que tus bancos ya te mandan y te muestra todo junto, en tu celular. Sin escribir cada gasto. Sin claves de tu banco. Pronto en Android.">
<meta name="theme-color" content="#0F3B28">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${["400Regular", "500Medium", "700Bold", "800ExtraBold"].map((w) => `<link rel="preload" href="/fonts/PlusJakartaSans-${w}.woff2" as="font" type="font/woff2" crossorigin>`).join("\n")}
${opts.heroPreload}
<script>${opts.headScript}</script>
<style>${opts.css}</style>
<script src="${opts.coreJs}" type="module"></script>
</head>
<body>
<a class="skip" href="#contenido">Saltar al contenido</a>
<header class="site-header">
  <div class="wrap">
    <a class="wordmark" href="#inicio" aria-label="Luca, inicio"><img src="/luca-reversed.svg" alt="luca." width="73" height="26"></a>
    <nav class="nav" aria-label="Capítulos">
      <a href="#como-funciona">Cómo funciona</a><a href="#pruebalo">Pruébalo</a><a href="#confianza">Confianza</a><a href="#preguntas">Preguntas</a>${CONTRIBUTIONS_LIVE ? '<a href="/aportar">Aporta muestras</a>' : ""}
    </nav>
    <div class="header-actions">
      <details class="menu"><summary class="icon-btn" aria-label="Capítulos">${h.icon("menu")}</summary>
        <nav class="menu-panel" aria-label="Capítulos"><a href="#como-funciona">Cómo funciona</a><a href="#pruebalo">Pruébalo</a><a href="#confianza">Confianza</a><a href="#preguntas">Preguntas</a>${CONTRIBUTIONS_LIVE ? '<a href="/aportar">Aporta muestras</a>' : ""}</nav>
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
      <h1 class="display" id="titulo">Por fin sabes en qué se te va la plata<span class="sr-only">.</span><span class="dot dot-in" aria-hidden="true"></span></h1>
      <p class="lead">Luca lee las alertas que tus bancos ya te mandan y te muestra todo junto. Sin escribir cada gasto. Sin claves de tu banco.</p>
      ${waitlistForm("avisame", h)}
      <div class="bank-picker js-only" role="group" aria-labelledby="bancos-titulo">
        <h2 id="bancos-titulo">¿Qué bancos usas?</h2>
        <p class="small" style-x>Elige los tuyos y te mostramos sus alertas más abajo. No guardamos lo que elijas.</p>
        <div class="chips">${bankChips(h)}</div>
      </div>
    </div>
    <div class="hero-visual">
      <div class="phone tilt" data-tilt>${h.shot("inicio", { alt: SHOTS[0].alt, eager: true, scheme: "bosque" })}</div>
      <div class="looks js-only">
        <p class="label" id="colores-titulo">Míralo con tus colores</p>
        <div class="swatches" role="radiogroup" aria-labelledby="colores-titulo">
          ${SCHEMES.map((s, i) => `<label class="swatch" data-s="${s.id}"><input type="radio" name="esquema" value="${s.id}"${i === 0 ? " checked" : ""}><span>${s.label}</span></label>`).join("")}
        </div>
        <div class="seg" role="group" aria-label="Modo"><button type="button" aria-pressed="true" data-mode="light">Claro</button><button type="button" aria-pressed="false" data-mode="dark">Oscuro</button></div>
      </div>
    </div>
  </div>
</section>

<section class="section" id="regada" aria-labelledby="regada-titulo">
  <div class="wrap">
    <div class="section-head rv">
      <p class="eyebrow">¿En qué se me va la plata?</p>
      <h2 class="h2" id="regada-titulo">Tu plata está regada.</h2>
      <p class="lead">Una alerta de Davivienda por SMS. Otra de Nu en el correo. Nequi te avisa en el celular. Y lo que pagaste en efectivo no queda en ningún lado.</p>
    </div>
    <div class="pronto-notes" data-pronto-notes aria-live="polite"></div>
    <div class="collage" data-collage>
${alertCards(h)}
    </div>
    <p class="excel-caption rv">Lo intentaste con Excel. Duró dos semanas.</p>
  </div>
</section>

<section class="section" id="como-funciona" aria-labelledby="junta-titulo" style-bg>
  <div class="wrap">
    <div class="section-head rv">
      <p class="eyebrow">Cómo funciona</p>
      <h2 class="h2" id="junta-titulo">Luca lo junta.</h2>
      <p class="lead">Luca lee esas alertas en tu celular y las vuelve una sola lista.</p>
    </div>
    <div class="scene">
      <div class="scene-phone" aria-hidden="true">
        <div class="phone"><div class="phone-ui" data-scene data-step="4">
          <div class="pu-head"><p class="h3">Movimientos</p></div>
          <div class="pu-reject"><span><b>Davivienda · SMS</b> · <s>Compra declinada en AMAZON MARKETPLACE por $135.000</s></span> <span class="tag">No cuenta</span></div>
          <p class="pu-group">Hoy</p>
          <div class="pu-list">
${sceneRows(h)}
          </div>
        </div></div>
      </div>
      <ol class="steps">
        <li class="step" data-step-for="1"><h3 class="h3">Llegan las alertas.</h3><p>La compra de $180.000 en Davivienda llega dos veces: por SMS y por correo.</p></li>
        <li class="step" data-step-for="2"><h3 class="h3">El mismo gasto por SMS y por correo cuenta una vez.</h3><p>La compra de $180.000 en Davivienda llegó dos veces; en tu lista aparece una.</p></li>
        <li class="step" data-step-for="3"><h3 class="h3">Pagar tu tarjeta no es un gasto.</h3><p>Si pagas tu tarjeta Nu desde Nequi, queda como <em>Entre tus cuentas</em> (⇄). La primera vez Luca te pregunta; después lo une solo.</p></li>
        <li class="step" data-step-for="4"><h3 class="h3">Una alerta de compra rechazada no cuenta.</h3><p>Si el banco dice rechazada, Luca no la suma.</p></li>
      </ol>
    </div>
  </div>
</section>

<section class="section" id="por-dentro" aria-labelledby="dentro-titulo">
  <div class="wrap">
    <div class="section-head rv">
      <p class="eyebrow">Míralo por dentro</p>
      <h2 class="h2" id="dentro-titulo">Tu plata, en pantallas que se entienden.</h2>
    </div>
    <div class="tour">
      <div class="tour-phone" aria-hidden="true"><div class="phone"><div data-tour-phone>${tourPhone}</div></div></div>
      <ol class="tour-steps" role="list" style-l>
${shotSteps}
      </ol>
    </div>
  </div>
</section>

<section class="section" id="pruebalo" aria-labelledby="pruebalo-titulo">
  <div class="wrap try">
    <div class="section-head rv">
      <p class="eyebrow">Pruébalo</p>
      <h2 class="h2" id="pruebalo-titulo">¿Pagaste en efectivo? Cuéntaselo.</h2>
      <p class="lead">Escribe un movimiento como se lo dirías a un amigo. Luca lo vuelve un borrador y te pregunta lo que falte. Nada se guarda sin tu OK.</p>
      <p class="local-line">${h.icon("lock")}Esto pasa en tu navegador. No se envía nada.</p>
    </div>
    <div class="card try-box" data-try>
      <form class="try-form js-only" data-try-form>
        <label for="frase">Cuéntale a Luca</label>
        <div class="row"><input id="frase" name="frase" type="text" autocomplete="off" maxlength="300" placeholder="Por ejemplo: pagué 25 mil de almuerzo con Nequi" aria-describedby="cuentas-ejemplo"><button class="btn btn-primary" type="submit">Leer</button></div>
      </form>
      <div class="chips js-only" role="group" aria-label="Frases de ejemplo">
        <button type="button" class="chip sugg" data-sugg>le presté 50 mil a mi hermano</button>
        <button type="button" class="chip sugg" data-sugg>compré mercado por 180 mil y 12 mil de taxi</button>
        <button type="button" class="chip sugg" data-sugg>me pagaron 3 millones de nómina</button>
      </div>
      <p class="accounts-line js-only" id="cuentas-ejemplo">Cuentas de ejemplo: <span data-accounts>${defaultAccounts.join(", ")}</span>.</p>
      <div data-try-out aria-live="polite">
        <p class="example-tag">Ejemplo: “pagué 25 mil de almuerzo con Nequi”</p>
        <div class="drafts"><article class="draft">
          <div class="top"><p class="title">Almuerzo</p><p class="amount">−$25.000</p></div>
          <dl><div><dt>Tipo</dt><dd>Gasto</dd></div><div><dt>Categoría</dt><dd>Comida fuera</dd></div><div><dt>Cuenta</dt><dd>Nequi</dd></div><div><dt>Fecha</dt><dd>Hoy</dd></div></dl>
          <p class="by">Entendido por: Lector de Luca</p>
        </article></div>
      </div>
    </div>
  </div>
</section>

<section class="section" id="tu-mes" aria-labelledby="mes-titulo">
  <div class="wrap month">
    <div>
      <div class="section-head rv">
        <p class="eyebrow">Tu mes</p>
        <h2 class="h2" id="mes-titulo">¿En qué se me va?</h2>
        <p class="lead">Un mes de ejemplo, en pesos. Súmale lo que suele pasar y mira cómo cambia.</p>
      </div>
      <div class="toggles js-only" role="group" aria-label="Súmale a tu mes">
        <button type="button" class="toggle" aria-pressed="false" data-extra="tinto">${h.icon("plus", "plus")}${h.icon("minus", "minus")}Un tinto diario</button>
        <button type="button" class="toggle" aria-pressed="false" data-extra="cuotas">${h.icon("plus", "plus")}${h.icon("minus", "minus")}Una compra a 12 cuotas</button>
        <button type="button" class="toggle" aria-pressed="false" data-extra="fiado">${h.icon("plus", "plus")}${h.icon("minus", "minus")}Le fiaste a alguien</button>
      </div>
    </div>
    <div class="month-body" data-month>
      <div class="card month-card">
        <p class="h3">Mes de ejemplo</p>
        <div class="month-top">
          <div class="stat"><span class="label">Entró</span><span class="amount income">${cop(MONTH.income, "plus")}</span></div>
          <div class="stat"><span class="label">Salió</span><span class="amount" data-spent>${cop(-spent, "plus")}</span></div>
        </div>
        <ul class="bars" aria-label="Gastos por categoría">
${monthBars()}
        </ul>
        <div class="budget" data-budget>
          <div class="head"><span>Presupuesto de ${MONTH.budget.name}</span><span class="amount" data-budget-amt>${cop(budgetUsed)} de ${cop(MONTH.budget.limit)}</span></div>
          <span class="track" aria-hidden="true"><span class="fill" data-w="${(budgetUsed / MONTH.budget.limit).toFixed(4)}"></span></span>
          <span class="state" data-budget-state>Te quedan ${cop(MONTH.budget.limit - budgetUsed)}</span>
        </div>
        <div class="owed" data-owed hidden><span>Te deben</span><span class="amount">${cop(MONTH.extras.fiado.lent)}</span></div>
        <div class="notes" data-notes aria-live="polite"></div>
      </div>
      <div class="verdict brand" style-v>
        <p class="h3">Así se vería tu mes en Luca</p>
        <p data-verdict>Te quedarían <span class="amount">${cop(left)}</span> a fin de mes.</p>
        <a class="btn btn-onbrand magnetic" href="#avisame-final">Avísame cuando salga</a>
      </div>
    </div>
  </div>
</section>

<section class="section brand" id="confianza" aria-labelledby="confianza-titulo">
  <div class="wrap">
    <div class="section-head rv">
      <p class="eyebrow">Confianza</p>
      <h2 class="h2" id="confianza-titulo">Tu plata no se mueve. Tus movimientos solo los ves tú.</h2>
    </div>
    <ol class="flow" aria-label="Qué pasa con una alerta">
      <li>${h.icon("smartphone")}La alerta llega a tu celular</li>
      <li>${h.icon("scan-text")}Luca la lee ahí mismo</li>
      <li>${h.icon("lock")}Se guarda cifrada en tu celular</li>
      <li>${h.icon("cloud")}Tu respaldo sale cifrado: nuestro servidor no lo puede leer</li>
    </ol>
    <div class="trust-grid" style-t>
      <div>
        <h3>Luca nunca…</h3>
        <ul class="never">
          <li>${h.icon("key-round")}te pide las claves de tu banco.</li>
          <li>${h.icon("ban")}mueve tu plata: no tiene botón para transferir.</li>
          <li>${h.icon("phone-off")}te llama.</li>
          <li>${h.icon("message-square-off")}te pide códigos por mensaje.</li>
        </ul>
      </div>
      <div class="facts">
        <h3>¿Cambias de celular?</h3>
        <p class="lead">Entras con tu cuenta y tu código de recuperación, y vuelve todo.</p>
        <p class="lead">Nuestra política de privacidad sigue la Ley 1581 de 2012. <a href="/privacidad">Política de privacidad</a></p>
      </div>
    </div>
  </div>
</section>

<section class="section" id="hoy" aria-labelledby="hoy-titulo">
  <div class="wrap">
    <div class="section-head rv">
      <p class="eyebrow">Hoy, con honestidad</p>
      <h2 class="h2" id="hoy-titulo">Lo que Luca hace hoy.</h2>
      <p class="lead">Luca está en prueba, primero en Android.</p>
    </div>
    <div class="honest">
      <div>
        <h3 class="banks-title" id="lee-hoy">Lee hoy</h3>
        <table class="banks-table" aria-labelledby="lee-hoy">
          <thead><tr><th scope="col">Banco</th><th scope="col">Por dónde</th></tr></thead>
          <tbody>
${channelsRows}
          </tbody>
        </table>
      </div>
      <div class="facts">
        <p><strong>Transferencias Bre-B:</strong> desde Nequi, Davivienda y Lulo Bank.</p>
        <p><strong>Saldos desde tus extractos:</strong> Davivienda, Nequi, Nu, RappiCard, RappiCuenta, AV Villas y Global66.</p>
        <p><strong>Pronto:</strong> Bancolombia y DaviPlata.</p>
        <p><strong>Lo que viene:</strong> Play Store, más bancos y, después, iPhone. Sin fechas todavía.</p>
        <p><strong>Antes de abrir a todos:</strong> leer Gmail para cualquier persona necesita la verificación de Google; por ahora funciona solo para quienes invitamos. Leer SMS desde la Play Store necesita la aprobación de Google Play.</p>
        <figure class="founder">
          <blockquote><p>Hice Luca porque quería saber en qué se me iba la plata sin anotar cada gasto. Las alertas del banco ya me lo decían, pero regadas entre el SMS, el correo y el celular. Y no quería darle la clave de mi banco a ninguna app para verlo todo junto. Luca lee esas alertas en tu celular y te lo muestra en un solo lugar.</p></blockquote>
          <figcaption>— Cristián, quien hace Luca</figcaption>
        </figure>
        <p>¿Preguntas? Escríbenos a <a href="mailto:soporte@luca.web-projects.app">soporte@luca.web-projects.app</a></p>
      </div>
    </div>
  </div>
</section>

<section class="section brand closing" id="cierre" aria-labelledby="cierre-titulo">
  <div class="wrap">
    <h2 class="display" id="cierre-titulo">Empieza a saber en qué se te va<span class="sr-only">.</span><span class="dot rest" aria-hidden="true"></span></h2>
    ${waitlistForm("avisame-final", h)}
  </div>
</section>

<section class="section" id="preguntas" aria-labelledby="faq-titulo">
  <div class="wrap">
    <div class="section-head"><h2 class="h2" id="faq-titulo">Preguntas</h2></div>
    <div class="faq">
      <details><summary>¿Me van a robar los datos?${h.icon("chevron-down")}</summary><p>Luca no tiene tus claves y no puede mover plata. Tus movimientos viven cifrados en tu celular, y el respaldo sale cifrado: nosotros no lo podemos leer.</p></details>
      <details><summary>¿Funciona con mi banco?${h.icon("chevron-down")}</summary><p>Hoy Luca lee alertas de Nequi, Davivienda, Nu, RappiCard, AV Villas, Lulo Bank y Transfiya. Bancolombia y DaviPlata vienen pronto. Lo que no te llegue por alerta se lo puedes contar a Luca.${CONTRIBUTIONS_LIVE ? ' Si el tuyo no está, <a href="/aportar">ayúdanos a leerlo</a>.' : ""}</p></details>
      <details><summary>¿Y el efectivo?${h.icon("chevron-down")}</summary><p>Se lo cuentas a Luca, por voz o escribiendo.</p></details>
      <details><summary>¿Cuánto cuesta?${h.icon("chevron-down")}</summary><p>Luca es gratis.</p></details>
      <details><summary>¿Qué pasa si cambio de celular o borro la app?${h.icon("chevron-down")}</summary><p>Con tu cuenta y tu código de recuperación, vuelve todo. Sin cuenta, tus datos viven solo en ese celular y se pierden si borras la app.</p></details>
      <details><summary>¿Hay app para iPhone?${h.icon("chevron-down")}</summary><p>Todavía no. Luca sale primero en Android; iPhone viene después.</p></details>${CONTRIBUTIONS_LIVE ? `
      <details><summary>¿Le falta algo a Luca?${h.icon("chevron-down")}</summary><p>Cuéntanos: <a href="/ideas">envíanos una idea</a>. La leemos nosotros, las personas que hacemos Luca.</p></details>` : ""}
    </div>
  </div>
</section>
</main>
${footer()}
</body>
</html>
`.replace(/ style-[a-z]+/g, "");
}

/** Initial bar widths as CSS (no inline style attributes: the CSP forbids them). */
export function monthCss(): string {
  const max = 1_200_000;
  const used = MONTH.categories.find((c) => c.id === MONTH.budget.category)!.amount;
  return MONTH.categories.map((c) => `[data-cat="${c.id}"] .fill{--w:${(c.amount / max).toFixed(4)}}`).join("") +
    `[data-budget] .fill{--w:${(used / MONTH.budget.limit).toFixed(4)}}`;
}

export function footer(): string {
  return `<footer class="site-footer"><div class="wrap"><span>${esc(versionText(RELEASE.current))}</span><span>Sin cookies ni analítica</span><a href="/privacidad">Política de privacidad</a>${CONTRIBUTIONS_LIVE ? '<a href="/aportar">Aporta muestras de tu banco</a><a href="/ideas">Envíanos una idea</a>' : ""}<a href="mailto:soporte@luca.web-projects.app">soporte@luca.web-projects.app</a><p class="disclaimer">Luca no está afiliado a los bancos que muestra; sus marcas son de sus dueños.</p></div></footer>`;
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
