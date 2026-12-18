// Types for the generated vendor/luca-tell.js (Luca's reader, decision 0011). Kept by hand; mirrors luca-app
// packages/app/src/tell/types.ts for the parts the site uses.
export type TellKind = "expense" | "income" | "transfer" | "loan_given" | "loan_received" | "repayment_in" | "repayment_out";
export type DraftQuestion = {
  field: "amount" | "account" | "toAccount" | "type" | "person" | "category" | "loan" | "installments" | "date";
  prompt: string;
  options: { label: string; value: string }[];
};
export type TellDraft = {
  id: string;
  kind: TellKind | null;
  amountCents: number | null;
  title: string;
  categoryId: string | null;
  accountId: string | null;
  toAccountId: string | null;
  person: string | null;
  occurredAt: string;
  loanId?: string | null;
  installments?: number | null;
  questions: DraftQuestion[];
  source: string;
};
export type TellAccount = { id: string; name: string; institution: string | null; kind: string };
export type TellCategory = { id: string; name: string; type: "expense" | "income" };
export type TellContext = {
  accounts: TellAccount[];
  loans?: { id: string; direction: "lent" | "borrowed"; name: string; outstandingCents: number }[];
  categories: TellCategory[];
  now: Date;
  timeZone?: string;
};
export function readTell(text: string, ctx: TellContext): { drafts: TellDraft[]; understood: boolean };
export function validateDrafts(drafts: TellDraft[], ctx: TellContext): TellDraft[];
export const DEFAULT_CATEGORIES: readonly { id: string; kind: "expense" | "income"; name: string; icon: string; optional?: boolean }[];
