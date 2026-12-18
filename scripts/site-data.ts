/**
 * Content data shared by the build, the image script and the tests. Copy and claims follow
 * design/docs/site/landing-page.md (decision 0018); change them there first.
 */
export const SCHEMES = [
  { id: "bosque", label: "Bosque" },
  { id: "cafe", label: "Café" },
  { id: "caribe", label: "Caribe" },
  { id: "orquidea", label: "Orquídea" },
  { id: "paramo", label: "Páramo" },
] as const;

/** Chapter 4 screens (design/screens/<path>/states/<state>.png). */
export const SHOTS = [
  { id: "inicio", path: "02-inicio", state: "default", title: "Inicio", caption: "Cuánto tienes hoy, en todas tus cuentas.",
    alt: "Pantalla Inicio de Luca: el saldo total de tus cuentas, lo que entró y salió este mes y tus últimos movimientos." },
  { id: "movimientos", path: "03-movimientos", state: "default", title: "Movimientos", caption: "Todo en una sola lista, con filtros por cuenta y categoría.",
    alt: "Pantalla Movimientos: la lista de gastos e ingresos de todas tus cuentas, agrupada por día, con buscador y filtros." },
  { id: "estadisticas", path: "05-estadisticas", state: "default", title: "Estadísticas", caption: "En qué se fue la plata este mes, por categoría.",
    alt: "Pantalla Estadísticas: lo que entró y salió por mes y el gasto del mes dividido por categoría." },
  { id: "tarjeta", path: "02-inicio/tarjeta", state: "default", title: "Tarjeta", caption: "Cuánto te queda por pagar, con tus cuotas una por una.",
    alt: "Pantalla de una tarjeta de crédito: cuánto debes hoy, tu próximo pago y tus compras a cuotas." },
  { id: "prestamos", path: "02-inicio/prestamos", state: "default", title: "Préstamos", caption: "¿Quién te debe? Préstamos y fiado, con recordatorio.",
    alt: "Pantalla Préstamos: quién te debe, a quién le debes y los abonos de cada préstamo." },
  { id: "presupuestos", path: "06-perfil/presupuestos-y-metas", state: "presupuestos", title: "Presupuestos y metas", caption: "Llegar a fin de mes con algo guardado.",
    alt: "Pantalla Presupuestos y metas: cuánto llevas gastado de cada presupuesto del mes y cuánto te queda." },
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
  /** Account the reader demo uses for this bank (null = not an account, e.g. Transfiya). */
  account: { name: string; kind: "savings" | "wallet" | "credit_card"; institution: string } | null;
};

export const BANKS: Bank[] = [
  { id: "nequi", name: "Nequi", file: "nequi.png", channels: ["SMS", "correo", "notificación"], account: { name: "Nequi", kind: "wallet", institution: "nequi" } },
  { id: "davivienda", name: "Davivienda", file: "davivienda.png", channels: ["SMS", "correo"], account: { name: "Davivienda", kind: "savings", institution: "davivienda" } },
  { id: "nu", name: "Nu", file: "nu.png", channels: ["correo"], account: { name: "Tarjeta Nu", kind: "credit_card", institution: "nu" } },
  { id: "rappicard", name: "RappiCard", file: "rappicard.png", channels: ["correo"], account: { name: "RappiCard", kind: "credit_card", institution: "rappicard" } },
  { id: "avvillas", name: "AV Villas", file: "av-villas.jpg", channels: ["SMS"], account: { name: "AV Villas", kind: "savings", institution: "avvillas" } },
  { id: "lulo", name: "Lulo Bank", file: "lulo-bank.png", channels: ["SMS", "correo", "notificación"], account: { name: "Lulo Bank", kind: "savings", institution: "lulo" } },
  { id: "transfiya", name: "Transfiya", file: "transfiya.png", channels: ["SMS"], account: null },
  { id: "bancolombia", name: "Bancolombia", file: "bancolombia.png", channels: [], pronto: true, account: null },
  { id: "daviplata", name: "DaviPlata", file: "daviplata.png", channels: [], pronto: true, account: null },
];

/** Reader demo accounts when the visitor picked no bank. */
export const DEFAULT_ACCOUNT_BANKS = ["nequi", "davivienda", "nu", "rappicard"];

/**
 * Chapter 2 alert cards: the wording of real, anonymised alerts (luca-app packages/parsers/fixtures/<bank>.<channel>);
 * amounts and merchants are examples.
 */
export const ALERTS: { bank: string; channel: Channel; time: string; subject?: string; text: string }[] = [
  { bank: "nequi", channel: "SMS", time: "1:24 p. m.", text: "Nequi: Pagaste $42900.00 en RAPPI ." },
  { bank: "nu", channel: "correo", time: "9:02 a. m.", subject: "¡Ya entró tu pago!", text: "Recibimos el pago que hiciste de tu Tarjeta de crédito Nu. Tu pago fue de $250.000,00" },
  { bank: "nequi", channel: "notificación", time: "2:02 p. m.", subject: "Te enviaron plata por Bre-B", text: "Te enviaron $45.000. Entra a tu app y revisa tu saldo." },
  { bank: "davivienda", channel: "SMS", time: "5:47 p. m.", text: "DAVIVIENDA . Compra en Establecimiento, $180,000, Cta de Ahorros *1234,Hora 17:47,Lugar SUPERMERCADO." },
  { bank: "avvillas", channel: "SMS", time: "1:05 p. m.", text: "AVVillas. 12/12/26 13:05 COMPRA CON TU TARJETA CREDITO 1234 POR $ 68,000 EN DROGUERIA" },
  { bank: "rappicard", channel: "correo", time: "8:31 p. m.", subject: "RappiCard - Resumen de transacción", text: "Realizaste una compra con tu RappiCard. Monto $84.500" },
  { bank: "transfiya", channel: "SMS", time: "11:10 a. m.", text: "CAMILA te envio $ 26.500 por Transfiya. Revisa el saldo en tu cuenta de NEQUI." },
  { bank: "nequi", channel: "correo", time: "4:44 p. m.", subject: "¡Enviaste plata por Bre-B!", text: "Enviaste de manera exitosa 68.500 a la llave @… de CAMILA R." },
];

/** Chapter 6 sample month (COP). Colours follow the stored spend-rank order of the app (chart-1…5, then other). */
export const MONTH = {
  income: 3_200_000,
  categories: [
    { id: "vivienda", name: "Vivienda", amount: 1_100_000, color: "chart-1" },
    { id: "mercado", name: "Mercado", amount: 620_000, color: "chart-2" },
    { id: "transporte", name: "Transporte", amount: 240_000, color: "chart-3" },
    { id: "domicilios", name: "Domicilios", amount: 180_000, color: "chart-4" },
    { id: "comida", name: "Comida fuera", amount: 150_000, color: "chart-5" },
    { id: "compras", name: "Compras", amount: 0, color: "chart-other" },
    { id: "otros", name: "Otros", amount: 255_900, color: "chart-other" },
  ],
  budget: { category: "comida", name: "Comida fuera", limit: 250_000 },
  extras: {
    tinto: { category: "comida", amount: 105_000 },
    cuotas: { category: "compras", amount: 1_200_000 },
    fiado: { lent: 50_000 },
  },
} as const;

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
