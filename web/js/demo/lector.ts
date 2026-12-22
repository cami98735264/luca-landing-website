/**
 * Luca's reader for the tour's typing step (vendor/luca-tell.js, the app's own reader; decision 0011). Loaded only when
 * the visitor gets there. Nothing is sent or stored. The story needs one expense of today, paid from an account with
 * money in it; anything else Luca understands is answered with a line that says what to try.
 */
import { DEFAULT_CATEGORIES, readTell, validateDrafts, type DraftQuestion, type TellContext, type TellDraft } from "../../../vendor/luca-tell.js";
import { applyAnswer } from "../tell";
import { cop, type Gasto } from "./figures";

const ACCOUNTS = [
  { id: "nequi", name: "Nequi", institution: "nequi", kind: "wallet" },
  { id: "davivienda", name: "Davivienda", institution: "davivienda", kind: "savings" },
  { id: "cash", name: "Efectivo", institution: "cash", kind: "cash" },
];
const cats = DEFAULT_CATEGORIES.filter((c) => !c.optional);
const context = (now: Date): TellContext => ({ accounts: ACCOUNTS, categories: cats.map((c) => ({ id: c.id, name: c.name, type: c.kind })), loans: [], now, timeZone: "America/Bogota" });

export type Reading =
  | { ok: true; gasto: Gasto; icon: string }
  | { ok: false; ask: DraftQuestion; draft: TellDraft; phrase: string }
  | { ok: false; say: string };

const day = (d: string | Date) => new Date(new Date(d).getTime() - 5 * 3600_000).toISOString().slice(0, 10);

function judge(drafts: TellDraft[], phrase: string, now: Date, cash: number): Reading {
  const d = drafts[0]!;
  if (drafts.length > 1) return { ok: false, say: "Luca los lee todos, pero este recorrido lleva uno solo. Escribe un gasto." };
  const q = d.questions[0];
  if (q) return { ok: false, ask: q, draft: d, phrase };
  if (d.kind !== "expense") return { ok: false, say: "Eso también lo lee Luca. Para este recorrido, escribe un gasto." };
  if (day(d.occurredAt) !== day(now)) return { ok: false, say: "Para este recorrido, escribe un gasto de hoy." };
  const amount = Math.round((d.amountCents ?? 0) / 100);
  if (d.accountId === "cash" && amount > cash) return { ok: false, say: `En este ejemplo tienes ${cop(cash)} en efectivo. Prueba con un gasto más pequeño.` };
  if (amount > 400_000) return { ok: false, say: "Es mucho para la cuenta de este ejemplo. Prueba con un gasto más pequeño." };
  const c = cats.find((x) => x.id === d.categoryId);
  return { ok: true, icon: c?.icon ?? "circle-dashed", gasto: { title: d.title, amount, category: c?.name ?? "Sin categoría", categoryId: d.categoryId ?? "", account: ACCOUNTS.find((a) => a.id === d.accountId)?.name ?? "Efectivo", phrase } };
}

export function read(text: string, now: Date, cash: number): Reading {
  const phrase = text.trim();
  const ctx = context(now), r = readTell(phrase, ctx), drafts = validateDrafts(r.drafts, ctx);
  if (!r.understood || !drafts.length) return { ok: false, say: "No te entendí bien. Escribe el monto, en qué fue y con qué pagaste." };
  return judge(drafts, phrase, now, cash);
}

export function answer(draft: TellDraft, q: DraftQuestion, value: string, phrase: string, now: Date, cash: number): Reading {
  return judge(validateDrafts([applyAnswer(draft, q, value)], context(now)), phrase, now, cash);
}
