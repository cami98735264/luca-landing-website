/**
 * The story's figures. The design states carry the amounts for the example sentence (marked with data-cifra); when the
 * visitor tells another expense, or puts the transfer in another category, the same marks are rewritten here so every
 * step still adds up. Pure on a parsed state: no figure is typed in this file, all start from the design's own.
 */
export type Gasto = { title: string; amount: number; category: string; categoryId: string; account: string; phrase: string; icon?: string };
/** What the visitor changed. `envio`: the category picked for the transfer (name and icon). */
export type Facts = { gasto: Gasto | null; envio: { name: string; icon: string } | null };

export const pesos = (s: string) => Number((s.match(/\$([\d.]+)/)?.[1] ?? "0").replace(/\./g, "")) * (/[−-]\s*\$/.test(s) ? -1 : 1);
export const cop = (n: number) => "$" + Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const swap = (text: string, n: number) => text.replace(/\$[\d.]+/, () => cop(n));

const all = (el: ParentNode, k: string) => el.querySelectorAll<HTMLElement>(`[data-cifra="${k}"]`);
const set = (el: ParentNode, k: string, f: (old: string) => string) => { for (const e of all(el, k)) e.textContent = f(e.textContent ?? ""); };

/** The expense the design tells: amount of the marked row (or draft) in this state; 0 when the state doesn't have it. */
const rowAmount = (el: ParentNode) => Math.abs(pesos((all(el, "efectivo-monto")[0] ?? all(el, "monto")[0])?.textContent ?? ""));

/** Rewrites one state. `base` = the example's amount (read from the review state); `envio` = the transfer's amount. */
export function apply(ref: string, scr: HTMLElement, facts: Facts, base: number, envio: number): void {
  const g = facts.gasto;
  const d = g ? g.amount - base : 0;
  if (g) {
    if (rowAmount(scr)) {
      for (const k of ["efectivo-monto", "monto"]) set(scr, k, (t) => swap(t, g.amount));
      for (const k of ["efectivo-titulo", "titulo"]) set(scr, k, () => g.title);
      set(scr, "efectivo-detalle", (t) => t.replace(/^[^·]+/, g.account + " "));
      const pic = scr.querySelector<HTMLElement>("[data-fila='efectivo'] .cat, [data-borradores] .cat");
      if (pic && g.categoryId !== "transporte") neutral(pic, g.icon);
    }
    set(scr, "cuenta", () => g.account);
    set(scr, "tipo", (t) => t.replace(/·.*/, "· " + g.category));
    set(scr, "frase", () => `“${g.phrase}”`);
    set(scr, "resumen", () => `${g.title} −${cop(g.amount)}`);
    for (const b of scr.querySelectorAll("[data-borradores] .link")) b.setAttribute("aria-label", `Quitar ${g.title}`);
    if (rowAmount(scr)) set(scr, "hoy", (t) => swap(t, Math.abs(pesos(t)) + d));
    set(scr, "saldo", (t) => swap(t, pesos(t) - d));
    set(scr, "salio", (t) => swap(t, Math.abs(pesos(t)) + d));
    set(scr, "gastado", (t) => swap(t, pesos(t) + d));
    set(scr, "quedaron", (t) => swap(t, pesos(t) - d));
  }
  if (facts.envio && ref === "02-inicio#recorrido-al-dia") { const pic = scr.querySelector<HTMLElement>(".list .tx .cat svg"); if (pic) pic.outerHTML = facts.envio.icon; }
  if (scr.querySelector("[data-categoria]")) stats(scr, facts, d, base, envio);
  if (g?.categoryId === "domicilios") delivery(scr, g);
}

function neutral(pic: HTMLElement, icon?: string) {
  pic.style.background = "var(--color-surface-sunken)";
  pic.style.color = "var(--color-ink-muted)";
  if (icon) pic.innerHTML = icon;
}

/** Estadísticas: the expense and the transfer move between bars; the bars always sum the total above them. */
function stats(scr: HTMLElement, facts: Facts, d: number, base: number, envio: number) {
  const bars = [...scr.querySelectorAll<HTMLElement>("[data-categoria]")];
  const name = (b: HTMLElement) => b.dataset.categoria!;
  const v = new Map(bars.map((b) => [name(b), pesos(b.querySelector(".t-amount-md")!.textContent!)]));
  const bar = (n: string) => (v.has(n) ? n : "Otros");
  const add = (n: string, x: number) => v.set(bar(n), v.get(bar(n))! + x);
  if (facts.gasto) { add("Transporte", -base); add(facts.gasto.category, facts.gasto.amount); }
  if (facts.envio) { add("Regalos", -envio); add(facts.envio.name, envio); }
  const total = [...v.values()].reduce((a, b) => a + b, 0), max = Math.max(...v.values());
  for (const b of bars) {
    const n = v.get(name(b))!, amt = b.querySelector(".t-amount-md")!;
    amt.firstChild!.textContent = cop(n) + " ";
    amt.querySelector("span")!.textContent = `${Math.round((n / total) * 100)} %`;
    b.querySelector<HTMLElement>(".fill")!.style.width = `${(n / max) * 100}%`;
  }
  const box = bars[0]!.parentElement!;
  bars.sort((a, b) => Number(name(a) === "Otros") - Number(name(b) === "Otros") || v.get(name(b))! - v.get(name(a))!).forEach((b) => { if (v.get(name(b))! > 0) box.append(b); else b.remove(); });
  if (!d) return;
  for (const p of scr.querySelectorAll<HTMLElement>("[data-cifra='diario']")) {
    const days = Number(p.nextElementSibling?.textContent?.match(/\d+/)?.[0]);
    p.textContent = cop(total / days);
  }
  const col = scr.querySelector<SVGElement>("[data-barra='salio']");
  if (col) { const h = Number(col.getAttribute("height")), y = Number(col.getAttribute("y")), n = (h * total) / (total - d); col.setAttribute("height", String(n)); col.setAttribute("y", String(y + h - n)); }
}

/** Domicilios and its budget, when what the visitor told is a delivery. */
function delivery(scr: HTMLElement, g: Gasto) {
  if (!all(scr, "cat-total").length) return;
  const limit = pesos(all(scr, "presu-limite")[0]!.textContent!);
  const total = pesos(all(scr, "cat-total")[0]!.textContent!) + g.amount;
  for (const k of ["cat-total", "presu-gastado"]) set(scr, k, () => cop(total));
  const over = total > limit, bar = all(scr, "presu-barra")[0]!, card = bar.closest<HTMLElement>(".budget")!;
  bar.style.width = `${Math.min(100, (total / limit) * 100)}%`;
  bar.parentElement!.setAttribute("aria-label", `${Math.round((total / limit) * 100)} % del límite`);
  card.classList.toggle("over", over);
  set(scr, "presu-queda", (t) => (over ? `Te pasaste por ${cop(total - limit)}` : swap(t, limit - total)));
  for (const [list, sub] of [["comercios", "1 compra"], ["categoria", `${g.account} · 15 dic`]] as const) {
    const box = scr.querySelector(`[data-lista="${list}"]`)!, row = box.firstElementChild!.cloneNode(true) as HTMLElement;
    const [t, s] = row.querySelectorAll("p");
    t!.textContent = g.title; s!.textContent = sub; row.querySelector(".t-amount-md")!.textContent = "−" + cop(g.amount);
    if (list === "comercios") box.append(row); else box.prepend(row);
  }
}
