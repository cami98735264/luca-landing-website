/**
 * The interactive demo of the hero (design/docs/site/landing-page.md §1): opens the phone on a stage over the page and
 * runs the guided tour of web/demo/recorrido.json on the generated prototype. Loaded on the first tap; until then the
 * page carries none of it. Keeps nothing: closing it forgets everything.
 */
import { apply, cop, pesos, type Facts } from "./figures";
import type { Reading } from "./lector";
import { ease, ms, play, reduced, rowOpens, wait } from "./motion";
import { Phone, split, type Files, type Tap } from "./phone";
import * as snd from "./sound";

type Step = {
  id: string; voz: string;
  chapter: number; at: string; tap: string | null; to: string | null; say: string; hint?: string; reloj: string; avisos?: string[]; mira?: string; foco?: string; entra?: string;
  via?: string; guarda?: boolean; categoria?: boolean; escribe?: { caja: string; ejemplo: string; boton: string; enviar: string; pregunta: string; efectivo: number };
};
type Manifest = { css: string; phoneCss: string; lector: string; screens: Files; voz: Record<string, string>; icons: Record<string, string>; tour: { ahora: string; explorar: string; chapters: string[]; steps: Step[] } };
type Lector = typeof import("./lector");

const ic = (m: Manifest, n: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${m.icons[n]}</svg>`;

class Stage {
  private dlg = document.createElement("dialog");
  private phone!: Phone;
  private cue = document.createElement("div");
  private look = document.createElement("div");
  private i = 0;
  private turn = 0;
  private free = false;
  private stack: string[] = [];
  private facts: Facts = { gasto: null, envio: null };
  private base = 0;
  private envio = 0;
  private lector: Promise<Lector> | null = null;
  private ask: Extract<Reading, { ask: unknown }> | null = null;
  private busy = false;
  private target: HTMLElement | null = null;
  private origin: HTMLElement | null = null;
  private $ = <T extends Element = HTMLElement>(s: string) => this.dlg.querySelector<T>(s)!;

  constructor(private m: Manifest) {}
  private get hasVoice() { return Object.keys(this.m.voz).length > 0; }
  /** The visitor asked to be told the story: its text stays on screen, also muted. */
  private told = false;

  async build(): Promise<void> {
    const m = this.m, b = (cls: string, act: string, icon: string, label: string) => `<button type="button" class="${cls}" data-act="${act}" aria-label="${label}">${ic(m, icon)}</button>`;
    this.dlg.className = "escena";
    this.dlg.setAttribute("aria-labelledby", "escena-titulo");
    this.dlg.innerHTML = `<div class="escena-caja">
  <div class="escena-barra"><h2 id="escena-titulo" class="sr-only">Demo interactiva de Luca</h2>
    <div class="avance" role="progressbar" aria-label="Avance del recorrido" aria-valuemin="1" aria-valuemax="${m.tour.steps.length}">${m.tour.chapters.map(() => "<i><b></b></i>").join("")}</div>
    <div class="escena-botones">${this.hasVoice ? `<button type="button" class="esc-btn son" data-act="voz" aria-pressed="false" aria-label="Voz">${ic(m, "speech")}<span aria-hidden="true">Voz</span></button>` : ""}<button type="button" class="esc-btn son" data-act="sonido" aria-pressed="false" aria-label="Sonido">${ic(m, "volume-x")}${ic(m, "volume-2")}<span aria-hidden="true">Sonido</span></button>${b("esc-btn", "reiniciar", "rotate-ccw", "Empezar de nuevo")}${b("esc-btn", "cerrar", "x", "Cerrar la demo")}</div></div>
  <div class="tele"><div class="tele-pantalla"></div></div>
  <div class="guia"><p class="parte"></p><div class="dice" aria-live="polite" aria-atomic="true"><p class="di"></p><p class="nota"></p></div><div class="locucion" hidden><button type="button" class="guia-btn" data-act="oir">Oír otra vez</button><p></p></div><div class="guia-btns"></div></div>
</div>`;
    document.body.append(this.dlg);
    this.cue.className = "senal"; this.look.className = "senal mira";
    for (const e of [this.cue, this.look]) { e.setAttribute("aria-hidden", "true"); e.hidden = true; }
    await new Promise<void>((ok, no) => {
      const link = document.createElement("link");
      link.rel = "stylesheet"; link.href = m.css; link.onload = () => ok(); link.onerror = () => no(new Error("css"));
      document.head.append(link);
    });
    await new Promise<void>((ok, no) => { this.phone = new Phone(this.$(".tele-pantalla"), m.screens, m.phoneCss, (good) => (good ? ok() : no(new Error("phone css")))); });
    this.phone.body.append(this.look, this.cue);
    this.phone.onFit = () => this.place();
    this.phone.prepare = (ref, scr) => this.prepare(ref, scr);
    this.phone.onTap = (t) => void this.tap(t);
    this.dlg.addEventListener("click", (e) => { const a = (e.target as Element).closest<HTMLElement>("[data-act]")?.dataset.act; if (a) void this.act(a); });
    this.dlg.addEventListener("cancel", (e) => { e.preventDefault(); if (!(this.free && this.phone.dismiss())) this.close(); });
    document.addEventListener("visibilitychange", () => (document.hidden ? snd.pause() : this.dlg.open && snd.resume()));
    addEventListener("resize", () => this.place());
    this.phone.body.addEventListener("scroll", () => this.place(), { capture: true, passive: true });
  }

  /** The opening: the hero's phone grows into the stage, then the story starts. */
  async open(origin: HTMLElement | null, at: number, tapped: boolean): Promise<void> {
    this.origin = origin;
    this.reset();
    await this.phone.load(split(this.m.tour.steps[at]!.at)[0]);
    this.dlg.showModal();
    document.documentElement.classList.add("con-escena");
    this.phone.fit();
    const tele = this.$(".tele"), hero = document.querySelector("[data-demo] .demo-frame")?.getBoundingClientRect(), r = tele.getBoundingClientRect();
    const grow = !reduced() && hero && hero.bottom > 0 && hero.top < innerHeight;
    this.dlg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms(grow ? "base" : "fast"), easing: ease("enter") });
    const settled = grow
      ? tele.animate([{ transformOrigin: "0 0", transform: `translate(${hero.left - r.left}px, ${hero.top - r.top}px) scale(${hero.width / r.width}, ${hero.height / r.height})` }, { transformOrigin: "0 0", transform: "none" }], { duration: ms("slow"), easing: ease("standard") }).finished
      : Promise.resolve();
    this.$(".dice").tabIndex = -1;
    this.$(".dice").focus({ preventScroll: true });
    void settled.then(() => { if (!reduced()) void play(this.$(".guia"), "alertEnter"); });
    // Tapped on the notification itself: it already was the first step.
    this.begin = async () => { await this.step(at, false, tapped); if (tapped) { await settled; await this.next(); } };
    if (!this.hasVoice) { await this.begin(); return; }
    await this.first(at);
  }
  private begin: () => Promise<void> = async () => {};
  /** How to follow the tour. Nothing sounds, and no recording is asked for, until the visitor says so. */
  private async first(at: number) {
    const s = this.m.tour.steps[at]!;
    this.phone.clock = s.reloj;
    await this.phone.show(s.at);
    for (const q of s.avisos ?? []) this.phone.scr.querySelector<HTMLElement>(q)!.style.visibility = "hidden";
    this.phone.scr.inert = true;
    this.progress(at);
    this.caption("");
    this.coach("¿Te lo cuento con voz?", "El texto siempre está a la vista. Puedes cambiarlo cuando quieras.", this.btn("con-voz", "Empezar con voz", "btn btn-onbrand") + this.btn("sin-voz", "Sin voz", "btn btn-linea"));
  }
  private caption(text: string) { const l = this.$(".locucion"); l.hidden = !text; l.querySelector("p")!.textContent = text; }
  private sounds() {
    this.$("[data-act=sonido]").setAttribute("aria-pressed", String(snd.on));
    if (this.hasVoice) this.$("[data-act=voz]").setAttribute("aria-pressed", String(snd.voice.on));
  }

  close(toForm = false): void {
    snd.voice.stop();
    snd.pause();
    this.turn++;
    const end = () => {
      this.dlg.close();
      document.documentElement.classList.remove("con-escena");
      if (!toForm) { this.origin?.focus({ preventScroll: true }); return; }
      const f = document.querySelector<HTMLElement>("#avisame-final");
      f?.scrollIntoView({ block: "center", behavior: reduced() ? "auto" : "smooth" });
      f?.querySelector<HTMLInputElement>("input[type=email]")?.focus({ preventScroll: true });
    };
    this.dlg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms("fast"), easing: ease("exit"), fill: "forwards" }).finished.then((a) => { end(); a.cancel(); }, end);
  }

  private reset() { snd.voice.stop(); this.free = false; this.stack = []; this.facts = { gasto: null, envio: null }; this.ask = null; this.busy = false; this.phone.body.classList.remove("pistas"); }

  private async act(a: string) {
    const st = this.m.tour.steps[this.i]!;
    if (a === "cerrar") this.close();
    else if (a === "aviso") this.close(true);
    else if (a === "sonido") { snd.setEffects(!snd.on); this.sounds(); snd.sound("guardado"); }
    else if (a === "con-voz" || a === "sin-voz") { this.told = a === "con-voz"; snd.voice.set(this.told); snd.setEffects(this.told); this.sounds(); this.$(".dice").focus({ preventScroll: true }); await this.begin(); }
    else if (a === "voz") {
      snd.voice.set(!snd.voice.on); this.sounds();
      if (snd.voice.on && !this.told) this.told = true;
      if (!this.free && !this.dlg.querySelector("[data-act=con-voz]")) this.speak();
    }
    else if (a === "oir") { if (!snd.voice.on) { snd.voice.set(true); this.sounds(); } this.speak(); }
    else if (a === "reiniciar" || a === "volver") { this.reset(); await this.step(0, true); }
    else if (a === "atras") { if (this.i > 0) { const i = this.i - 1; this.forget(i); await this.step(i, true); } }
    else if (a === "sigue") { if (st.escribe) { await this.example(); await this.send(); } else await this.next(); }
    else if (a === "ejemplo") await this.example();
    else if (a === "explorar") await this.explore();
    else if (a === "pistas") { const on = this.phone.body.classList.toggle("pistas"); this.$("[data-act=pistas]").setAttribute("aria-pressed", String(on)); }
  }
  /** Going back undoes what the visitor had said after that point. */
  private forget(i: number) {
    const s = this.m.tour.steps;
    if (i <= s.findIndex((x) => x.escribe)) this.facts.gasto = null;
    if (i <= s.findIndex((x) => x.categoria)) this.facts.envio = null;
    this.ask = null;
  }

  /* ---------- The tour ---------- */
  private coach(say: string, hint = "", btns = "", part = "") {
    this.$(".parte").textContent = part;
    this.$(".di").textContent = say;
    this.$(".nota").textContent = hint;
    this.$(".guia-btns").innerHTML = btns;
  }
  /** The step's line: its text on screen and, if the voice is on, its recording. */
  private speak() {
    const s = this.m.tour.steps[this.i]!;
    this.caption(this.told ? s.voz : "");
    this.$(".nota").textContent = this.told ? "" : (s.hint ?? "");
    void snd.voice.say(this.m.voz[s.id]);
  }
  private btn(act: string, label: string, cls = "guia-btn") { return `<button type="button" class="${cls}" data-act="${act}">${label}</button>`; }

  private async step(i: number, back = false, still = false): Promise<void> {
    const steps = this.m.tour.steps, s = steps[i]!, turn = ++this.turn;
    this.i = i; this.busy = true;
    this.off();
    const inside = this.dlg.open && !!this.phone.root.activeElement;
    this.phone.clock = s.reloj;
    try {
      const say = await this.words(s.say);
      if (!(await this.phone.show(s.at, back)) || turn !== this.turn) return;
      this.progress(i);
      const last = !s.to;
      this.coach(say, s.hint, last
        ? this.btn("aviso", "Avísame cuando salga", "btn btn-onbrand") + this.btn("reiniciar", "Empezar de nuevo") + this.btn("explorar", "Explorar libremente")
        : (s.escribe ? this.btn("ejemplo", s.escribe.boton, "btn btn-onbrand") : "") + (i ? this.btn("atras", "Atrás") : "") + this.btn("sigue", "Saltar paso") + this.btn("explorar", "Explorar libremente"),
        `${s.chapter + 1} de ${this.m.tour.chapters.length}: ${this.m.tour.chapters[s.chapter]}`);
      if (last) snd.sound("final");
      this.speak();
      const after = steps[i + 1];
      if (snd.voice.on && after) snd.voice.load(this.m.voz[after.id]!).catch(() => {});
    } catch { this.lost(() => this.step(i, back)); return; }
    this.busy = false;
    for (const n of [1, 2]) { const id = steps[i + n]?.at; if (id) this.phone.load(split(id)[0]).catch(() => {}); }
    if (steps[i + 1]?.escribe) this.reader().catch(() => {});
    const scr = this.phone.scr;
    // In the tour only the control of the step is in the tab order.
    for (const e of scr.querySelectorAll<HTMLElement>("[data-go]")) if (!s.tap || !e.matches(s.tap)) e.tabIndex = -1;
    if (still) return;
    if (s.avisos) await this.notifications(s.avisos.map((q) => scr.querySelector<HTMLElement>(q)!), back);
    if (s.entra) { const row = scr.querySelector<HTMLElement>(s.entra)!; snd.sound("guardado"); void rowOpens(row); }
    if (s.escribe) this.writer(s);
    if (turn !== this.turn) return;
    if (s.mira) { await this.point(this.look, scr.querySelector<HTMLElement>(s.mira)!); if (s.tap) { await wait(ms("skeleton")); if (turn !== this.turn) return; this.look.hidden = true; } }
    if (s.tap && !s.escribe) await this.aim(scr.querySelector<HTMLElement>(s.foco ?? s.tap)!, inside);
  }

  /** {saldo} and {saldoAntes} come from the design's states with the visitor's own expense applied. */
  private async words(t: string): Promise<string> {
    if (!t.includes("{")) return t;
    const of = async (ref: string) => (await this.phone.draw(ref)).querySelector("[data-cifra=saldo]")!.textContent!;
    return t.replace("{saldoAntes}", await of("02-inicio#recorrido-por-revisar")).replace("{saldo}", await of("02-inicio#recorrido-al-dia"));
  }

  private async next(): Promise<void> {
    const s = this.m.tour.steps[this.i]!;
    if (!s.to || this.busy) return;
    if (s.categoria && !this.facts.envio) this.pick(this.phone.scr.querySelector<HTMLElement>(s.foco!)!);
    if (s.guarda) snd.sound("guardado");
    if (s.via) {
      const turn = ++this.turn;
      this.busy = true; this.off();
      try { if (!(await this.phone.show(`${split(s.to)[0]}#${s.via}`)) || turn !== this.turn) return; } catch { this.busy = false; this.lost(() => this.next()); return; }
      await wait(ms("skeleton"));
      if (turn !== this.turn) return;
    }
    await this.step(this.i + 1);
  }
  private pick(chip: HTMLElement) {
    this.envio = Math.abs(pesos(this.phone.scr.querySelector(".draft .t-amount-md")!.textContent!));
    this.facts.envio = { name: chip.textContent!.trim(), icon: chip.querySelector("svg")!.outerHTML };
  }

  private async tap({ el, go }: Tap): Promise<void> {
    if (this.free) return this.roam(go);
    if (el === this.phone.scr || this.busy) return; // a state that advances by itself: the tour sets the pace
    const s = this.m.tour.steps[this.i]!;
    if (this.ask) { const op = el.closest<HTMLElement>("[data-op]")?.dataset.op; if (op !== undefined) { this.reply(op); return; } this.nudge(); return; }
    if (s.escribe && el.closest(".sendbtn")) { await this.send(); return; }
    const hit = s.tap && !s.escribe ? el.closest<HTMLElement>(s.tap) : null;
    if (!hit) { if (!s.escribe) this.nudge(); return; }
    if (s.categoria) this.pick(hit);
    await this.next();
  }

  /** A tap somewhere else: the ring beats again and the hint says what to do. Never a shake, never a "wrong". */
  private nudge(text = this.m.tour.steps[this.i]!.to ? "Toca lo que está resaltado, o explora libremente." : "") {
    this.phone.settle();
    this.$(".nota").textContent = text;
    if (!reduced()) void play(this.$(".nota"), "alertEnter");
    if (this.target) void this.point(this.cue, this.target);
  }

  private async notifications(list: HTMLElement[], quiet: boolean) {
    if (quiet) return;
    list.forEach((n) => (n.style.visibility = "hidden"));
    for (const n of list) { await wait(ms("slow")); n.style.visibility = ""; snd.sound("aviso"); await play(n, "alertaBaja"); }
  }

  private progress(i: number) {
    const steps = this.m.tour.steps, bar = this.$(".avance"), ch = steps[i]!.chapter;
    bar.setAttribute("aria-valuenow", String(i + 1));
    bar.setAttribute("aria-valuetext", `Paso ${i + 1} de ${steps.length}`);
    this.dlg.querySelectorAll<HTMLElement>(".avance b").forEach((b, c) => {
      const mine = steps.map((s, n) => (s.chapter === c ? n : -1)).filter((n) => n >= 0);
      b.style.transform = `scaleX(${c < ch ? 1 : c > ch ? 0 : mine.filter((n) => n <= i).length / mine.length})`;
    });
  }

  /* ---------- Touch cue ---------- */
  private off() { snd.voice.stop(); this.cue.hidden = this.look.hidden = true; this.target = null; }
  private async aim(el: HTMLElement, focus = false) {
    this.target = el;
    await this.point(this.cue, el);
    if (focus && this.target === el) el.focus({ preventScroll: true });
  }
  private async point(ring: HTMLElement, el: HTMLElement) {
    const turn = this.turn;
    await this.phone.reveal(el);
    if (turn !== this.turn || !el.isConnected) return;
    this.around.set(ring, el);
    ring.hidden = false;
    this.place();
    void play(ring, "fadeIn");
    ring.classList.remove("late"); void ring.offsetWidth; ring.classList.add("late");
  }
  private around = new Map<HTMLElement, HTMLElement>();
  private place() {
    const o = this.phone.body.getBoundingClientRect(), k = this.phone.scale;
    for (const [ring, el] of this.around) {
      if (ring.hidden || !el.isConnected) continue;
      const r = el.getBoundingClientRect(), g = 4;
      Object.assign(ring.style, { left: `${(r.left - o.left) / k - g}px`, top: `${(r.top - o.top) / k - g}px`, width: `${r.width / k + 2 * g}px`, height: `${r.height / k + 2 * g}px` });
      const br = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12;
      ring.style.borderRadius = `${Math.min(br, r.height / k) + g}px`;
    }
  }

  /* ---------- Typing: the real reader ---------- */
  private reader(): Promise<Lector> { return (this.lector ??= (import(this.m.lector) as Promise<Lector>).catch((e) => { this.lector = null; throw e; })); }
  private get now() { return new Date(this.m.tour.ahora); }

  private writer(s: Step) {
    const box = this.phone.scr.querySelector<HTMLElement>(s.escribe!.caja)!, ph = box.querySelector<HTMLElement>(".grow")!, send = box.querySelector<HTMLElement>(".sendbtn")!;
    const ta = document.createElement("textarea");
    ta.className = "grow escribe"; ta.rows = 1; ta.maxLength = 200; ta.placeholder = ph.textContent ?? ""; ta.setAttribute("aria-label", "Cuéntale a Luca");
    ta.autocomplete = "off"; ta.spellcheck = false; ta.enterKeyHint = "send";
    ph.replaceWith(ta);
    send.setAttribute("data-toca", ""); send.removeAttribute("tabindex"); send.setAttribute("aria-label", "Enviar");
    void this.phone.draw(s.escribe!.enviar).then((d) => { const svg = d.querySelector('[aria-label="Enviar"] svg'); if (svg) send.replaceChildren(svg); });
    const grow = () => { ta.style.height = "auto"; ta.style.height = `${ta.scrollHeight}px`; if (ta.value && this.target !== send) void this.aim(send); this.place(); };
    ta.addEventListener("input", () => { grow(); snd.sound("tecla"); });
    ta.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); void this.send(); } });
    if (matchMedia("(pointer: fine)").matches) ta.focus({ preventScroll: true });
    if (this.facts.gasto) { ta.value = this.facts.gasto.phrase; grow(); }
    void this.point(this.look, box);
  }
  private field() { return this.phone.scr.querySelector<HTMLTextAreaElement>("textarea.escribe"); }

  private async example() {
    const ta = this.field(), text = this.m.tour.steps[this.i]!.escribe?.ejemplo;
    if (!ta || !text) return;
    const turn = this.turn;
    ta.value = "";
    if (reduced()) ta.value = text;
    else for (const c of text) { ta.value += c; if (c !== " ") snd.sound("tecla"); await wait(ms("instant") / 3); if (turn !== this.turn) return; }
    this.look.hidden = true;
    ta.style.height = "auto"; ta.style.height = `${ta.scrollHeight}px`;
    await this.aim(this.phone.scr.querySelector<HTMLElement>(".sendbtn")!);
  }

  private async send() {
    const ta = this.field(), s = this.m.tour.steps[this.i]!;
    if (!ta || !s.escribe || this.busy) return;
    if (!ta.value.trim()) { this.nudge(`Escribe algo primero, por ejemplo: ${s.escribe.ejemplo}.`); ta.focus(); return; }
    this.busy = true;
    try {
      const l = await this.reader();
      // The example's own amount, before anything of the visitor is applied.
      const keep = this.facts.gasto; this.facts.gasto = null;
      this.base = Math.abs(pesos((await this.phone.draw(s.to!)).querySelector("[data-cifra=monto]")!.textContent!));
      this.facts.gasto = keep;
      this.busy = false;
      await this.result(l.read(ta.value, this.now, s.escribe.efectivo));
    } catch { this.busy = false; this.lost(() => this.send()); }
  }

  private async result(r: Reading) {
    if (r.ok) {
      this.ask = null;
      this.facts.gasto = { ...r.gasto, icon: this.m.icons[r.icon] ? ic(this.m, r.icon).replace('width="1em" height="1em"', 'width="24" height="24" class="lucide"') : undefined };
      const review = this.m.tour.steps.findIndex((s) => s.escribe) + 1;
      await this.step(review);
      return;
    }
    if ("say" in r) { if (this.ask) { this.ask = null; await this.step(this.m.tour.steps.findIndex((s) => s.escribe), true); } this.nudge(r.say); return; }
    this.ask = r;
    const s = this.m.tour.steps.find((x) => x.escribe)!;
    this.off();
    this.pregunta ??= (await this.phone.draw(s.escribe!.pregunta)).querySelector<HTMLElement>(".question")!;
    this.turn++;
    await this.phone.show(s.to!);
    this.caption("");
    this.coach(r.ask.prompt, "Luca pregunta lo que falta. Respóndele con un toque.", this.btn("reiniciar", "Empezar de nuevo") + this.btn("explorar", "Explorar libremente"), this.$(".parte").textContent!);
    await this.aim(this.phone.scr.querySelector<HTMLElement>(".question")!);
  }
  private pregunta: HTMLElement | undefined;
  private reply(value: string) {
    const a = this.ask!, s = this.m.tour.steps.find((x) => x.escribe)!;
    void this.reader().then((l) => this.result(l.answer(a.draft, a.ask, a.ask.options[Number(value)]!.value, a.phrase, this.now, s.escribe!.efectivo)));
  }

  private prepare(ref: string, scr: HTMLElement) {
    if (this.free) return;
    apply(ref, scr, this.facts, this.base, this.envio);
    if (!this.ask || !scr.querySelector("[data-borradores]")) return;
    const { ask, draft, phrase } = this.ask, q = this.pregunta!.cloneNode(true) as HTMLElement, put = (k: string, v: string) => { const e = scr.querySelector(`[data-cifra="${k}"]`); if (e) e.textContent = v; };
    const label = q.querySelector(".q")!, chip = q.querySelector(".chip")!;
    label.replaceChildren(label.querySelector("svg")!, ask.prompt);
    q.querySelector(".chips")!.replaceChildren(...ask.options.map((o, n) => { const c = chip.cloneNode(false) as HTMLElement; c.textContent = o.label; c.removeAttribute("data-go"); c.removeAttribute("tabindex"); c.dataset.op = String(n); c.dataset.toca = ""; return c; }));
    put("frase", `“${phrase}”`); put("titulo", draft.title); put("tipo", "Gasto"); put("cuenta", draft.accountId ? "Listo" : "Falta"); put("monto", draft.amountCents ? "−" + cop(draft.amountCents / 100) : "$ —");
    scr.querySelector("[data-borradores] .fields")!.after(q);
    (scr.querySelector(".bottom-bar .btn-primary") as HTMLButtonElement).disabled = true;
  }

  /* ---------- Free exploration ---------- */
  private async explore() {
    this.reset();
    this.free = true; this.turn++; this.off(); this.phone.clock = "";
    this.progressFree();
    this.caption("");
    this.coach("Explora como quieras. Es el diseño de la app con datos de ejemplo.", "Nada se guarda y no todo responde.",
      `<button type="button" class="guia-btn" data-act="pistas" aria-pressed="false">Mostrar dónde tocar</button>` + this.btn("volver", "Volver al recorrido") + this.btn("aviso", "Avísame cuando salga"), "Explorar libremente");
    await this.visit(this.m.tour.explorar);
  }
  private progressFree() { this.dlg.querySelectorAll<HTMLElement>(".avance b").forEach((b) => (b.style.transform = "scaleX(0)")); this.$(".avance").removeAttribute("aria-valuenow"); this.$(".avance").setAttribute("aria-valuetext", "Explorando libremente"); }
  private async visit(ref: string, back = false) {
    const inside = !!this.phone.root.activeElement;
    try { await this.phone.show(ref, back); } catch { this.lost(() => this.visit(ref, back)); return; }
    if (inside && this.free) this.phone.scr.querySelector<HTMLElement>(".sheet [data-go], [data-go]")?.focus({ preventScroll: true });
  }
  private async roam(go: string) {
    if (!go) return;
    if (go.startsWith("toast:")) { this.phone.toast(go.slice(6)); return; }
    const here = this.phone.ref, id = split(here)[0];
    if (go === "back" || go === "cerrar") {
      // A sheet closes to the state under it; Volver leaves the screen, like the app's back.
      let to = this.stack.pop();
      while (go === "back" && to && split(to)[0] === id) to = this.stack.pop();
      await this.visit(to ?? this.m.tour.explorar, true);
      return;
    }
    const ref = go.startsWith("#") ? id + go : go;
    if (ref === here) return;
    if (this.stack.at(-1) === ref) this.stack.pop(); else this.stack.push(here);
    await this.visit(ref);
  }

  private lost(again: () => unknown) {
    this.busy = false;
    const was = [...this.$(".guia").childNodes].map((n) => n.cloneNode(true));
    this.coach("Se cortó la conexión.", "Revisa tu internet e intenta otra vez.", `<button type="button" class="btn btn-onbrand otra">Intentar otra vez</button>`);
    this.$(".otra").addEventListener("click", () => { this.$(".guia").replaceChildren(...was); void again(); }, { once: true });
  }
}

let stage: Stage | null = null;
/** Opens the demo. Rejects when it can't load: the page then shows the video instead. */
export async function open(manifest: string, origin: HTMLElement | null, page = -1, tapped = false): Promise<void> {
  const m = (await fetch(manifest).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))) as Manifest & { tour: { desdeLaPagina: string[] } };
  if (!stage) { const s = new Stage(m); await s.build(); stage = s; }
  const at = page < 0 ? 0 : Math.max(0, m.tour.steps.findIndex((s) => s.at === m.tour.desdeLaPagina[page]));
  await stage.open(origin, at, tapped);
}
