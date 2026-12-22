/**
 * The legal pages: /eliminar-cuenta meets what Google Play asks of an account-deletion page (design/docs/site/
 * landing-page.md §11), the policy and the waitlist agree on the version, and every internal link of the site works.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { CONSENT_VERSION } from "../src/waitlist";

const SITE = new URL("..", import.meta.url).pathname;
const DIST = SITE + ".test-dist-legal";
const HOST = "https://luca.web-projects.app";
const read = (p: string) => readFileSync(DIST + p, "utf8");
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
let deletion = "";
let policy = "";
let pages: string[] = [];

beforeAll(async () => {
  process.env.LUCA_SITE_DIST = DIST;
  delete process.env.LUCA_POLICY_PUBLISH;
  const build = "../scripts/build.ts";
  await import(/* @vite-ignore */ build);
  deletion = read("/eliminar-cuenta.html");
  policy = read("/privacidad.html");
  pages = (readdirSync(DIST, { recursive: true }) as string[]).filter((f) => f.endsWith(".html")).map((f) => "/" + f);
}, 60_000);

describe("/eliminar-cuenta", () => {
  it("names the app and the developer as the store does, and can be indexed", () => {
    expect(text(deletion)).toContain("Luca: finanzas personales , de Cristack - Web Projects");
    expect(deletion).not.toContain('name="robots"');
    expect(deletion.match(/<h1>/g)).toHaveLength(1);
  });

  it("offers the request by email first, without the app", () => {
    expect(deletion).toContain('href="mailto:privacidad@luca.web-projects.app?subject=Eliminar%20mi%20cuenta%20de%20Luca"');
    expect(deletion.indexOf("<h2>Sin la app")).toBeGreaterThan(0);
    expect(deletion.indexOf("<h2>Sin la app")).toBeLessThan(deletion.indexOf("<h2>Desde la app"));
  });

  it("says what is deleted, what is kept and for how long, and how to delete a sample or an idea", () => {
    for (const h of ["Qué se borra", "Qué queda y por cuánto tiempo", "Borrar solo una muestra o una idea"]) expect(deletion).toContain(`<h2>${h}</h2>`);
    expect(text(deletion)).toContain("máximo 15 días hábiles");
  });

  it("carries no internal note, placeholder or personal detail of the responsable", async () => {
    const md = "../scripts/markdown";
    const { responsableName } = await import(/* @vite-ignore */ md);
    const name = responsableName(readFileSync(SITE + "design/docs/launch/politica-de-privacidad.md", "utf8")) as string;
    const main = deletion.slice(deletion.indexOf("<main"), deletion.indexOf("</main>"));
    expect(main).not.toContain("DRAFT");
    expect(main).not.toMatch(/\[[A-ZÁÉÍÓÚ]{3}/);
    for (const part of name.split(/\s+/)) expect(main).not.toContain(part);
  });

  it("is linked from every page's footer and from the policy", () => {
    for (const p of pages) expect(read(p).split('<footer class="site-footer">')[1], p).toContain('<a href="/eliminar-cuenta">Eliminar tu cuenta</a>');
    expect(policy).toContain(`href="${HOST}/eliminar-cuenta"`);
  });
});

describe("legal pages", () => {
  it("the policy's version is the one the waitlist stores", () => {
    expect(policy).toContain(`<strong>Versión:</strong> ${CONSENT_VERSION} `);
    expect(policy).toContain(`versión <code>${CONSENT_VERSION}</code>`);
  });

  it("every internal link points to a page (and an id) that exists", () => {
    for (const p of pages) {
      const html = read(p);
      for (const [, raw] of html.matchAll(/href="([^"]+)"/g)) {
        const href = raw!.startsWith(HOST) ? raw!.slice(HOST.length) || "/" : raw!;
        if (/^(https?:|mailto:)/.test(href)) continue;
        const [path, id] = href.split("#") as [string, string | undefined];
        const file = path === "" ? p : path === "/" ? "/index.html" : /\.\w+$/.test(path) ? path : `${path}.html`;
        expect(existsSync(DIST + file), `${p} → ${raw}`).toBe(true);
        if (id) expect(read(file), `${p} → ${raw}`).toContain(`id="${id}"`);
      }
    }
  });
});
