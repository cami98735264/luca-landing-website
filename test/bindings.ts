/** D1 test double backed by Node's built-in SQLite running the real migration (same approach as apps/api/test/bindings.ts). */
import { DatabaseSync } from "node:sqlite";
import waitlistSql from "../migrations/0001_waitlist.sql?raw";

const norm = (v: unknown) => (typeof v === "boolean" ? (v ? 1 : 0) : v === undefined ? null : v);

export function d1(): { db: D1Database; raw: DatabaseSync } {
  const raw = new DatabaseSync(":memory:");
  raw.exec(waitlistSql);
  const stmt = (sql: string, params: unknown[] = []) => ({
    bind: (...p: unknown[]) => stmt(sql, p.map(norm)),
    first: async (col?: string) => {
      const r = raw.prepare(sql).get(...params) ?? null;
      return col && r ? r[col] : r;
    },
    all: async () => ({ results: raw.prepare(sql).all(...params), success: true, meta: {} }),
    run: async () => {
      const r = raw.prepare(sql).run(...params);
      return { success: true, results: [], meta: { changes: Number(r.changes) } };
    },
  });
  return { db: { prepare: (sql: string) => stmt(sql) } as unknown as D1Database, raw };
}
