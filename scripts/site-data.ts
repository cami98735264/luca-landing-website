/**
 * Content data shared by the build, the image script and the tests. Copy and claims follow
 * design/docs/site/landing-page.md (decision 0018); change them there first.
 */
/**
 * v2 (2026-12-18, client feedback): the five steps of the demo video, in the same order as its captions
 * (public/video/video.json, made by luca-app scripts/site-video). Each step's title + text is the page's copy.
 */
export const STEPS = [
  { step: 1, title: "Te llega una alerta y Luca la anota.", text: "Pagaste $42.900 en Rappi con Nequi: aparece en Movimientos con su categoría, sin que escribas nada." },
  { step: 2, title: "Ves cuánto tienes hoy.", text: "Inicio suma Nequi, Davivienda y tu efectivo, y aparte lo que debes en tus tarjetas." },
  { step: 3, title: "Le cuentas lo que pagaste en efectivo.", text: "Escribes o dices «pagué 12 mil de taxi en efectivo» y Luca arma el movimiento. Nada se guarda sin tu OK." },
  { step: 4, title: "Respondes lo que Luca no sabe.", text: "Si una alerta no dice a quién le enviaste plata, Luca te lo pregunta en Por revisar." },
  { step: 5, title: "Ves en qué se te fue la plata.", text: "Estadísticas te muestra el mes por categoría." },
] as const;

/** "Y también": verified claims (landing-page.md §8), one line each. */
export const EXTRAS = [
  { icon: "credit-card", text: "Tus tarjetas: cuánto debes y tus compras a cuotas, una por una." },
  { icon: "hand-coins", text: "Préstamos y fiado: quién te debe, con recordatorio." },
  { icon: "target", text: "Presupuestos y metas." },
  { icon: "copy-check", text: "La misma compra por SMS y por correo cuenta una vez." },
  { icon: "arrow-left-right", text: "Pagar tu tarjeta desde otra cuenta no es un gasto: la primera vez Luca te pregunta." },
  { icon: "ban", text: "Una compra rechazada no cuenta." },
] as const;

export type Channel = "SMS" | "correo" | "notificación";
export type Bank = {
  id: string;
  name: string;
  /** Official mark in design/assets/third-party/banks/ (null = name only, never a drawn mark). */
  file: string | null;
  /** Alert channels Luca reads today (empty for Pronto banks). */
  channels: Channel[];
  pronto?: boolean;
  /** Account the /pruebalo reader uses for this bank (null = not an account, e.g. Transfiya). */
  account: { name: string; kind: "savings" | "wallet" | "credit_card"; institution: string } | null;
};

export const BANKS: Bank[] = [
  { id: "nequi", name: "Nequi", file: "nequi.png", channels: ["SMS", "correo", "notificación"], account: { name: "Nequi", kind: "wallet", institution: "nequi" } },
  { id: "davivienda", name: "Davivienda", file: "davivienda.png", channels: ["SMS", "correo"], account: { name: "Davivienda", kind: "savings", institution: "davivienda" } },
  { id: "nu", name: "Nu", file: "nu.png", channels: ["correo"], account: { name: "Tarjeta Nu", kind: "credit_card", institution: "nu" } },
  { id: "rappicard", name: "RappiCard", file: "rappicard.png", channels: ["correo", "notificación"], account: { name: "RappiCard", kind: "credit_card", institution: "rappicard" } },
  { id: "avvillas", name: "AV Villas", file: "av-villas.jpg", channels: ["SMS"], account: { name: "AV Villas", kind: "savings", institution: "avvillas" } },
  { id: "lulo", name: "Lulo Bank", file: "lulo-bank.png", channels: ["SMS", "correo", "notificación"], account: { name: "Lulo Bank", kind: "savings", institution: "lulo" } },
  { id: "transfiya", name: "Transfiya", file: "transfiya.png", channels: ["SMS"], account: null },
  { id: "bancolombia", name: "Bancolombia", file: "bancolombia.png", channels: [], pronto: true, account: null },
  { id: "daviplata", name: "DaviPlata", file: "daviplata.png", channels: [], pronto: true, account: null },
];

/** Accounts of the /pruebalo reader (Efectivo is added by the page). */
export const DEFAULT_ACCOUNT_BANKS = ["nequi", "davivienda", "nu", "rappicard"];

/** es-CO money: $180.000, −$42.900 (U+2212), +$3.200.000. */
export function cop(pesos: number, sign: "none" | "auto" | "plus" = "none"): string {
  const s = "$" + Math.round(Math.abs(pesos)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  if (sign === "auto" && pesos < 0) return "\u2212" + s;
  if (sign === "plus") return (pesos < 0 ? "\u2212" : "+") + s;
  return s;
}

/* ---------- Aportar muestras (decision 0020; design/docs/site/landing-page.md §9) ---------- */

/**
 * On since the owner approved privacy policy 1.3 and the terms aportes-1.0 (chat, 2026-12-18: "yes, and open the forms").
 * Off = the publish build leaves /aportar* and /ideas* out and no page links to them (check-publish ties this to policy
 * 1.3). `LUCA_CONTRIBUTIONS_PREVIEW=1` builds the pages (noindex) for local checks while off.
 */
export const CONTRIBUTIONS_LIVE = true;
export const contributionsBuilt = () => CONTRIBUTIONS_LIVE || process.env.LUCA_CONTRIBUTIONS_PREVIEW === "1";
/** The API that receives the uploads (luca-app apps/api, POST /v1/contributions). */
export const CONTRIB_API = (process.env.LUCA_CONTRIB_API ?? "https://luca.api.web-projects.app").replace(/\/$/, "");
export const CONTRIB_TERMS_VERSION = "aportes-1.0";
export const CONTRIB_LIMITS = { maxImages: 5, maxImageBytes: 5 * 1024 * 1024, maxImageSide: 2000, maxTextChars: 4000, maxNoteChars: 1000, maxOtherAppChars: 60 } as const;

/** Same ids and names as luca-app @luca/core CONTRIBUTION_APPS (the API refuses other ids): change both together. */
export const CONTRIB_APPS: { id: string; name: string }[] = [
  { id: "nequi", name: "Nequi" }, { id: "bancolombia", name: "Bancolombia" }, { id: "daviplata", name: "DaviPlata" },
  { id: "davivienda", name: "Davivienda" }, { id: "nu", name: "Nu" }, { id: "banco-de-bogota", name: "Banco de Bogotá" },
  { id: "bbva", name: "BBVA" }, { id: "rappicard", name: "RappiCard" }, { id: "rappipay", name: "RappiCuenta (RappiPay)" },
  { id: "lulo", name: "Lulo Bank" }, { id: "avvillas", name: "AV Villas" }, { id: "banco-de-occidente", name: "Banco de Occidente" },
  { id: "banco-popular", name: "Banco Popular" }, { id: "scotiabank-colpatria", name: "Scotiabank Colpatria" },
  { id: "banco-caja-social", name: "Banco Caja Social" }, { id: "banco-agrario", name: "Banco Agrario" }, { id: "itau", name: "Itaú" },
  { id: "falabella", name: "Banco Falabella" }, { id: "pibank", name: "Pibank" }, { id: "finandina", name: "Banco Finandina" },
  { id: "dale", name: "dale!" }, { id: "movii", name: "MOVii" }, { id: "uala", name: "Ualá" }, { id: "mercado-pago", name: "Mercado Pago" },
  { id: "global66", name: "Global66" }, { id: "transfiya", name: "Transfiya" }, { id: "otra", name: "Otra" },
];
export const CONTRIB_KINDS = [["notificacion", "Notificación"], ["sms", "SMS"], ["correo", "Correo"]] as const;
export const CONTRIB_MOVEMENTS = [["envio", "Enviaste plata"], ["recibido", "Te llegó plata"], ["compra", "Compra"], ["pago-tarjeta", "Pago de tarjeta"], ["retiro", "Retiro"], ["declinada", "Rechazada o declinada"], ["otro", "Otro"]] as const;
export const CONTRIB_COUNTRIES = [["CO", "Colombia"], ["MX", "México"], ["PE", "Perú"], ["EC", "Ecuador"], ["CL", "Chile"], ["OT", "Otro país"]] as const;

/** API error code → message (same copy as the app, @luca/core contributionOutcome). */
export const CONTRIB_ERRORS: Record<string, string> = {
  too_large: "Una de las capturas pesa más de 5 MB. Quítala o elige otra.",
  unsupported_type: "Solo PNG, JPG o WebP.",
  broken_image: "No pudimos abrir una de las capturas. Elige otra.",
  too_small: "Una captura es muy pequeña para leer el mensaje.",
  too_big_dimensions: "Una captura es demasiado grande. Usa una captura de pantalla normal.",
  too_many_images: "Máximo 5 capturas.",
  images_required: "Sube al menos una captura.",
  consent_required: "Marca la casilla para poder enviarla.",
  rejected_content: "No pudimos aceptar estas imágenes. Parece que no son capturas de un mensaje de tu banco o tienen contenido que no podemos guardar. Revisa que sean las capturas correctas e inténtalo otra vez.",
  rate_limited: "Recibimos varias muestras seguidas desde tu conexión. Intenta otra vez en una hora.",
  closed: "Ahora no estamos recibiendo muestras. Intenta otra vez más tarde.",
  busy: "Ahora no estamos recibiendo muestras. Intenta otra vez más tarde.",
  bad_request: "Revisa los datos del formulario e inténtalo otra vez.",
  offline: "No pudimos conectarnos. Revisa tu internet e intenta otra vez.",
  server: "Algo falló de nuestro lado. Intenta otra vez en un rato.",
};

/* ---------- Envíanos una idea (decision 0020 §9; landing-page §10). Same switch as /aportar. ---------- */
/** Same ids and names as luca-app @luca/core IDEA_CATEGORIES (the API refuses other ids): change both together. */
export const IDEA_CATEGORIES = [["idea", "Idea nueva"], ["falla", "Algo no funciona"], ["mejora", "Mejorar algo existente"], ["banco", "Banco o app que falta"], ["otro", "Otro"]] as const;
export const IDEA_LIMITS = { maxImages: 3, maxTitleChars: 80, minDescriptionChars: 10, maxDescriptionChars: 2000 } as const;
/** API error code → message on /ideas (same copy as the app, @luca/core ideaOutcome). */
export const IDEA_ERRORS: Record<string, string> = {
  ...CONTRIB_ERRORS,
  too_many_images: "Máximo 3 capturas.",
  too_small: "Una captura es muy pequeña.",
  rejected_content: "No pudimos aceptar tu idea así. Tiene imágenes o palabras que no podemos guardar. Revisa el texto y las capturas e inténtalo otra vez.",
  rate_limited: "Recibimos varias ideas seguidas desde tu conexión. Intenta otra vez en una hora.",
  closed: "Ahora no estamos recibiendo ideas. Intenta otra vez más tarde.",
  busy: "Ahora no estamos recibiendo ideas. Intenta otra vez más tarde.",
};
