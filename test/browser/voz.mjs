/**
 * pnpm test:voz — the narrator follows the visitor, not the clock. Drives the built demo (dist/) in Chrome under the
 * site's own CSP. The recordings are replaced by a tone of a different length for each sentence, so the test knows
 * which one sounds and holds for any voice (also when the voice isn't in the repo).
 * Needs Chrome (CHROME=path to choose one).
 */
import assert from "node:assert/strict";
import { createReadStream, existsSync, readdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const DIST = join(dirname(fileURLToPath(import.meta.url)), "../../dist");
const manifest = JSON.parse(readFileSync(join(DIST, "demo", readdirSync(join(DIST, "demo")).find((f) => f.startsWith("manifiesto-"))), "utf8"));
const steps = manifest.tour.steps;
const HINT = 1600; // ms of quiet before the hint in the tests that wait for it

/* Every sentence: id → { step, kind, con, seconds }. Lengths are 0.40 s, 0.41 s… */
const say = {};
steps.forEach((s, i) => {
  const add = (k, kind, x) => { if (x) say[`${s.id}-${k}`] = { step: i + 1, kind, con: x.con, t: x.t, seconds: 0.4 + Object.keys(say).length / 100 }; };
  s.voz.forEach((x, n) => add(n + 1, "opening", x)); add("hecho", "reaction", s.hecho); add("ayuda", "hint", s.ayuda);
});
const wav = (seconds) => {
  const rate = 8000, n = Math.round(rate * seconds), b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin(i / 3)), 44 + i * 2);
  return b;
};
const served = structuredClone(manifest);
served.vozIA = true; served.voz = {};
for (const s of served.tour.steps) { served.voz[s.id] = {}; for (const x of [...s.voz, s.hecho, s.ayuda]) if (x) x.pausa = Math.min(x.pausa, 80); }
for (const [id, x] of Object.entries(say)) { const s = steps[x.step - 1].id; served.voz[s][id.slice(s.length + 1)] = `/demo/voz/${id}.mp3`; }

let audio = "ok"; // ok | fails | slow
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2", ".vtt": "text/vtt" };
const headers = Object.fromEntries(readFileSync(join(DIST, "_headers"), "utf8").split("\n\n")[0].split("\n").slice(1).filter(Boolean).map((l) => [l.slice(0, l.indexOf(":")).trim(), l.slice(l.indexOf(":") + 1).trim()]));
const server = createServer(async (q, r) => {
  const path = decodeURIComponent(new URL(q.url, "http://x").pathname), id = /^\/demo\/voz\/(.+)\.mp3$/.exec(path)?.[1];
  if (id) {
    if (audio === "fails") { r.writeHead(404, headers); r.end(); return; }
    if (audio === "slow") await new Promise((ok) => setTimeout(ok, 4500));
    r.writeHead(200, { ...headers, "content-type": "audio/mpeg", "cache-control": "no-store" }); r.end(wav(say[id].seconds)); return;
  }
  if (path.includes("/demo/manifiesto-")) { r.writeHead(200, { ...headers, "content-type": "application/json", "cache-control": "no-store" }); r.end(JSON.stringify(served)); return; }
  const file = join(DIST, path === "/" ? "index.html" : path);
  if (!file.startsWith(DIST) || !existsSync(file)) { r.writeHead(404, headers); r.end("{}"); return; }
  r.writeHead(200, { ...headers, "content-type": TYPES[extname(file)] ?? "application/octet-stream" }); createReadStream(file).pipe(r);
});
await new Promise((ok) => server.listen(0, ok));
const URL_ = `http://localhost:${server.address().port}/`;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"] });
const sleep = (t) => new Promise((ok) => setTimeout(ok, t));

/** Runs in the page: logs each sentence as it starts, ends or is cut, with what was on screen at that moment. */
function watch(ids, tours, blocked) {
  const L = (window.LOG = []), live = new Map(), S = AudioBufferSourceNode.prototype, start = S.start, stop = S.stop;
  const look = () => {
    const d = document.querySelector("dialog.escena[open]"); if (!d) return { step: 0 };
    const r = d.querySelector(".tele-pantalla").shadowRoot, n = Number(d.querySelector(".avance").getAttribute("aria-valuenow")), t = tours[n - 1], scr = r.querySelector(".capa:last-of-type .screen");
    const seen = (e) => { if (!e) return false; const q = e.getBoundingClientRect(), v = getComputedStyle(e); return q.width > 0 && v.visibility !== "hidden" && v.display !== "none"; };
    const cue = r.querySelector(".senal:not(.mira)"), q = cue.getBoundingClientRect(), hit = !cue.hidden && r.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2);
    return { step: n, screens: [...r.querySelectorAll(".capa")].map((c) => c.dataset.scr), free: d.querySelector(".parte").textContent === "Explorar libremente", cue: !cue.hidden, tappable: !!(hit && t?.tap && hit.closest(t.tap)), outline: !r.querySelector(".mira").hidden, notices: (t?.avisos ?? []).filter((a) => seen(scr.querySelector(a))).length, row: t?.entra ? seen(scr.querySelector(t.entra)) : null, balance: r.querySelector(".capa:last-of-type [data-cifra=saldo]")?.textContent, saying: d.querySelector(".locucion .ya")?.textContent };
  };
  window.LOOK = look;
  S.start = function (...a) {
    const id = ids[Math.round((this.buffer.duration - 0.4) * 100)], over = [...live.values()];
    const e = { what: "start", id, t: performance.now(), over, at: look() }; L.push(e); live.set(this, id);
    setTimeout(() => { e.soon = look(); }, 140);
    this.addEventListener("ended", () => { if (live.delete(this)) L.push({ what: "end", id, t: performance.now() }); });
    return start.apply(this, a);
  };
  S.stop = function (...a) { const id = live.get(this); if (id) { live.delete(this); L.push({ what: "cut", id, t: performance.now() }); } return stop.apply(this, a); };
  addEventListener("click", (e) => { if (e.isTrusted) L.push({ what: "tap", t: performance.now(), step: look().step }); }, true);
  if (blocked) { Object.defineProperty(AudioContext.prototype, "state", { get: () => "suspended" }); AudioContext.prototype.resume = () => new Promise(() => {}); }
}

const problems = [];
class Visit {
  static async open({ voice = true, blocked = false, from = null, hint = 60_000 } = {}) {
    served.tour.espera = hint;
    const v = new Visit(); v.p = await browser.newPage(); await v.p.setViewport({ width: 390, height: 844 });
    v.p.on("pageerror", (e) => problems.push("page error: " + e.message));
    await v.p.evaluateOnNewDocument(watch, Object.keys(say), steps, blocked);
    await v.p.goto(URL_, { waitUntil: "load" });
    await v.p.evaluate((n) => (n === null ? document.querySelector("[data-abre=inicio]") : document.querySelectorAll("[data-seek]")[n]).click(), from);
    await v.p.waitForSelector("dialog[open] [data-act=con-voz]"); await sleep(450);
    assert.deepEqual(await v.log(), [], "nothing sounds before the choice");
    await v.act(voice ? "con-voz" : "sin-voz"); return v;
  }
  log() { return this.p.evaluate(() => LOG.filter((e) => e.what !== "tap")); }
  all() { return this.p.evaluate(() => LOG); }
  look() { return this.p.evaluate(() => LOOK()); }
  text(sel) { return this.p.$eval(sel, (e) => (e.hidden ? "" : e.textContent.trim())); }
  act(a) { return this.p.evaluate((a) => document.querySelector(`dialog [data-act="${a}"]`).click(), a); }
  async until(f, what, ms = 30000) { const end = Date.now() + ms; for (;;) { const x = await f(); if (x) return x; if (Date.now() > end) throw new Error("waited for " + what + " at " + JSON.stringify(await this.look())); await sleep(25); } }
  heard(id, what = "start") { return this.until(async () => (await this.log()).some((e) => e.id === id && e.what === what), `${id} ${what}`); }
  at(n) { return this.until(async () => { const l = await this.look(); return l.step === n && l.screens.length === 1; }, "step " + n); }
  /** A real tap on the step's control. `early`: as soon as it can be tapped, without waiting for its cue. */
  async tap(n, early = false) {
    const s = steps[n - 1];
    if (s.escribe) { await this.p.evaluate(() => { const t = document.querySelector(".tele-pantalla").shadowRoot.querySelector("textarea"); t.focus(); }); await this.p.keyboard.type(this.phrase ?? s.escribe.ejemplo); await this.p.keyboard.press("Enter"); return; }
    if (!early) await this.until(async () => (await this.look()).tappable, "the cue of step " + n);
    const q = await this.until(() => this.p.evaluate((sel) => { const r = document.querySelector(".tele-pantalla").shadowRoot, e = r.querySelector(".capa:last-of-type").querySelector(sel); if (!e || getComputedStyle(e).visibility === "hidden" || e.getAnimations().some((a) => a.playState === "running")) return null; e.scrollIntoView({ block: "center" }); const mid = () => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, was = mid(); return new Promise((ok) => setTimeout(() => { const now = mid(); ok(Math.hypot(now[0] - was[0], now[1] - was[1]) < 1 ? now : null); }, 50)); }, s.foco ?? s.tap), "control of step " + n);
    await this.p.mouse.click(...q);
  }
  /** What must hold in every visit, whatever he does. */
  async check(name) {
    await sleep(200);
    const log = await this.all(), starts = log.filter((e) => e.what === "start");
    for (const e of starts) {
      const x = say[e.id], where = `${name}: "${x.t}"`;
      assert.deepEqual(e.over, [], `${where} over another voice`);
      assert.equal(e.at.free, false, `${where} while exploring`);
      if (x.kind === "opening") { assert.equal(e.at.step, x.step, `${where} at another step`); assert.deepEqual(e.at.screens, [steps[x.step - 1].at.split("#")[0]], `${where} on another screen`); }
      if (x.kind === "hint") assert.equal(e.at.step, x.step, `${where} at another step`);
      if (x.kind === "reaction") assert.ok(log.some((t) => t.what === "tap" && t.step === x.step && t.t <= e.t) || steps[x.step - 1].escribe, `${where} before he did it`);
      if (x.con === "toca") assert.ok(e.at.cue && e.at.tappable, `${where} but it can't be tapped yet`);
    }
    await this.p.close(); return starts.map((e) => e.id);
  }
}
const ids = (n, kinds) => Object.entries(say).filter(([, x]) => x.step === n && kinds.includes(x.kind)).map(([id]) => id);
const ONLY = process.argv[2]; // part of a name, to run one
const test = async (name, f) => { if (ONLY && !name.includes(ONLY)) return; const t = Date.now(); try { await f(name); console.log(`✓ ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { problems.push(`${name}: ${e.message}`); console.log(`✗ ${name}\n  ${e.message}`); } };

await test("slow run: every line whole, in order, each event with its sentence", async (name) => {
  const v = await Visit.open(), expected = [];
  for (let n = 1; n <= steps.length; n++) {
    const last = ids(n, ["opening"]).at(-1);
    if (n > 1 && steps[n - 2].hecho) expected.push(`${steps[n - 2].id}-hecho`);
    expected.push(...ids(n, ["opening"]));
    await v.heard(last, "end"); assert.equal((await v.look()).step, n, "it moved on by itself");
    if (n < steps.length) await v.tap(n);
  }
  const log = await v.log(), cons = log.filter((e) => e.what === "start" && say[e.id].con);
  let drops = 0;
  for (const e of cons) {
    const c = say[e.id].con, where = `"${say[e.id].t}"`;
    if (c === "aviso") { drops = cons.filter((x) => x.t < e.t && say[x.id].step === say[e.id].step && say[x.id].con === c).length; assert.equal(e.soon.notices, drops + 1, `${where}: its notification`); }
    if (c === "entra") assert.equal(e.soon.row, true, `${where}: its row`);
    if (c === "mira") assert.equal(e.soon.outline, true, `${where}: its outline`);
    if (c === "saldo") { const before = log.filter((x) => x.what === "start" && x.t < e.t).at(-1).at.balance; assert.notEqual(e.soon.balance, before, `${where}: the balance`); }
    if (c !== "toca") { const prev = log.filter((x) => x.what === "start" && x.t < e.t && say[x.id].step === say[e.id].step).at(-1); if (prev && c === "aviso") assert.equal(prev.at.notices ?? 0, drops, `${where}: shown before it was said`); }
  }
  assert.equal(log.filter((e) => e.what === "cut").length, 0, "nothing is cut when he listens");
  assert.deepEqual(await v.check(name), expected);
});
await test("fast run: tapping before each line ends", async (name) => {
  const v = await Visit.open();
  for (let n = 1; n < steps.length; n++) { await v.at(n); await v.tap(n, true); }
  await v.at(steps.length); await v.heard(ids(steps.length, ["opening"]).at(-1), "end");
  const cut = (await v.log()).filter((e) => e.what === "cut").length; assert.ok(cut >= 5, `only ${cut} lines were cut`);
  await v.check(name);
});
await test("back, Seguir, repeat and restart", async (name) => {
  const v = await Visit.open(); await v.tap(1); await v.heard("guardado-1");
  await v.act("atras"); await v.at(1); await v.heard("aviso-2", "end");
  await v.act("sigue"); await v.at(2); await v.heard("guardado-2");
  let log = await v.log(); assert.equal(log.filter((e) => e.id === "aviso-hecho" && e.what === "start").length, 1, "no reaction to a skipped step");
  await v.act("oir"); await v.until(async () => (await v.log()).filter((e) => e.id === "guardado-1" && e.what === "start").length === 3, "the repeat");
  for (const n of [3, 4, 5]) { await v.act("sigue"); await v.at(n); }
  await v.act("reiniciar"); await v.at(1); await v.until(async () => (await v.log()).filter((e) => e.id === "aviso-1" && e.what === "start").length === 3, "the restart");
  await v.check(name);
});
await test("exploring in the middle of a line silences it for good", async (name) => {
  const v = await Visit.open({ hint: HINT }); await v.heard("aviso-2"); await v.act("explorar"); await v.until(async () => (await v.look()).free, "exploring");
  const n = (await v.log()).filter((e) => e.what === "start").length; await sleep(HINT + 1200);
  const log = await v.log(); assert.equal(log.at(-1).what, "cut"); assert.equal(log.filter((e) => e.what === "start").length, n); assert.equal(await v.text(".locucion"), "");
  await v.act("volver"); await v.at(1); await v.until(async () => (await v.log()).filter((e) => e.id === "aviso-1" && e.what === "start").length === 2, "the tour again");
  await v.check(name);
});
await test("muted: same tour with its text; sound that returns doesn't repeat finished lines", async (name) => {
  const v = await Visit.open(); await v.heard("aviso-1", "end"); await v.heard("aviso-2"); await v.act("voz");
  const n = (await v.log()).filter((e) => e.what === "start").length;
  await v.until(async () => (await v.look()).tappable, "the cue without voice"); assert.match(await v.text(".locucion"), /¡Hola! Soy Luca/);
  await v.act("voz"); await v.heard("aviso-4", "end");
  assert.equal((await v.log()).filter((e) => e.id === "aviso-1" && e.what === "start").length, 1, "the finished line isn't said again");
  await v.act("voz"); const m = (await v.log()).filter((e) => e.what === "start").length; assert.ok(m > n);
  for (let k = 1; k < steps.length; k++) { await v.at(k); await v.tap(k); } await v.at(steps.length);
  assert.equal((await v.log()).filter((e) => e.what === "start").length, m); assert.match(await v.text(".locucion"), /Déjame tu correo/); await v.check(name);
});
for (const [how, opts] of [["blocked by the browser", { blocked: true }], ["failing to load", {}], ["too slow", {}], ["not chosen", { voice: false }]]) await test(`audio ${how}: the tour is the same`, async (name) => {
  audio = how === "failing to load" ? "fails" : how === "too slow" ? "slow" : "ok";
  const v = await Visit.open(opts); for (let k = 1; k < steps.length; k++) { await v.at(k); await v.tap(k); } await v.at(steps.length);
  if (how !== "not chosen") assert.match(await v.text(".locucion"), /Déjame tu correo/); audio = "ok";
  if (how !== "too slow") assert.deepEqual(await v.check(name), []); else await v.check(name);
});
await test("hidden tab: stops, goes on where it was, repeats nothing", async (name) => {
  const v = await Visit.open({ hint: HINT }); await v.heard("aviso-2"); const hide = (h) => v.p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); document.dispatchEvent(new Event("visibilitychange")); }, h);
  await hide(true); await sleep(HINT + 1500); const n = (await v.log()).filter((e) => e.what === "start").length; assert.ok(n <= 3, "it went on talking");
  await hide(false); await v.heard("aviso-4", "end");
  assert.deepEqual((await v.log()).filter((e) => e.what === "start").map((e) => e.id), ids(1, ["opening"])); await v.check(name);
});
await test("one hint, after a while, once", async (name) => {
  const v = await Visit.open({ hint: HINT }); await v.heard("aviso-4", "end"); await v.heard("aviso-ayuda", "end"); assert.equal((await v.look()).step, 1);
  const log = await v.log(), t = (id, w) => log.find((e) => e.id === id && e.what === w).t; assert.ok(t("aviso-ayuda", "start") - t("aviso-4", "end") >= HINT - 50, "too soon");
  assert.match(await v.text(".nota"), /aviso que está resaltado/); await sleep(HINT * 2 + 500); assert.equal((await v.log()).filter((e) => e.id === "aviso-ayuda" && e.what === "start").length, 1); await v.check(name);
});
await test("another expense, answered with a question: what he hears stays true", async (name) => {
  const v = await Visit.open({ from: 2 }); v.phrase = "35 mil en almuerzo"; await v.at(4); await v.tap(4, true); await v.at(5); await v.tap(5);
  for (let i = 0; i < 4 && (await v.look()).step === 5; i++) { await sleep(700); assert.equal((await v.log()).some((e) => e.id === "escribir-hecho" && e.what === "start") && (await v.look()).step === 5, false, "it reacted before he finished"); await v.p.evaluate(() => { const c = [...document.querySelector(".tele-pantalla").shadowRoot.querySelectorAll("[data-op]")]; (c.find((x) => /Gasto|Nequi/.test(x.textContent)) ?? c[0])?.click(); }); await sleep(500); }
  await v.at(6); await v.heard("revisar-1"); const said = (await v.log()).filter((e) => e.what === "start").map((e) => say[e.id].t).join(" "); assert.ok(!/taxi|doce mil/i.test(said)); await v.check(name);
});
await browser.close(); server.close();
if (problems.length) { console.error("\n" + problems.join("\n")); process.exit(1); }
