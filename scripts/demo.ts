/**
 * Generates the site's interactive demo from the design prototype (design/screens, decision 0018 addendum 2026-12-22).
 * Nothing of a screen is written here: every state is read from its screen.html, the design's own _kit/kit.js runs on it
 * and each hotspot is tapped once to record where it leads, so a change in the design reaches the demo at the next pin.
 *
 * What changes on the way, so the result fits the site's CSP (no inline styles, nothing from other origins):
 *   style="…"        → data-s="…" (set through the CSSOM by web/js/demo/phone.ts)
 *   <i data-lucide>  → the icon's own nodes from the same lucide version the design loads
 *   logos, marks     → copied from design/ (raster ones as WebP), under one hashed folder
 *   screen <style>   → scoped to its screen
 * Hand-made parts: web/demo/recorrido.json (the tour), web/demo/publicar.json (what is left out) and web/js/demo/.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";
import { parseHTML } from "linkedom";
import sharp from "sharp";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p: string) => readFileSync(p, "utf8");
const short = (s: string | Uint8Array) => createHash("sha256").update(s).digest("hex").slice(0, 10);
const TARGET = ["chrome111", "safari16", "firefox115"];

export type Exclusion = { screen: string; states?: string[]; why: string };
/** A row inside a published screen: the element matching `selector` whose text matches `text` is removed. */
export type Drop = { screen: string; selector: string; text: string; why: string };
export type Publish = { notice: string; never: string[]; exclude: Exclusion[]; drop: Drop[] };
/** `pausa`: silence after it (ms). `dicho`: how it is pronounced, when not as written. `con`: what on screen waits for it. */
export type Sentence = { t: string; pausa: number; dicho?: string; con?: "aviso" | "mira" | "entra" | "saldo" | "toca" };
export type Step = {
  /** Names the step's recording. */ id: string;
  /** What the narrator says to open the step, sentence by sentence (scripts/voz.ts). */ voz: Sentence[];
  /** Said when the visitor does it. */ hecho?: Sentence;
  /** Said once if he does nothing for a while. */ ayuda?: Sentence;
  /** State whose figures the balance shows before it changes. */ cambia?: string;
  chapter: number; at: string; tap: string | null; to: string | null; say: string; hint?: string; reloj: string;
  /** Notifications that drop in, in order. */ avisos?: string[];
  /** What to look at (outlined once). */ mira?: string;
  /** Where the touch cue sits when `tap` accepts several. */ foco?: string;
  /** Row that enters the list. */ entra?: string;
  /** Loading state shown before `to` (decision 0016). */ via?: string;
  /** Plays the confirm sound. */ guarda?: boolean;
  /** The chip tapped is the transfer's category. */ categoria?: boolean;
  escribe?: { caja: string; ejemplo: string; boton: string; enviar: string; pregunta: string };
};
export type Tour = { espera: number; chapters: string[]; steps: Step[] };
export type StateOut = { h: string; c: string; l: string; d?: 1; auto?: { ms: number; go: string } };
export type ScreenOut = { id: string; title: string; css: string; icons: Record<string, [string, Record<string, string>][]>; states: Record<string, StateOut> };
export type Demo = {
  /** Hash of every design file the demo reads: the demo is stale when it differs from the pinned design's. */
  design: string;
  screens: Map<string, ScreenOut>;
  css: string;
  assets: Map<string, Uint8Array>;
  lucide: string;
  /** The first notification of the tour as plain text, for the hero (always the design's own words and amount). */ aviso: { title: string; text: string };
  excluded: number; total: number; hotspots: number; notices: number;
  tour: Tour;
};

export const loadTour = () => JSON.parse(read(join(SITE, "web/demo/recorrido.json"))) as Tour;
export const loadPublish = () => JSON.parse(read(join(SITE, "web/demo/publicar.json"))) as Publish;
type Spec = { id: string; title: string; states: { id: string; label: string }[] };
const index = (design: string) => (JSON.parse(read(join(design, "screens/index.json"))) as { screens: Spec[] }).screens;

/** Everything the demo is made from, in one hash (screens, prototype kit, tokens and the images they show). */
export function designHash(design: string): string {
  const h = createHash("sha256");
  const add = (p: string) => { h.update(p); h.update(readFileSync(join(design, p))); };
  for (const p of ["screens/index.json", "screens/_kit/kit.css", "screens/_kit/kit.js", "tokens/luca.css", "tokens/themes.css"]) add(p);
  const imgs = new Set<string>();
  for (const s of index(design)) {
    const p = `screens/${s.id}/screen.html`;
    add(p);
    for (const m of read(join(design, p)).matchAll(/<img[^>]*\ssrc="([^"]+)"/g)) imgs.add(posix.normalize(posix.join("screens", s.id, m[1]!)));
  }
  for (const p of [...imgs].sort()) add(p);
  return h.digest("hex").slice(0, 16);
}

/** The design checkout must be the commit the site pins; null = fine (or not a git checkout, as in a tarball). */
export function pinProblem(design = join(SITE, "design")): string | null {
  const git = (...a: string[]) => execFileSync("git", a, { cwd: SITE, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  try {
    const pinned = git("ls-files", "-s", "design").split(/\s+/)[1];
    const have = git("-C", design, "rev-parse", "HEAD");
    if (pinned && pinned !== have) return `design/ is at ${have.slice(0, 7)} but the site pins ${pinned.slice(0, 7)}: run \`git submodule update --init design\`, or commit the new pin`;
    if (git("-C", design, "status", "--porcelain")) return "design/ has local changes that are in no commit";
  } catch { /* no git here */ }
  return null;
}

const isExcluded = (x: Exclusion[], id: string, state?: string) =>
  x.some((e) => (e.states ? e.screen === id && !!state && e.states.includes(state) : id === e.screen || id.startsWith(e.screen + "/")));

const require = createRequire(import.meta.url);
type IconNode = [string, Record<string, string>][];
export function iconsOf(version: string): (name: string) => IconNode | undefined {
  const pkg = JSON.parse(read(join(dirname(require.resolve("lucide")), "../../package.json"))) as { version: string };
  if (pkg.version !== version) throw new Error(`the design uses lucide ${version}, the site has ${pkg.version}: pnpm add -D lucide@${version}`);
  const icons = (require("lucide") as { icons: Record<string, unknown> }).icons;
  return (name) => {
    const n = icons[name.replace(/(^|-)([a-z0-9])/g, (_, __, c: string) => c.toUpperCase())] as [string, unknown, IconNode] | IconNode | undefined;
    return n && (typeof n[0] === "string" ? (n as [string, unknown, IconNode])[2] : (n as IconNode)).map(([t, a]) => [t, Object.fromEntries(Object.entries(a).filter(([k]) => k !== "key").map(([k, v]) => [k, String(v)]))]);
  };
}

/** Runs the design's kit.js on one state and taps every hotspot: element → where it leads, plus the state's auto-advance. */
function runKit(kit: string, id: string, state: string, section: string, proto: string) {
  const { document } = parseHTML(`<!doctype html><html lang="es-CO"><head><title>Luca</title></head><body>${section}<script type="application/json" id="luca-proto">${proto}</script></body></html>`);
  let went: string | null = null;
  const to = (href: string) => {
    const [path, hash = ""] = href.split("#");
    const file = path!.split("?")[0]!;
    went = (file === "SELF" ? id : posix.normalize(posix.join(id, posix.dirname(file)))) + "#" + decodeURIComponent(hash);
  };
  const location = { hash: "#" + state, search: "?proto", pathname: "SELF", assign: to, get href() { return "SELF?proto#" + state; }, set href(v: string) { to(v); } };
  const history = { length: 2, back: () => { went = "back"; } };
  const taps = new Map<Element, () => void>();
  const timers: { ms: number; fn: () => void }[] = [];
  // The kit only listens for clicks on hotspots: keep the handler to call it here instead of dispatching events.
  for (const el of document.querySelectorAll("section.screen, section.screen *"))
    (el as unknown as { addEventListener: unknown }).addEventListener = (type: string, fn: (e: unknown) => void) => {
      if (type === "click") taps.set(el, () => fn({ preventDefault() {}, stopPropagation() {} }));
    };
  const win = { lucide: undefined };
  new Function("document", "window", "location", "history", "addEventListener", "innerWidth", "setTimeout", "getComputedStyle", kit)(
    document, win, location, history, () => {}, 390, (fn: () => void, ms: number) => { timers.push({ ms, fn }); return 0; }, () => ({ getPropertyValue: () => "" }));
  const sec = document.querySelector("section.screen")!;
  let auto: { ms: number; go: string } | undefined;
  for (const t of timers.splice(0)) { went = null; t.fn(); if (went) auto = { ms: t.ms, go: went }; }
  const go = new Map<Element, string>();
  for (const [el, tap] of taps) {
    went = null;
    tap();
    const toast = sec.querySelector(".proto-toast");
    if (toast) { went = "toast:" + toast.textContent; toast.remove(); }
    if (went) go.set(el, went);
  }
  return { document, sec, go, auto };
}

/** Inline scripts of a screen (charts, scheme rows) run once here; colours stay CSS variables so dark mode still applies. */
function runScreenScripts(html: string): Document {
  const { document } = parseHTML(html);
  const code = [...document.querySelectorAll("script:not([src])")].filter((s) => s.id !== "luca-proto").map((s) => s.textContent ?? "").join("\n;\n");
  if (code.trim()) {
    new Function("document", "getComputedStyle", code)(document, () => ({ getPropertyValue: (n: string) => `var(${n})` }));
    for (const el of document.querySelectorAll("svg *")) for (const a of ["fill", "stroke"]) {
      const v = el.getAttribute(a);
      if (v?.startsWith("var(")) { el.removeAttribute(a); el.setAttribute("style", `${a}:${v};${el.getAttribute("style") ?? ""}`); }
    }
  }
  return document as unknown as Document;
}

const FOCUSABLE = "button, a[href], input, select, textarea, [tabindex]";
const NATIVE = /^(BUTTON|INPUT|SELECT|TEXTAREA)$/;

export async function generateDemo(design = join(SITE, "design")): Promise<Demo> {
  const publish = loadPublish();
  const specs = index(design);
  for (const e of publish.exclude) {
    const s = specs.find((x) => x.id === e.screen);
    if (!s) throw new Error(`publicar.json leaves out ${e.screen}, which is not in the design any more`);
    for (const st of e.states ?? []) if (!s.states.some((x) => x.id === st)) throw new Error(`publicar.json leaves out ${e.screen}#${st}, which is not in the design any more`);
  }
  const dropped = new Set<Drop>();
  const never = publish.never.map((n) => new RegExp(n, "i"));
  const known = new Map(specs.map((s) => [s.id, new Set(s.states.map((x) => x.id))]));
  const kitJs = read(join(design, "screens/_kit/kit.js"));
  const assets = new Map<string, Uint8Array>();
  const assetSrc = new Map<string, string>(); // design path → path inside the hashed folder
  let excluded = 0, total = 0, hotspots = 0, notices = 0;
  const claims: string[] = [];
  let version = "";
  const screens = new Map<string, ScreenOut>();
  const BASE = "/demo/%A%/";

  const asset = (p: string) => {
    if (!assetSrc.has(p)) {
      if (!existsSync(join(design, p))) throw new Error(`the prototype shows ${p}, which is not in the design`);
      assetSrc.set(p, /\.(png|jpe?g)$/.test(p) ? p.replace(/\.(png|jpe?g)$/, ".webp") : p);
    }
    return BASE + assetSrc.get(p)!;
  };

  for (const spec of specs) {
    total += spec.states.length;
    if (isExcluded(publish.exclude, spec.id)) { excluded += spec.states.length; continue; }
    const html = read(join(design, "screens", spec.id, "screen.html"));
    const lucide = /unpkg\.com\/lucide@([\d.]+)\//.exec(html)?.[1];
    if (!lucide) throw new Error(`${spec.id}: no lucide version in screen.html`);
    version = lucide;
    const iconOf = iconsOf(lucide);
    const doc = runScreenScripts(html);
    const proto = doc.querySelector("#luca-proto")!.textContent!.replace(/<\//g, "<\\/");
    const style = [...doc.querySelectorAll("head style, body style")].map((s) => s.textContent).join("\n");
    const css = style.trim() ? (await transform(`[data-scr="${spec.id}"]{${style}}`, { loader: "css", minify: true, target: TARGET })).code.trim() : "";
    const out: ScreenOut = { id: spec.id, title: spec.title, css, icons: {}, states: {} };
    for (const st of spec.states) {
      if (isExcluded(publish.exclude, spec.id, st.id)) { excluded++; continue; }
      const src = doc.querySelector(`section.screen[data-state="${st.id}"]`);
      if (!src) throw new Error(`${spec.id}#${st.id} is in index.json but not in screen.html`);
      for (const d of publish.drop) if (d.screen === spec.id) for (const el of src.querySelectorAll(d.selector)) {
        if (new RegExp(d.text).test((el.textContent ?? "").replace(/\s+/g, " ").trim())) { el.remove(); dropped.add(d); }
      }
      const { sec, go, auto } = runKit(kitJs, spec.id, st.id, src.outerHTML, proto);
      const publishGo = (g: string) => {
        if (g === "back" || g.startsWith("toast:")) return g;
        const [sid, sst] = g.split("#") as [string, string];
        if (!known.get(sid)?.has(sst)) throw new Error(`${spec.id}#${st.id}: a hotspot leads to ${g}, which does not exist`);
        if (isExcluded(publish.exclude, sid, sst)) { notices++; return "toast:" + publish.notice; }
        return sid === spec.id ? "#" + sst : g;
      };
      for (const [el, g] of go) {
        // A check drawn inside a labelled row: the row is the control.
        const row = el.parentElement?.closest('[role="checkbox"], [role="radio"], [role="switch"]');
        const at = row && !go.has(row) ? row : el;
        at.setAttribute("data-go", publishGo(g)); hotspots++;
      }
      for (const el of sec.querySelectorAll(".proto-hot")) { el.classList.remove("proto-hot"); el.removeAttribute("title"); el.removeAttribute("data-proto-bound"); }
      // Keyboard and screen readers: a hotspot that isn't a control in the mockup becomes one (unless it holds another).
      for (const el of sec.querySelectorAll("[data-go]")) {
        if (NATIVE.test(el.tagName)) continue;
        if (el.querySelector(`${FOCUSABLE}, [data-go]`)) continue;
        if (!el.getAttribute("role") || el.getAttribute("role") === "listitem") el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
      }
      // Controls that lead nowhere in the prototype stay visible but out of the tab order.
      for (const el of sec.querySelectorAll("button:not([data-go]), [tabindex]:not([data-go])")) if (!el.closest("[data-go]")) { el.setAttribute("tabindex", "-1"); el.setAttribute("data-quieto", ""); }
      for (const i of sec.querySelectorAll("i[data-lucide]")) {
        const name = i.getAttribute("data-lucide")!;
        const node = iconOf(name);
        if (!node) throw new Error(`${spec.id}#${st.id}: lucide ${lucide} has no icon "${name}"`);
        out.icons[name] = node;
      }
      for (const img of sec.querySelectorAll("img")) img.setAttribute("src", asset(posix.normalize(posix.join("screens", spec.id, img.getAttribute("src")!))));
      const refs = new Set<string>();
      for (const el of sec.querySelectorAll("[aria-labelledby], [aria-describedby], [for]")) for (const a of ["aria-labelledby", "aria-describedby", "for"]) for (const r of (el.getAttribute(a) ?? "").split(/\s+/)) refs.add(r);
      for (const el of sec.querySelectorAll("[id]")) if (!refs.has(el.id)) el.removeAttribute("id");
      const cls = (sec.getAttribute("class") ?? "").replace(/\s+/g, " ").trim();
      for (const el of sec.querySelectorAll("[style]")) { el.setAttribute("data-s", el.getAttribute("style")!); el.removeAttribute("style"); }
      const shown = [sec.innerHTML.replace(/<[^>]+>/g, " "), ...[...sec.querySelectorAll("[aria-label], [alt], [src]")].flatMap((e) => ["aria-label", "alt", "src"].map((a) => e.getAttribute(a) ?? ""))].join(" ").replace(/\s+/g, " ");
      for (const n of never) { const m = n.exec(shown); if (m) claims.push(`${spec.id}#${st.id} shows "${shown.slice(Math.max(0, m.index - 30), m.index + 40).trim()}"`); }
      out.states[st.id] = {
        h: sec.innerHTML.replace(/\n\s*/g, "\n").trim(), c: cls, l: st.label,
        ...(cls.includes("mode-dark") ? { d: 1 as const } : {}),
        ...(auto ? { auto: { ms: auto.ms, go: publishGo(auto.go) } } : {}),
      };
    }
    screens.set(spec.id, out);
  }

  for (const d of publish.drop) if (!dropped.has(d)) throw new Error(`publicar.json drops "${d.text}" from ${d.screen}, which matches nothing any more`);
  // Claims the site may not make (design/docs/site/landing-page.md §8): leave the state out, or change the design first.
  if (claims.length) throw new Error(`the demo would show something publicar.json never allows:\n- ${claims.join("\n- ")}`);

  // Kit + themes for the phone's shadow root. `:root` is the host there; tokens are inherited from the page.
  const kitCss = read(join(design, "screens/_kit/kit.css")).replace(/:root\b/g, ":host")
    .replace(/url\("?\.\.\/\.\.\/([^")]+)"?\)/g, (_, p: string) => `url("${asset(p)}")`);
  const themes = read(join(design, "tokens/themes.css"));
  let css = (await transform([themes, kitCss, read(join(SITE, "web/demo/phone.css"))].join("\n"), { loader: "css", minify: true, target: TARGET })).code.trim();

  for (const [src, dst] of assetSrc) {
    const raw = readFileSync(join(design, src));
    assets.set(dst, dst === src ? raw : await sharp(raw).resize({ width: 132, height: 132, fit: "inside", withoutEnlargement: true }).webp({ quality: 90 }).toBuffer());
  }
  const folder = short([...assets].map(([k, v]) => k + short(v)).sort().join());
  const fix = (s: string) => s.replaceAll(BASE, `/demo/${folder}/`);
  css = fix(css);
  for (const s of screens.values()) for (const st of Object.values(s.states)) st.h = fix(st.h);
  const hashed = new Map([...assets].map(([k, v]) => [`demo/${folder}/${k}`, v] as const));
  const tour = loadTour();
  const [fs, fst] = tour.steps[0]!.at.split("#") as [string, string];
  const n = fragment(screens.get(fs)?.states[fst]?.h ?? "").querySelector(tour.steps[0]!.tap!);
  const words = [...(n?.querySelectorAll("p") ?? [])].map((p) => (p.textContent ?? "").replace(/\s+/g, " ").trim()).filter(Boolean);
  const aviso = { title: words.at(-2) ?? "", text: words.at(-1) ?? "" };
  return { design: designHash(design), aviso, lucide: version, screens, css, assets: hashed, excluded, total, hotspots, notices, tour };
}

/** Where a hotspot leads, with the screen spelled out. */
export const resolveGo = (screen: string, go: string) => (go.startsWith("#") ? screen + go : go);
const fragment = (html: string) => parseHTML(`<!doctype html><html><body><div class="screen">${html}</div></body></html>`).document.querySelector(".screen")!;

/** Every reason the tour can't run on this design: missing screens, states or hotspots, steps that don't connect. */
export function tourProblems(demo: Demo, tour: Tour = demo.tour): string[] {
  const out: string[] = [];
  const state = (ref: string, what: string) => {
    const [id, st] = ref.split("#") as [string, string];
    const s = demo.screens.get(id);
    if (!s) { out.push(`${what}: screen "${id}" does not exist (or is left out in publicar.json)`); return null; }
    if (!s.states[st]) { out.push(`${what}: "${id}" has no state "${st}"`); return null; }
    return fragment(s.states[st]!.h);
  };
  tour.steps.forEach((s, i) => {
    const w = `step ${i + 1} (${s.at})`;
    const el = state(s.at, w);
    if (s.chapter < 0 || s.chapter >= tour.chapters.length) out.push(`${w}: chapter ${s.chapter} does not exist`);
    if (!el) return;
    const need = (sel: string | undefined, name: string) => { if (sel && !el.querySelector(sel)) out.push(`${w}: ${name} "${sel}" matches nothing`); };
    need(s.mira, "mira"); need(s.entra, "entra"); need(s.foco, "foco"); need(s.escribe?.caja, "caja");
    for (const a of s.avisos ?? []) need(a, "aviso");
    if (s.cambia && !state(s.cambia, w)?.querySelector("[data-cifra=saldo]")) out.push(`${w}: ${s.cambia} has no balance`);
    const waits = (c: string) => s.voz.filter((x) => x.con === c).length;
    if (waits("aviso") !== (s.avisos?.length ?? 0) || waits("mira") !== Number(!!s.mira || !!s.escribe) || waits("entra") !== Number(!!s.entra) || waits("saldo") !== Number(!!s.cambia) || waits("toca") !== Number(!!s.tap && !s.escribe)) out.push(`${w}: the voice's "con" marks don't match what the step shows`);
    if (s.escribe) { state(s.escribe.enviar, w); state(s.escribe.pregunta, w)?.querySelector(".question .chip") ?? out.push(`${w}: ${s.escribe.pregunta} has no question`); }
    const next = tour.steps[i + 1];
    if ((s.to ?? undefined) !== next?.at) out.push(`${w}: leads to ${s.to}, the next step starts at ${next?.at}`);
    if (s.via && s.to) state(`${s.to.split("#")[0]}#${s.via}`, w);
    if (!s.tap) return;
    const hit = el.querySelector(s.foco ?? s.tap);
    if (!hit) { out.push(`${w}: hotspot "${s.tap}" matches nothing`); return; }
    // Typing sends from `enviar`, the state with text in the box; this step only shows the empty box.
    if (s.escribe) {
      const [id, st] = s.escribe.enviar.split("#") as [string, string];
      const send = fragment(demo.screens.get(id)?.states[st]?.h ?? "").querySelector('[aria-label="Enviar"]')?.getAttribute("data-go");
      if (!send || resolveGo(id, send).split("#")[0] !== s.to?.split("#")[0]) out.push(`${w}: Enviar in ${s.escribe.enviar} leads to ${send ?? "nothing"}`);
      return;
    }
    const go = hit.getAttribute("data-go");
    if (!go) { out.push(`${w}: "${s.tap}" is no longer a hotspot in the prototype`); return; }
    // The tour may pick another state of the same screen (its own figures), never another screen.
    const dest = resolveGo(s.at.split("#")[0]!, go);
    if (dest !== "back" && dest.split("#")[0] !== s.to?.split("#")[0]) out.push(`${w}: the prototype sends "${s.tap}" to ${dest}, the tour to ${s.to}`);
  });
  return out;
}

/** What the visitor reads and taps in each tour state: changes when the design changes under a written instruction. */
export function tourPrints(demo: Demo): Record<string, string> {
  return Object.fromEntries(demo.tour.steps.map((s) => {
    const [id, st] = s.at.split("#") as [string, string];
    const el = fragment(demo.screens.get(id)?.states[st]?.h ?? "");
    return [s.at, short((el.textContent ?? "").replace(/\s+/g, " ") + "|" + (s.tap ? el.querySelector(s.tap)?.getAttribute("data-go") : ""))];
  }));
}
