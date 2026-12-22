/**
 * Chapter 5 "Pruébalo": Luca's real reader (vendor/luca-tell.js, generated from luca-app; decision 0011) running in
 * the visitor's browser. Nothing is sent or stored. Mirrors the app's review (04-cuentale/revision): one card per
 * draft, questions with quick answers, Guardar disabled until every question is answered.
 */
import { DEFAULT_CATEGORIES, readTell, validateDrafts, type DraftQuestion, type TellAccount, type TellContext, type TellDraft } from "../../vendor/luca-tell.js";

const KIND_LABEL: Record<string, string> = {
  expense: "Gasto", income: "Ingreso", transfer: "Transferencia", loan_given: "Le prestaste", loan_received: "Te prestaron",
  repayment_in: "Te pagaron un préstamo", repayment_out: "Pagaste un préstamo",
};
const categories = DEFAULT_CATEGORIES.filter((c) => !c.optional).map((c) => ({ id: c.id, name: c.name, type: c.kind }));
const catName = (id: string | null) => categories.find((c) => c.id === id)?.name ?? null;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const cop = (cents: number) => "$" + Math.round(cents / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
function signed(d: TellDraft): { text: string; cls: string } {
  if (d.amountCents == null) return { text: "—", cls: "" };
  const v = cop(d.amountCents);
  switch (d.kind) {
    case "expense": case "repayment_out": return { text: "\u2212" + v, cls: "" };
    case "income": case "repayment_in": return { text: "+" + v, cls: "income" };
    case "transfer": return { text: "⇄ " + v, cls: "transfer" };
    case "loan_given": case "loan_received": return { text: v, cls: "loan" };
    default: return { text: v, cls: "" };
  }
}

export function applyAnswer(d: TellDraft, q: DraftQuestion, value: string): TellDraft {
  const rest = d.questions.filter((x) => x !== q);
  switch (q.field) {
    case "amount": return { ...d, amountCents: Number(value) || null, questions: rest };
    case "account": return { ...d, accountId: value, questions: rest };
    case "toAccount": return { ...d, toAccountId: value, questions: rest };
    case "type": return { ...d, kind: value as TellDraft["kind"], questions: rest };
    case "person": return { ...d, person: value, questions: rest };
    case "category": return { ...d, categoryId: value, questions: rest };
    case "loan": return value === "not"
      ? { ...d, kind: d.kind === "repayment_in" ? "income" : "expense", loanId: null, categoryId: null, questions: rest }
      : { ...d, loanId: value, questions: rest };
    case "installments": return { ...d, installments: Number(value) || 1, questions: rest };
    case "date": return Number.isNaN(Date.parse(value)) ? d : { ...d, occurredAt: value, questions: rest };
    default: return { ...d, questions: rest };
  }
}

export function mount(root: HTMLElement, opts: { accounts: () => TellAccount[] }) {
  const form = root.querySelector<HTMLFormElement>("[data-try-form]")!;
  const input = form.querySelector<HTMLInputElement>("input")!;
  const out = root.querySelector<HTMLElement>("[data-try-out]")!;
  let ctx: TellContext = { accounts: opts.accounts(), categories, loans: [], now: new Date() };
  let drafts: TellDraft[] = [];
  let sentence = "";
  const anim = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.addEventListener("accounts", () => { ctx = { ...ctx, accounts: opts.accounts() }; });

  const accountName = (id: string | null) => (id ? ctx.accounts.find((a) => a.id === id)?.name ?? (id === "cash" ? "Efectivo" : null) : null);

  function renderDrafts() {
    const open = drafts.reduce((n, d) => n + d.questions.length, 0);
    const cards = drafts.map((d, i) => {
      const a = signed(d);
      const rows: [string, string | null][] = [
        ["Tipo", d.kind ? KIND_LABEL[d.kind] ?? null : null],
        ["Categoría", catName(d.categoryId)],
        ["Cuenta", accountName(d.accountId)],
        ["A", d.kind === "transfer" ? accountName(d.toAccountId) : null],
        ["Persona", d.person],
        ["Cuotas", d.installments && d.installments > 1 ? `${d.installments} cuotas` : null],
        ["Fecha", "Hoy"],
      ];
      const qs = d.questions.map((q, qi) => `<div class="question" role="group" aria-label="${esc(q.prompt)}"><span>${esc(q.prompt)}</span>
        <div class="chips">${q.options.slice(0, 6).map((o, oi) => `<button type="button" class="chip" data-d="${i}" data-q="${qi}" data-o="${oi}">${esc(o.label)}</button>`).join("")}</div></div>`).join("");
      return `<article class="draft${anim ? " draft-anim" : ""}">
        <div class="top"><p class="title">${esc(d.title)}</p><p class="amount ${a.cls}">${a.text}</p></div>
        <dl>${rows.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v!)}</dd></div>`).join("")}</dl>
        ${qs}<p class="by">Entendido por: Lector de Luca</p></article>`;
    }).join("");
    const reason = open ? `<p class="reason">Responde ${open} ${open === 1 ? "pregunta" : "preguntas"} para poder guardar</p>` : "";
    const n = drafts.length;
    out.innerHTML = `<p class="example-tag">Lo que entendió de “${esc(sentence)}”</p><div class="drafts">${cards}</div>
      <div class="try-actions">${reason}<button type="button" class="btn btn-primary" data-save${open ? " disabled" : ""}>Guardar ${n} ${n === 1 ? "movimiento" : "movimientos"}</button></div>`;
  }

  function renderSaved() {
    const items = drafts.map((d) => {
      const a = signed(d);
      const meta = [d.kind ? KIND_LABEL[d.kind] : null, catName(d.categoryId), accountName(d.accountId), "Hoy"].filter(Boolean).join(" · ");
      return `<li><span class="t"><b>${esc(d.title)}</b><span>${esc(meta)}</span></span><span class="amount ${a.cls}">${a.text}</span></li>`;
    }).join("");
    out.innerHTML = `<div class="msg msg-ok" role="status">Listo. Así quedaría en tus movimientos.</div><ul class="saved-list" role="list">${items}</ul>
      <button type="button" class="btn btn-text" data-again>Probar otra frase</button>`;
  }

  function read(text: string) {
    sentence = text.trim();
    if (!sentence) {
      out.innerHTML = `<p class="msg msg-info">Escribe algo primero, por ejemplo: pagué 25 mil de almuerzo con Nequi.</p>`;
      input.focus();
      return;
    }
    ctx = { ...ctx, now: new Date() };
    const r = readTell(sentence, ctx);
    drafts = validateDrafts(r.drafts, ctx);
    if (!r.understood || drafts.length === 0) {
      out.innerHTML = `<p class="msg msg-warn">No te entendí bien. En “${esc(sentence)}” no encontré un monto ni qué pasó. Escríbelo con el monto, en qué fue y con qué cuenta.</p>`;
      return;
    }
    renderDrafts();
  }

  form.addEventListener("submit", (e) => { e.preventDefault(); read(input.value); });
  for (const b of root.querySelectorAll<HTMLButtonElement>("[data-sugg]")) b.addEventListener("click", () => { input.value = b.textContent ?? ""; read(input.value); });
  out.addEventListener("click", (e) => {
    const t = (e.target as HTMLElement).closest("button");
    if (!t) return;
    if (t.dataset.d != null) {
      const d = drafts[Number(t.dataset.d)]!;
      const q = d.questions[Number(t.dataset.q)]!;
      const o = q.options[Number(t.dataset.o)]!;
      drafts[Number(t.dataset.d)] = applyAnswer(d, q, o.value);
      drafts = validateDrafts(drafts, ctx);
      renderDrafts();
      out.querySelector<HTMLElement>(".question .chip, [data-save]")?.focus();
    } else if (t.hasAttribute("data-save")) {
      renderSaved();
      out.querySelector<HTMLElement>("[data-again]")?.focus();
    } else if (t.hasAttribute("data-again")) {
      out.innerHTML = "";
      input.value = "";
      input.focus();
    }
  });
}
