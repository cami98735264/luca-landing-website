/**
 * Core script of the public site (decision 0018; v2 2026-12-18): light/dark, the interactive demo (loaded on tap) with the video as
 * its fallback, the magnetic button, the reveal fallback and the waitlist enhancement. Nothing is stored: state
 * lives in memory only. Without this script the page is complete (native video controls, plain form posts).
 */
const doc = document.documentElement;
const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const darkPref = matchMedia("(prefers-color-scheme: dark)");
const desktop = matchMedia("(min-width: 960px)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

/* ---------- Light / dark (M13): the whole page, memory only ---------- */
let mode: "light" | "dark" = darkPref.matches ? "dark" : "light";
function paintMode() {
  for (const b of $$("[data-mode-toggle]")) {
    b.setAttribute("aria-pressed", String(mode === "dark"));
    b.setAttribute("aria-label", mode === "dark" ? "Modo claro" : "Modo oscuro");
  }
}
function initMode() {
  paintMode();
  for (const b of $$("[data-mode-toggle]")) b.addEventListener("click", () => {
    mode = mode === "dark" ? "light" : "dark";
    const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    const apply = () => { doc.dataset.mode = mode; };
    if (d.startViewTransition && !reduced.matches) d.startViewTransition(apply); else apply();
    paintMode();
  });
}

/* ---------- The hero: opens the interactive demo (web/js/demo/, loaded on the first tap); if it fails, the video plays ---------- */
function initVideo() {
  const v = $<HTMLVideoElement>("#demo-video");
  if (!v) return;
  const fig = $("[data-demo]")!;
  const openers = $$<HTMLButtonElement>("[data-abre]");
  const steps = $$<HTMLElement>("#pasos [data-step]");
  // The big button replaces the native controls until the first play (no-JS visitors keep the native ones).
  v.controls = false;
  // The alert lands when the phone is on screen (on phones it is below the first view), once.
  const phone = $(".portada")!;
  const seen = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { phone.classList.add("viva"); seen.disconnect(); } }, { threshold: 0.35 });
  seen.observe(phone);
  const reveal = () => {
    v.controls = true;
    openers.forEach((b) => { b.hidden = true; });
    $(".portada")!.hidden = true;
    $("[data-pie-demo]")!.hidden = true;
    $("[data-pie-video]")!.classList.remove("no-js-only");
  };
  const start = (at?: number) => {
    reveal();
    if (at !== undefined) {
      if (v.readyState >= 1) v.currentTime = at;
      else v.addEventListener("loadedmetadata", () => { v.currentTime = at; }, { once: true });
    }
    void v.play().catch(() => { /* the native controls stay */ });
  };
  type Demo = { open: (manifest: string, from: HTMLElement, step?: number, tapped?: boolean) => Promise<void> };
  const load = () => import(fig.dataset.demo!) as Promise<Demo>;
  let failed = false;
  const open = async (from: HTMLButtonElement, step: number, tapped: boolean, otherwise: () => void) => {
    if (failed) { otherwise(); return; }
    if (from.getAttribute("aria-busy") === "true") return;
    from.setAttribute("aria-busy", "true");
    const label = $(".prueba span")!, was = label.textContent;
    label.textContent = "Abriendo…";
    void fetch(fig.dataset.manifiesto!).catch(() => {}); // asked for together with the script: one round trip less
    try { await (await load()).open(fig.dataset.manifiesto!, from, step, tapped); } catch { failed = true; otherwise(); }
    label.textContent = was;
    from.removeAttribute("aria-busy");
  };
  for (const b of openers) b.addEventListener("click", () => void open(b, -1, b.dataset.abre === "aviso", () => {
    start();
    if (!fig.contains(b)) v.scrollIntoView({ block: "center", behavior: reduced.matches ? "auto" : "smooth" }); // the button near the title, on phones
  }));
  v.addEventListener("play", reveal);
  for (const b of $$<HTMLButtonElement>("[data-seek]")) {
    b.addEventListener("click", () => void open(b, Number(b.closest<HTMLElement>("[data-step]")!.dataset.step) - 1, false, () => {
      start(Number(b.dataset.seek));
      v.scrollIntoView({ block: "center", behavior: reduced.matches ? "auto" : "smooth" });
      v.focus({ preventScroll: true });
    }));
  }
  // The captions are burned into the frames; the track stays hidden (never shown twice) and its cues mark the step.
  const track = v.textTracks[0];
  const mark = (n: string | null) => steps.forEach((s) => s.classList.toggle("on", s.dataset.step === n));
  if (track) {
    track.mode = "hidden";
    track.addEventListener("cuechange", () => {
      const cue = track.activeCues?.[0] as (TextTrackCue & { id: string }) | undefined;
      mark(cue ? cue.id.split("-")[1] ?? null : null);
    });
  }
  v.addEventListener("ended", () => mark(null));
}

/* ---------- Magnetic primary button (M11: desktop, fine pointer, motion allowed) ---------- */
function initPointer() {
  if (!finePointer.matches || reduced.matches || !desktop.matches) return;
  for (const btn of $$(".magnetic")) {
    btn.addEventListener("pointermove", (e) => {
      const r = btn.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * 12;
      const y = ((e.clientY - r.top) / r.height - 0.5) * 8;
      btn.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
    btn.addEventListener("pointerleave", () => { btn.style.transform = ""; });
  }
}

/* ---------- Reveal fallback where animation-timeline isn't supported ---------- */
function initReveal() {
  if (!doc.classList.contains("js-io") || reduced.matches) return;
  const items = $$(".rv");
  const vh = innerHeight;
  for (const el of items) if (el.getBoundingClientRect().top < vh) el.classList.add("in");
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }, { rootMargin: "0px 0px -10% 0px" });
  items.forEach((i) => { if (!i.classList.contains("in")) io.observe(i); });
  doc.classList.add("io-ready");
}

/* ---------- Waitlist: fetch enhancement of the plain form post ---------- */
const WL_MSG: Record<string, [string, string]> = {
  ok: ["ok", "Listo. Te avisamos cuando Luca salga. Solo te escribiremos para eso."],
  invalid_email: ["error", "Revisa tu correo: parece que le falta algo, como la @."],
  no_consent: ["error", "Marca la casilla para que podamos guardar tu correo."],
  rate_limited: ["warn", "Recibimos varios intentos seguidos desde tu conexión. Espera unos minutos y vuelve a intentarlo."],
  error: ["error", "No pudimos guardar tu correo. Intenta otra vez en un rato."],
  network: ["error", "No pudimos conectarnos. Revisa tu internet e intenta otra vez."],
};
/** "Ya hay N personas en la lista de espera." under every form (hidden while 0 or unknown). */
async function showWaitlistCount(fresh = false) {
  const els = $$<HTMLElement>("[data-wl-count]");
  if (!els.length) return;
  try {
    const res = await fetch("/avisame/cuantos", { cache: fresh ? "no-store" : "default" });
    const n = ((await res.json()) as { count?: number | null }).count;
    if (typeof n !== "number" || n < 1) return;
    const text = n === 1 ? "Ya hay 1 persona en la lista de espera." : `Ya hay ${n.toLocaleString("es-CO")} personas en la lista de espera.`;
    for (const el of els) { el.textContent = text; el.hidden = false; }
  } catch { /* the line stays hidden */ }
}
function initWaitlist() {
  void showWaitlistCount();
  for (const form of $$<HTMLFormElement>("form[data-wl]")) {
    form.noValidate = true;
    const email = $<HTMLInputElement>('input[name="correo"]', form)!;
    const consent = $<HTMLInputElement>('input[name="consentimiento"]', form)!;
    const msg = $(".msg", form)!;
    const btn = $<HTMLButtonElement>('button[type="submit"]', form)!;
    const show = (key: string) => {
      const [kind, text] = WL_MSG[key] ?? WL_MSG.error!;
      msg.className = `msg msg-${kind}`;
      msg.textContent = text;
      email.setAttribute("aria-invalid", String(key === "invalid_email"));
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!email.value.trim() || !email.validity.valid) { show("invalid_email"); email.focus(); return; }
      if (!consent.checked) { show("no_consent"); consent.focus(); return; }
      btn.disabled = true;
      const label = btn.textContent;
      btn.textContent = "Enviando…";
      try {
        const res = await fetch(form.action, { method: "POST", headers: { Accept: "application/json" }, body: new URLSearchParams(new FormData(form) as unknown as Record<string, string>) });
        const data = (await res.json().catch(() => ({ state: "error" }))) as { state?: string };
        show(data.state ?? "error");
        if (data.state === "ok") { email.value = ""; consent.checked = false; void showWaitlistCount(true); }
      } catch {
        show("network");
      } finally {
        btn.disabled = false;
        btn.textContent = label;
      }
    });
  }
}

function initMenu() {
  const menu = $<HTMLDetailsElement>("details.menu");
  if (!menu) return;
  for (const a of $$("a", menu)) a.addEventListener("click", () => { menu.open = false; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.open) { menu.open = false; $("summary", menu)?.focus(); } });
  document.addEventListener("click", (e) => { if (menu.open && !menu.contains(e.target as Node)) menu.open = false; });
}

initMode();
initVideo();
initPointer();
initReveal();
initWaitlist();
initMenu();
