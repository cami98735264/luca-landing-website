/**
 * /aportar pages (decision 0020; design/docs/site/landing-page.md §9): the form, its no-JS result pages and the terms.
 * The form posts straight to the API (multipart); without JS the API answers 303 to /aportar/gracias or /aportar/revisa.
 */
import { CONTRIB_API, CONTRIB_APPS, CONTRIB_COUNTRIES, CONTRIB_ERRORS, CONTRIB_KINDS, CONTRIB_LIMITS, CONTRIB_MOVEMENTS, CONTRIB_TERMS_VERSION, IDEA_CATEGORIES, IDEA_ERRORS, IDEA_LIMITS } from "./site-data";

type Icon = (name: string, cls?: string) => string;

const GUIDE = (icon: Icon) => `
<section class="card aportar-guide" aria-labelledby="tapa">
  <h2 id="tapa">Antes de subirla, tapa tus datos</h2>
  <p class="muted">Usa el editor de fotos de tu celular para tapar con una barra:</p>
  <ul class="guide">
    <li>${icon("user-x")}<span>Tu nombre y el de otras personas.</span></li>
    <li>${icon("credit-card")}<span>Números de cuenta, tarjeta o celular (deja solo los últimos 4).</span></li>
    <li>${icon("id-card")}<span>Tu número de documento.</span></li>
    <li>${icon("key-round")}<span>Códigos o claves. Luca nunca te los pide.</span></li>
  </ul>
  <figure class="redact-demo">
    <div class="notif" role="img" aria-label="Ejemplo: Tu banco. Transferiste 50.000 pesos a un nombre tapado desde tu cuenta terminada en 1234.">
      <span class="notif-ic">${icon("landmark")}</span>
      <span><b>Tu banco · ahora</b> <span>Transferiste <b>$50.000</b> a <span class="redact" aria-hidden="true">Nombre Apellido</span> desde tu cuenta <span class="redact" aria-hidden="true">••••••</span>1234.</span></span>
    </div>
    <figcaption class="muted">Deja a la vista el banco, el monto, el comercio y las palabras del mensaje: eso es lo que Luca aprende.</figcaption>
  </figure>
</section>`;

export function aportarBody(icon: Icon): string {
  const opts = (list: readonly (readonly [string, string])[], first?: string) => (first ? `<option value="">${first}</option>` : "") + list.map(([v, l]) => `<option value="${v}">${l}</option>`).join("");
  const radios = CONTRIB_KINDS.map(([v, l]) => `<label class="pick"><input type="radio" name="tipo" value="${v}" required><span>${l}</span></label>`).join("");
  return `
<article class="aportar">
  <h1>Ayúdanos a leer tu banco</h1>
  <p class="lead">Luca anota tus movimientos leyendo las alertas de tu banco. Para leer un banco nuevo necesitamos ver cómo escribe: mándanos capturas de sus notificaciones, SMS o correos y lo agregamos.</p>
  <div class="msg msg-info">${icon("camera")}<span><b>Qué capturar.</b> Una alerta de un movimiento: enviaste plata, te llegó plata, compraste, pagaste la tarjeta, sacaste plata o te rechazaron un pago. Si puedes, una de cada tipo.</span></div>
  ${GUIDE(icon)}
  <form id="aportar" class="aportar-form card" action="${CONTRIB_API}/v1/contributions" method="post" enctype="multipart/form-data" novalidate>
    <div class="msg" id="aportar-estado" role="alert" tabindex="-1"></div>
    <input type="hidden" name="origen" value="site">
    <div class="field">
      <label class="field-label" for="aportar-app">¿De qué banco o app es?</label>
      <select id="aportar-app" name="app" required aria-describedby="err-app">${opts(CONTRIB_APPS.map((a) => [a.id, a.id === "otra" ? "Otra (escríbela abajo)" : a.name] as const), "Elige tu banco o app")}</select>
      <p class="err" id="err-app"></p>
    </div>
    <div class="field" id="campo-otra">
      <label class="field-label" for="aportar-otra">¿Cuál? <span class="muted">(si elegiste Otra)</span></label>
      <input id="aportar-otra" name="app_otra" type="text" maxlength="${CONTRIB_LIMITS.maxOtherAppChars}" autocomplete="off" aria-describedby="err-app_otra">
      <p class="err" id="err-app_otra"></p>
    </div>
    <fieldset class="field"><legend class="field-label">¿Cómo te llegó?</legend><div class="picks">${radios}</div><p class="err" id="err-tipo"></p></fieldset>
    <div class="field">
      <label class="field-label" for="aportar-mov">¿Qué movimiento es? <span class="muted">(opcional)</span></label>
      <select id="aportar-mov" name="movimiento">${opts(CONTRIB_MOVEMENTS, "Sin elegir")}</select>
    </div>
    <div class="field">
      <label class="field-label" for="aportar-pais">País</label>
      <select id="aportar-pais" name="pais">${opts(CONTRIB_COUNTRIES)}</select>
    </div>
    <div class="field">
      <label class="field-label" for="aportar-img">Capturas</label>
      <input id="aportar-img" name="imagen" type="file" accept="image/png,image/jpeg,image/webp" multiple required aria-describedby="ayuda-img err-imagen">
      <ul class="shots" id="aportar-shots" aria-label="Capturas elegidas"></ul>
      <p class="hint" id="ayuda-img">${icon("info")}De 1 a 5 imágenes PNG, JPG o WebP, hasta 5 MB cada una. Quitamos la ubicación y la fecha que traen las fotos.</p>
      <p class="err" id="err-imagen"></p>
    </div>
    <div class="field">
      <label class="field-label" for="aportar-texto">Texto del mensaje <span class="muted">(opcional)</span></label>
      <textarea id="aportar-texto" name="texto" rows="4" maxlength="${CONTRIB_LIMITS.maxTextChars}" placeholder="Pega aquí el texto del mensaje" aria-describedby="ayuda-texto"></textarea>
      <p class="hint" id="ayuda-texto">Si puedes, copia y pega el texto exacto: nos ayuda mucho.</p>
    </div>
    <div class="field">
      <label class="field-label" for="aportar-nota">Nota <span class="muted">(opcional)</span></label>
      <input id="aportar-nota" name="nota" type="text" maxlength="${CONTRIB_LIMITS.maxNoteChars}" placeholder="Algo que debamos saber">
    </div>
    <div class="field">
      <label class="field-label" for="aportar-correo">Tu correo <span class="muted">(opcional)</span></label>
      <input id="aportar-correo" name="correo" type="email" autocomplete="email" maxlength="254" aria-describedby="ayuda-correo err-correo">
      <p class="hint" id="ayuda-correo">Solo si quieres que te avisemos cuando Luca lea tu banco.</p>
      <p class="err" id="err-correo"></p>
    </div>
    <label class="consent"><input type="checkbox" id="aportar-acepto" name="consentimiento" value="${CONTRIB_TERMS_VERSION}" required aria-describedby="err-consentimiento"> <span>Acepto las <a href="/aportar/condiciones">condiciones para aportar muestras</a> y la <a href="/privacidad">política de privacidad</a>.</span></label>
    <p class="err" id="err-consentimiento"></p>
    <div class="hp" aria-hidden="true"><label for="aportar-web">No llenes este campo</label><input id="aportar-web" name="sitio_web" type="text" tabindex="-1" autocomplete="off"></div>
    <button class="btn btn-primary" type="submit">Enviar muestra</button>
  </form>
  <div hidden id="aportar-errores" data-errors='${JSON.stringify(CONTRIB_ERRORS).replace(/'/g, "&#39;")}'></div>
  <div class="card status-card" id="aportar-gracias" hidden tabindex="-1">
    <h2>¡Gracias! Recibimos tu muestra.</h2>
    <div class="msg msg-ok">${icon("heart-handshake")}<span>La revisamos a mano. Si la usamos, Luca empezará a leer ese mensaje en una próxima versión. Que la envíes no garantiza que agreguemos ese banco, ni cuándo.</span></div>
    <button class="btn btn-primary" type="button" id="aportar-otra-vez">Enviar otra</button>
  </div>
</article>`;
}

export function aportarResultBodies(icon: Icon) {
  const back = `<a class="btn btn-primary" href="/aportar">${icon("arrow-left")}Volver al formulario</a>`;
  return {
    gracias: `<div class="card status-card"><h1>¡Gracias! Recibimos tu muestra.</h1><div class="msg msg-ok">${icon("heart-handshake")}<span>La revisamos a mano. Si la usamos, Luca empezará a leer ese mensaje en una próxima versión. Que la envíes no garantiza que agreguemos ese banco, ni cuándo.</span></div><a class="btn btn-primary" href="/aportar">Enviar otra</a></div>`,
    // Without JS the error code arrives as ?error=…; the list covers every case (the JS script picks the one that applies).
    revisa: `<div class="card status-card"><h1>No pudimos recibir tu muestra</h1><div class="msg msg-error" id="revisa-msg" data-errors='${JSON.stringify(CONTRIB_ERRORS).replace(/'/g, "&#39;")}'>${icon("info")}<span>Revisa que elegiste el banco y cómo te llegó, que subiste de 1 a 5 imágenes PNG, JPG o WebP de hasta 5 MB cada una y que marcaste la casilla. Si enviaste varias muestras seguidas, espera una hora. Tienes que volver a elegir las capturas.</span></div>${back}</div>`,
  };
}


/* ---------------------------------------------------- /ideas (decision 0020 §9; landing-page §10) ---------- */

export function ideasBody(icon: Icon): string {
  const radios = IDEA_CATEGORIES.map(([v, l]) => `<label class="pick"><input type="radio" name="categoria" value="${v}" required><span>${l}</span></label>`).join("");
  return `
<article class="aportar">
  <h1>Envíanos una idea</h1>
  <p class="lead">¿Qué le falta a Luca? ¿Algo te estorba o no funciona? Cuéntanos: lo leemos nosotros, las personas que hacemos Luca.</p>
  <div class="msg msg-info">${icon("mail-open")}<span><b>Leemos todo, pero no podemos responder a cada persona.</b> Si hacemos tu idea, la verás en una próxima versión.</span></div>
  <div class="msg msg-warn">${icon("triangle-alert")}<span><b>No incluyas datos de tu plata.</b> Ni saldos, ni números de cuenta o tarjeta, ni claves. Si mandas capturas, tapa esos datos.</span></div>
  <p class="muted">Si Luca se cerró solo, eso ya nos llega por los reportes de fallos (si los activaste); aquí cuéntanos qué estabas haciendo.</p>
  <form id="idea" class="aportar-form card" action="${CONTRIB_API}/v1/suggestions" method="post" enctype="multipart/form-data" novalidate data-max="${IDEA_LIMITS.maxImages}">
    <div class="msg" id="idea-estado" role="alert" tabindex="-1"></div>
    <input type="hidden" name="origen" value="site">
    <fieldset class="field"><legend class="field-label">¿De qué se trata?</legend><div class="picks">${radios}</div><p class="err" id="err-categoria"></p>
      <p class="hint" id="idea-banco" hidden>${icon("landmark")}<span>Si tienes capturas de sus alertas, <a href="/aportar">ayúdanos a leer tu banco</a>.</span></p></fieldset>
    <div class="field">
      <label class="field-label" for="idea-titulo">Título</label>
      <input id="idea-titulo" name="titulo" type="text" required maxlength="${IDEA_LIMITS.maxTitleChars}" placeholder="Por ejemplo: Separar los gastos de un viaje" aria-describedby="err-titulo">
      <p class="err" id="err-titulo"></p>
    </div>
    <div class="field">
      <label class="field-label" for="idea-descripcion">Cuéntanos más</label>
      <textarea id="idea-descripcion" name="descripcion" rows="5" required minlength="${IDEA_LIMITS.minDescriptionChars}" maxlength="${IDEA_LIMITS.maxDescriptionChars}" placeholder="¿Qué te gustaría que Luca hiciera, o qué pasó? Si algo falló, cuéntanos qué estabas haciendo y qué esperabas que pasara." aria-describedby="err-descripcion"></textarea>
      <p class="err" id="err-descripcion"></p>
    </div>
    <div class="field">
      <label class="field-label" for="idea-img">Capturas <span class="muted">(opcional)</span></label>
      <input id="idea-img" name="imagen" type="file" accept="image/png,image/jpeg,image/webp" multiple aria-describedby="ayuda-idea-img err-imagen">
      <ul class="shots" id="idea-shots" aria-label="Capturas elegidas"></ul>
      <p class="hint" id="ayuda-idea-img">${icon("info")}Hasta 3 imágenes PNG, JPG o WebP de hasta 5 MB. Quitamos la ubicación y la fecha que traen las fotos.</p>
      <p class="err" id="err-imagen"></p>
    </div>
    <div class="field">
      <label class="field-label" for="idea-correo">Tu correo <span class="muted">(opcional)</span></label>
      <input id="idea-correo" name="correo" type="email" autocomplete="email" maxlength="254" aria-describedby="ayuda-idea-correo err-correo">
      <p class="hint" id="ayuda-idea-correo">Solo si quieres que te preguntemos algo de tu idea.</p>
      <p class="err" id="err-correo"></p>
    </div>
    <label class="consent"><input type="checkbox" id="idea-acepto" name="consentimiento" value="${CONTRIB_TERMS_VERSION}" required aria-describedby="err-consentimiento"> <span>Acepto las <a href="/aportar/condiciones">condiciones para aportar</a> y la <a href="/privacidad">política de privacidad</a>.</span></label>
    <p class="err" id="err-consentimiento"></p>
    <div class="hp" aria-hidden="true"><label for="idea-web">No llenes este campo</label><input id="idea-web" name="sitio_web" type="text" tabindex="-1" autocomplete="off"></div>
    <button class="btn btn-primary" type="submit">Enviar idea</button>
  </form>
  <div hidden id="idea-errores" data-errors='${JSON.stringify(IDEA_ERRORS).replace(/'/g, "&#39;")}'></div>
  <div class="card status-card" id="idea-gracias" hidden tabindex="-1">
    <h2>¡Gracias! Recibimos tu idea.</h2>
    <div class="msg msg-ok">${icon("lightbulb")}<span>La leemos con calma junto con las demás. No podemos responder a cada persona, pero si la hacemos, la verás en una próxima versión.</span></div>
    <button class="btn btn-primary" type="button" id="idea-otra-vez">Enviar otra</button>
  </div>
</article>`;
}

export function ideasResultBodies(icon: Icon) {
  return {
    gracias: `<div class="card status-card"><h1>¡Gracias! Recibimos tu idea.</h1><div class="msg msg-ok">${icon("lightbulb")}<span>La leemos con calma junto con las demás. No podemos responder a cada persona, pero si la hacemos, la verás en una próxima versión.</span></div><a class="btn btn-primary" href="/ideas">Enviar otra</a></div>`,
    revisa: `<div class="card status-card"><h1>No pudimos recibir tu idea</h1><div class="msg msg-error" id="revisa-msg" data-errors='${JSON.stringify(IDEA_ERRORS).replace(/'/g, "&#39;")}'>${icon("info")}<span>Revisa que elegiste de qué se trata, que le pusiste un título y una descripción, que las capturas sean hasta 3 imágenes PNG, JPG o WebP de hasta 5 MB y que marcaste la casilla. Si enviaste varias ideas seguidas, espera una hora.</span></div><a class="btn btn-primary" href="/ideas">${icon("arrow-left")}Volver al formulario</a></div>`,
  };
}

