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
  { id: "lulo", name: "Lulo Bank", file: "lulo-bank.png", channels: ["SMS", "correo", "notificación"], account: { name: "Lulo Bank", kind: "savings", institution: "lulo" } },
  { id: "davivienda", name: "Davivienda", file: "davivienda.png", channels: ["SMS", "correo"], account: { name: "Davivienda", kind: "savings", institution: "davivienda" } },
  { id: "avvillas", name: "AV Villas", file: "av-villas.jpg", channels: ["SMS"], account: { name: "AV Villas", kind: "savings", institution: "avvillas" } },
  { id: "nu", name: "Nu", file: "nu.png", channels: ["correo"], account: { name: "Tarjeta Nu", kind: "credit_card", institution: "nu" } },
  { id: "rappicard", name: "RappiCard", file: "rappicard.png", channels: ["correo"], account: { name: "RappiCard", kind: "credit_card", institution: "rappicard" } },
  { id: "transfiya", name: "Transfiya", file: "transfiya.png", channels: ["SMS"], account: null },
  { id: "bancolombia", name: "Bancolombia", file: "bancolombia.png", channels: [], pronto: true, account: null },
  { id: "daviplata", name: "DaviPlata", file: "daviplata.png", channels: [], pronto: true, account: null },
];

/** Reader demo accounts when the visitor picked no bank. */
export const DEFAULT_ACCOUNT_BANKS = ["nequi", "lulo", "davivienda", "rappicard"];

/**
 * Chapter 2 alert cards: the wording of real, anonymised alerts (luca-app packages/parsers/fixtures/<bank>.<channel>);
 * amounts and merchants are examples.
 */
export const ALERTS: { bank: string; channel: Channel; time: string; subject?: string; text: string }[] = [
  { bank: "nequi", channel: "SMS", time: "1:24 p. m.", text: "Nequi: Pagaste $42900.00 en RAPPI ." },
  { bank: "nu", channel: "correo", time: "9:02 a. m.", subject: "¡Ya entró tu pago!", text: "Recibimos el pago que hiciste de tu Tarjeta de crédito Nu. Tu pago fue de $250.000,00" },
  { bank: "lulo", channel: "notificación", time: "2:02 p. m.", subject: "¡Envío con Bre-B exitoso! 💸", text: "$45,000 a CAMILA R. Y lo mejor, ¡tu plata llegó de una!" },
  { bank: "davivienda", channel: "SMS", time: "5:47 p. m.", text: "DAVIVIENDA . Compra en Establecimiento, $180,000, Cta de Ahorros *1234,Hora 17:47,Lugar SUPERMERCADO." },
  { bank: "avvillas", channel: "SMS", time: "1:05 p. m.", text: "AVVillas. 12/12/26 13:05 COMPRA CON TU TARJETA CREDITO 1234 POR $ 68,000 EN DROGUERIA" },
  { bank: "rappicard", channel: "correo", time: "8:31 p. m.", subject: "RappiCard - Resumen de transacción", text: "Realizaste una compra con tu RappiCard. Monto $84.500" },
  { bank: "transfiya", channel: "SMS", time: "11:10 a. m.", text: "CAMILA te envio $ 26.500 por Transfiya. Revisa el saldo en tu cuenta de NEQUI." },
  { bank: "nequi", channel: "correo", time: "4:44 p. m.", subject: "¡Enviaste plata por Bre-B!", text: "Enviaste de manera exitosa 68.500 a la llave @lulo… de CAMILA R." },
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
