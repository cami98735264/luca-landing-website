/**
 * The interactive demo (scripts/demo.ts, web/js/demo/): generated from the pinned design, with a tour that still fits it,
 * a voice that still says what is written, figures that add up, and nothing requested before the visitor opens it.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { parseHTML } from "linkedom";
import { designHash, generateDemo, loadPublish, pinProblem, tourPrints, tourProblems, type Demo } from "../scripts/demo";
import { loadVoice, sha, voiceProblems, type VoiceManifest } from "../scripts/voz";
import { read as readPhrase } from "../web/js/demo/lector";

const SITE = new URL("..", import.meta.url).pathname;
const DIST = SITE + ".test-dist-demo";
const REVIEWED = JSON.parse(readFileSync(SITE + "web/demo/revisado.json", "utf8")) as { pasos: Record<string, string> };
let demo: Demo;
let index = "";
let files: string[] = [];
const gz = (f: string) => gzipSync(readFileSync(DIST + "/demo/" + f), { level: 9 }).length;
const copy = (d: Demo): Demo => ({ ...d, tour: structuredClone(d.tour), screens: new Map([...d.screens].map(([k, v]) => [k, structuredClone(v)])) });

beforeAll(async () => {
  process.env.LUCA_SITE_DIST = DIST;
  delete process.env.LUCA_POLICY_PUBLISH;
  const build = "../scripts/build.ts?demo";
  await import(/* @vite-ignore */ build);
  demo = await generateDemo();
  index = readFileSync(DIST + "/index.html", "utf8");
  files = (readdirSync(DIST + "/demo", { recursive: true }) as string[]).filter((f) => /\.(js|css|json)$/.test(f));
}, 90_000);

describe("stays current with the design", () => {
  it("is generated from the commit the site pins", () => {
    expect(pinProblem()).toBeNull();
    const m = JSON.parse(readFileSync(DIST + "/demo/" + files.find((f) => f.startsWith("manifiesto-"))!, "utf8")) as { design: string };
    expect(m.design).toBe(designHash(SITE + "design"));
  });
  it("has a tour whose screens, states and hotspots all exist and connect", () => expect(tourProblems(demo)).toEqual([]));
  it("notices a screen, a state or a hotspot that is gone", () => {
    const [first, , , fourth] = demo.tour.steps;
    let d = copy(demo); d.screens.delete(first!.at.split("#")[0]!);
    expect(tourProblems(d).join()).toContain("does not exist");
    d = copy(demo); const [id, st] = fourth!.at.split("#") as [string, string]; delete d.screens.get(id)!.states[st];
    expect(tourProblems(d).join()).toContain(`has no state "${st}"`);
    d = copy(demo); const s = d.screens.get(id)!.states[st]!; s.h = s.h.replaceAll("voice-btn", "otro-btn");
    expect(tourProblems(d).join()).toContain("matches nothing");
    d = copy(demo); const t = d.screens.get(id)!.states[st]!; t.h = t.h.replaceAll(/ data-go="[^"]*"/g, "");
    expect(tourProblems(d).join()).toContain("no longer a hotspot");
  });
  it("was re-read since the tour's states last changed (after re-reading the lines: pnpm demo:revisado)", () => expect(tourPrints(demo)).toEqual(REVIEWED.pasos));
});

describe("voice", () => {
  const text = [{ id: "a", text: "Hola" }];
  const v = (over: Partial<VoiceManifest["voice"] & object> = {}): VoiceManifest => ({ voice: { name: "x", model: null, license: "y", placeholder: false, ai: false, ...over }, lines: { a: { text: sha("Hola"), audio: "0", seconds: 1 } } });
  it("matches its script", () => expect(voiceProblems(loadVoice())).toEqual([]));
  it("notices a changed line, a missing file and a placeholder", () => {
    expect(voiceProblems(v(), false, [{ id: "a", text: "Hola, tú" }]).join()).toContain("changed after it was recorded");
    expect(voiceProblems(v(), true, text).join()).toContain("a.mp3 is missing");
    expect(voiceProblems(v({ placeholder: true, license: "placeholder, not licensed for publishing" }), true, text).join()).toContain("not licensed for publishing");
    expect(voiceProblems({ voice: null, lines: {} }, true, text)).toEqual([]);
  });
  it("talks like a person (questions and an exclamation are welcome), with nothing a voice stumbles on", () => {
    for (const s of demo.tour.steps) for (const x of [...s.voz, s.hecho, s.ayuda]) {
      if (!x) continue;
      const spoken = x.dicho ?? x.t;
      expect(x.t.length, x.t).toBeLessThanOrEqual(105); // two or three caption lines
      expect(spoken, x.t).not.toMatch(/[:;…()"«»\d$%]| - /);
      expect(spoken, x.t).toMatch(/[.?!]$/);
      expect(x.pausa).toBeGreaterThanOrEqual(0);
      expect(x.pausa).toBeLessThanOrEqual(1500);
    }
  });
});

describe("lines stay true", () => {
  it("answers and hints in every step he can act on", () => { for (const s of demo.tour.steps) { expect(!!s.hecho, s.id).toBe(!!s.tap); expect(s.ayuda, s.id).toBeTruthy(); } });
  it("says no figure the visitor may have changed", () => {
    // After he types, only the transfer ($50.000) and the budget's limit ($200.000) are the same for everyone.
    const from = demo.tour.steps.findIndex((s) => s.escribe);
    for (const s of demo.tour.steps.slice(from)) for (const x of [...s.voz, s.hecho, s.ayuda]) expect((x?.t ?? "").replace(/(cincuenta|doscientos) mil pesos/g, ""), x?.t).not.toMatch(/\b(mil|cien|cientos|millón|millones|pesos)\b/);
    for (const s of demo.tour.steps.slice(from + 1)) for (const x of [...s.voz, s.hecho, s.ayuda]) expect(x?.t ?? "").not.toMatch(/taxi|transporte|en efectivo/i);
  });
});

describe("what it shows", () => {
  it("shows no claim the site can't make, in any state", () => {
    const never = loadPublish().never.map((n) => new RegExp(n, "i"));
    for (const s of demo.screens.values()) for (const [k, st] of Object.entries(s.states)) for (const n of never) expect(n.test(st.h.replace(/<[^>]+>/g, " ")), `${s.id}#${k} ${n}`).toBe(false);
  });
  it("has steps that add up, also with other expenses and categories", async () => {
    const { apply, pesos } = await import("../web/js/demo/figures");
    const dom = (ref: string) => { const [id, st] = ref.split("#") as [string, string]; return parseHTML(`<!doctype html><html><body><section>${demo.screens.get(id)!.states[st]!.h.replaceAll("data-s=", "style=")}</section></body></html>`).document.querySelector("section") as unknown as HTMLElement; };
    const fig = (el: HTMLElement, k: string) => pesos(el.querySelector(`[data-cifra="${k}"]`)!.textContent!);
    const ex = (amount: number, category: string, categoryId: string) => ({ title: "Prueba", amount, category, categoryId, account: "Nequi", phrase: "x" });
    for (const gasto of [null, ex(35_000, "Comida fuera", "comida"), ex(80_000, "Domicilios", "domicilios"), ex(7_500, "Transporte", "transporte")]) {
      for (const envio of [null, { name: "Mercado", icon: "<svg></svg>" }, { name: "Otros", icon: "<svg></svg>" }]) {
        const go = (ref: string) => { const el = dom(ref); apply(ref, el, { gasto, envio }, 12_000, 50_000); return el; };
        const before = go("02-inicio#recorrido-por-revisar"), after = go("02-inicio#recorrido-al-dia"), stats = go("05-estadisticas#recorrido");
        expect(fig(before, "saldo") - fig(after, "saldo")).toBe(50_000);
        expect(fig(before, "saldo")).toBe(2_079_400 - (gasto?.amount ?? 12_000));
        const bars = [...stats.querySelectorAll("[data-categoria] .t-amount-md")].reduce((n, e) => n + pesos(e.textContent!), 0);
        expect(bars).toBe(Math.abs(fig(after, "salio")));
        const list = go("03-movimientos#recorrido-efectivo");
        expect(Math.abs(fig(list, "hoy"))).toBe(107_200 + (gasto?.amount ?? 12_000));
      }
    }
  });
  it("reads the tour's example with Luca's real reader", () => {
    const w = demo.tour.steps.find((s) => s.escribe)!.escribe!;
    const r = readPhrase(w.ejemplo, new Date("2026-12-15T13:27:00-05:00"), 80_000);
    expect(r).toMatchObject({ ok: true, gasto: { title: "Taxi", amount: 12_000, category: "Transporte", account: "Efectivo" } });
    expect(readPhrase("hola", new Date(), 80_000).ok).toBe(false);
  });
});

describe("weight and privacy", () => {
  it("asks for nothing until it is opened, and stays within budget", () => {
    expect(index.match(/(?:src|href)="\/demo\/[^"]*"/g)).toBeNull();
    expect(index).toMatch(/data-demo="\/demo\/main-[0-9a-f]+\.js"/);
    const of = (p: string) => files.filter((f) => f.startsWith(p)).reduce((n, f) => n + gz(f), 0);
    // To open: player, two stylesheets and the manifest. The reader and each screen come later, one by one.
    expect(of("main-") + of("escena-") + of("fono-") + of("manifiesto-")).toBeLessThanOrEqual(35 * 1024);
    expect(of("lector-")).toBeLessThanOrEqual(18 * 1024);
    for (const f of files.filter((f) => f.endsWith(".json") && !f.startsWith("manifiesto-"))) expect(gz(f), f).toBeLessThanOrEqual(20 * 1024);
  });
  it("has no inline styles, other origins, cookies or storage", () => {
    for (const f of files) {
      const s = readFileSync(DIST + "/demo/" + f, "utf8");
      expect(s, f).not.toMatch(/<[^>]+\sstyle=\\?"/);
      expect(s.replaceAll("http://www.w3.org/2000/svg", "").match(/(?:https?:)?\/\/[a-z0-9-]+\.[a-z]{2,}[^"'\s]*/g) ?? [], f).toEqual([]);
      for (const bad of ["document.cookie", "localStorage", "sessionStorage", "indexedDB", "sendBeacon"]) expect(s.includes(bad), `${f} ${bad}`).toBe(false);
    }
  });
  it("shows only images it serves", () => {
    for (const s of demo.screens.values()) for (const st of Object.values(s.states)) for (const m of st.h.matchAll(/\ssrc="([^"]+)"/g)) expect(existsSync(DIST + m[1]!), `${s.id} ${m[1]}`).toBe(true);
  });
  it("takes every duration, curve and distance from the design's motion tokens", () => {
    const tokens = readFileSync(SITE + "design/tokens/luca.css", "utf8");
    for (const f of ["web/js/demo/motion.ts", "web/demo/phone.css", "web/demo/demo.css"]) {
      const s = readFileSync(SITE + f, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      expect(s.match(/\b\d+(?:\.\d+)?m?s\b(?!")|cubic-bezier/g) ?? [], f).toEqual([]);
      for (const m of s.matchAll(/--motion-[a-z-]+[a-z]/g)) expect(tokens, `${f} ${m[0]}`).toContain(m[0] + ":");
    }
  });
});
