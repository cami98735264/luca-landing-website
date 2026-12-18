// Minimal typings for what the tests use from Node (the site's tsconfig only loads Workers types on purpose).
declare module "node:sqlite" {
  export class StatementSync {
    all(...params: unknown[]): Record<string, unknown>[];
    get(...params: unknown[]): Record<string, unknown> | undefined;
    run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  }
  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): StatementSync;
    close(): void;
  }
}
declare module "node:fs" {
  export function readFileSync(path: string | URL, enc: "utf8"): string;
  export function existsSync(path: string | URL): boolean;
  export function readdirSync(path: string | URL, opts?: { recursive?: boolean }): string[];
  export function statSync(path: string | URL): { size: number; isFile(): boolean };
}
declare module "node:child_process" {
  export function execFileSync(cmd: string, args: string[], opts?: Record<string, unknown>): unknown;
}
declare module "node:zlib" {
  export function gzipSync(data: string | Uint8Array, opts?: { level?: number }): Uint8Array;
}

declare const process: { env: Record<string, string | undefined> };

declare module "*.sql?raw" {
  const text: string;
  export default text;
}
