/**
 * Core script of the public site (decision 0018): appearance, bank chips, the chapter-3/4 scenes, the sample month,
 * pointer effects, the reveal fallback and the waitlist enhancement. Nothing is stored: state lives in memory only.
 * Luca's reader (chapter 5) is a separate file, loaded when the chapter nears the viewport.
 */
declare const TELL_URL: string;

type TellModule = { mount: (root: HTMLElement, ctx: { accounts: () => { id: string; name: string; institution: string | null; kind: string }[] }) => void };

const doc = document.documentElement;
const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const darkPref = matchMedia("(prefers-color-scheme: dark)");
const desktop = matchMedia("(min-width: 960px)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

const BANK_ACCOUNTS: Record<string, { name: string; kind: string; institution: string } | null> = {
  nequi: { name: "Nequi", kind: "wallet", institution: "nequi" },
  lulo: { name: "Lulo Bank", kind: "savings", institution: "lulo" },
  davivienda: { name: "Davivienda", kind: "savings", institution: "davivienda" },
  avvillas: { name: "AV Villas", kind: "savings", institution: "avvillas" },
  nu: { name: "Tarjeta Nu", kind: "credit_card", institution: "nu" },
  rappicard: { name: "RappiCard", kind: "credit_card", institution: "rappicard" },
};
const DEFAULT_BANKS = ["nequi", "lulo", "davivienda", "rappicard"];
const PRONTO: Record<string, string> = { bancolombia: "Bancolombia", daviplata: "DaviPlata" };

const state = { scheme: "bosque", mode: (darkPref.matches ? "dark" : "light") as "light" | "dark", banks: new Set<string>() };

const cop = (n: number, sign: "none" | "plus" = "none") => {
  const s = "$" + Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return sign === "plus" ? (n < 0 ? "\u2212" : "+") + s : s;
};
const withTransition = (fn: () => void) => {
  const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (d.startViewTransition && !reduced.matches) d.startViewTransition(fn);
  else fn();
};

/* ---------- Appearance: scheme × mode, repaints the page and the phone screens ---------- */
function paintShots() {
  for (const pic of $$<HTMLPictureElement>("picture[data-shot]")) {
    const id = pic.dataset.shot!;
    const name = id === "inicio" ? `inicio-${state.scheme}-${state.mode}` : `${id}-${state.mode}`;
    for (const src of $$<HTMLSourceElement>("source", pic)) {
      src.removeAttribute("media");
      src.srcset = `/img/shots/${name}.${src.type === "image/avif" ? "avif" : "webp"}`;
    }
    const img = $<HTMLImageElement>("img", pic)!;
    img.src = `/img/shots/${name}.webp`;
  }
}
function applyAppearance() {
  withTransition(() => {
    doc.dataset.theme = state.scheme;
    doc.dataset.mode = state.mode;
    paintShots();
  });
  for (const b of $$("[data-mode-toggle]")) {
    b.setAttribute("aria-pressed", String(state.mode === "dark"));
    b.setAttribute("aria-label", state.mode === "dark" ? "Modo claro" : "Modo oscuro");
  }
  for (const b of $$<HTMLButtonElement>("button[data-mode]")) b.setAttribute("aria-pressed", String(b.dataset.mode === state.mode));
}
function initAppearance() {
  for (const b of $$("[data-mode-toggle]")) b.addEventListener("click", () => { state.mode = state.mode === "dark" ? "light" : "dark"; applyAppearance(); });
  for (const b of $$<HTMLButtonElement>("button[data-mode]")) b.addEventListener("click", () => { state.mode = b.dataset.mode as "light" | "dark"; applyAppearance(); });
  for (const r of $$<HTMLInputElement>('input[name="esquema"]')) r.addEventListener("change", () => { if (r.checked) { state.scheme = r.value; applyAppearance(); } });
  for (const b of $$("[data-mode-toggle]")) b.setAttribute("aria-pressed", String(state.mode === "dark"));
  for (const b of $$<HTMLButtonElement>("button[data-mode]")) b.setAttribute("aria-pressed", String(b.dataset.mode === state.mode));
}

/* ---------- Bank chips: tune chapter 2 and the reader's accounts (memory only) ---------- */
let onBanksChange: () => void = () => {};
export function readerAccounts() {
  const chosen = [...state.banks].filter((id) => BANK_ACCOUNTS[id]);
  const ids = chosen.length ? chosen : DEFAULT_BANKS;
  return ids.map((id) => ({ id, ...BANK_ACCOUNTS[id]! })).concat({ id: "cash", name: "Efectivo", institution: null as unknown as string, kind: "cash" });
}
function initBanks() {
  const collage = $("[data-collage]");
  const notes = $("[data-pronto-notes]");
  const accountsLine = $("[data-accounts]");
  const cards = collage ? $$("[data-bank]", collage) : [];
  const update = () => {
    cards.forEach((c, i) => {
      const chosen = state.banks.has(c.dataset.bank!);
      c.style.order = chosen ? String(i - 100) : String(i);
    });
    if (notes) {
      notes.replaceChildren(...Object.keys(PRONTO).filter((id) => state.banks.has(id)).map((id) => {
        const p = document.createElement("p");
        p.className = "msg msg-info";
        p.textContent = `${PRONTO[id]} todavía no: te avisamos cuando Luca lea sus alertas.`;
        return p;
      }));
    }
    if (accountsLine) accountsLine.textContent = readerAccounts().map((a) => a.name).join(", ");
    onBanksChange();
  };
  for (const chip of $$<HTMLButtonElement>("[data-bank].chip")) {
    chip.addEventListener("click", () => {
      const id = chip.dataset.bank!;
      if (state.banks.has(id)) state.banks.delete(id); else state.banks.add(id);
      chip.setAttribute("aria-pressed", String(state.banks.has(id)));
      update();
    });
  }
}

/* ---------- Chapter 3 scene and chapter 4 tour: the active step follows the scroll (never drives it) ---------- */
function activeStepObserver(items: HTMLElement[], onActive: (el: HTMLElement) => void) {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) onActive(e.target as HTMLElement);
  }, { rootMargin: "-45% 0px -45% 0px" });
  items.forEach((i) => io.observe(i));
}
function initScenes() {
  const animate = desktop.matches && !reduced.matches;
  const scene = $("[data-scene]");
  const steps = $$("[data-step-for]");
  if (scene && animate) {
    scene.dataset.step = "1";
    activeStepObserver(steps, (el) => {
      steps.forEach((s) => s.classList.toggle("on", s === el));
      scene.dataset.step = el.dataset.stepFor!;
    });
  } else steps.forEach((s) => s.classList.add("on"));

  const tour = $$(".tour-step");
  const phone = $("[data-tour-phone]");
  if (phone && desktop.matches) {
    const pics = $$<HTMLElement>("picture", phone);
    tour[0]?.classList.add("on");
    activeStepObserver(tour, (el) => {
      const id = el.dataset.shot;
      if (pics.find((p) => p.classList.contains("on"))?.dataset.shot === id) return;
      // A CSS crossfade (duration-base): a document-wide View Transition would freeze the page mid-scroll.
      tour.forEach((t) => t.classList.toggle("on", t === el));
      pics.forEach((p) => p.classList.toggle("on", p.dataset.shot === id));
    });
  } else tour.forEach((t) => t.classList.add("on"));
}

/* ---------- Chapter 6: the sample month (amounts change in place, never count) ---------- */
const MONTH = { income: 3_200_000, budgetLimit: 250_000, scale: 1_200_000 };
const BASE: Record<string, number> = { vivienda: 1_100_000, mercado: 620_000, transporte: 240_000, domicilios: 180_000, comida: 150_000, compras: 0, otros: 255_900 };
const NOTES: Record<string, string> = {
  tinto: "Un tinto de $3.500 cada día son $105.000 al mes.",
  cuotas: "Un celular de $1.200.000 a 12 cuotas con tu RappiCard: Luca lo cuenta completo el día que lo compras, y en tu tarjeta ves lo que falta por facturar.",
  fiado: "Le fiaste $50.000 a tu vecina. No es un gasto: Luca lo guarda como préstamo en ¿Quién te debe?",
};
function initMonth() {
  const root = $("[data-month]");
  if (!root) return;
  const extras = new Set<string>();
  const setW = (el: HTMLElement | null, w: number) => el?.style.setProperty("--w", String(Math.max(0, Math.min(1, w))));
  const render = () => {
    const cats = { ...BASE };
    if (extras.has("tinto")) cats.comida! += 105_000;
    if (extras.has("cuotas")) cats.compras! += 1_200_000;
    const lent = extras.has("fiado") ? 50_000 : 0;
    const spent = Object.values(cats).reduce((a, b) => a + b, 0);
    for (const li of $$("[data-cat]", root)) {
      const v = cats[li.dataset.cat!] ?? 0;
      li.hidden = v === 0;
      $("[data-amt]", li)!.textContent = cop(v);
      setW($(".fill", li), v / MONTH.scale);
    }
    $("[data-spent]", root)!.textContent = cop(-spent, "plus");
    const used = cats.comida!;
    const budget = $("[data-budget]", root)!;
    budget.classList.toggle("over", used > MONTH.budgetLimit);
    $("[data-budget-amt]", root)!.textContent = `${cop(used)} de ${cop(MONTH.budgetLimit)}`;
    $("[data-budget-state]", root)!.textContent = used > MONTH.budgetLimit ? `Te pasaste por ${cop(used - MONTH.budgetLimit)}` : `Te quedan ${cop(MONTH.budgetLimit - used)}`;
    setW($(".fill", budget), used / MONTH.budgetLimit);
    $("[data-owed]", root)!.hidden = !lent;
    const left = MONTH.income - spent - lent;
    const verdict = $("[data-verdict]", root)!;
    verdict.innerHTML = left >= 0
      ? `Te quedarían <span class="amount">${cop(left)}</span> a fin de mes${lent ? `, y te deben <span class="amount">${cop(lent)}</span>` : ""}.`
      : `Te faltarían <span class="amount">${cop(-left)}</span> para cerrar el mes${lent ? `, y te deben <span class="amount">${cop(lent)}</span>` : ""}.`;
    $("[data-notes]", root)!.replaceChildren(...[...extras].map((x) => {
      const p = document.createElement("p");
      p.className = "msg msg-info";
      p.textContent = NOTES[x]!;
      return p;
    }));
  };
  for (const b of $$<HTMLButtonElement>("[data-extra]")) {
    b.addEventListener("click", () => {
      const x = b.dataset.extra!;
      if (extras.has(x)) extras.delete(x); else extras.add(x);
      b.setAttribute("aria-pressed", String(extras.has(x)));
      render();
    });
  }
  // The page already shows the base month (also without JS); bars change size only when a toggle changes.
}

/* ---------- Pointer effects: magnetic primary button + phone tilt (desktop, fine pointer, motion allowed) ---------- */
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
  const tilt = $("[data-tilt]");
  const hero = $(".hero");
  if (tilt && hero) {
    let raf = 0;
    hero.addEventListener("pointermove", (e) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = hero.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        tilt.style.transform = `perspective(1200px) rotateY(${(x * 12).toFixed(2)}deg) rotateX(${(-y * 8).toFixed(2)}deg) rotate(-3deg)`;
      });
    });
    hero.addEventListener("pointerleave", () => { tilt.style.transform = ""; });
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

/* ---------- Chapter 5: load Luca's reader when the chapter nears the viewport ---------- */
function initTell() {
  const root = $("[data-try]");
  if (!root) return;
  let loaded = false;
  const load = async () => {
    if (loaded) return;
    loaded = true;
    try {
      const mod = (await import(TELL_URL)) as TellModule;
      mod.mount(root, { accounts: readerAccounts });
      onBanksChange = () => root.dispatchEvent(new CustomEvent("accounts"));
    } catch {
      const out = $("[data-try-out]", root);
      const p = document.createElement("p");
      p.className = "msg msg-error";
      p.textContent = "No pudimos cargar el lector. Recarga la página para probarlo.";
      out?.prepend(p);
    }
  };
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); load(); } }, { rootMargin: "600px 0px" });
  io.observe(root);
  root.addEventListener("focusin", load, { once: true });
}

function initMenu() {
  const menu = $<HTMLDetailsElement>("details.menu");
  if (!menu) return;
  for (const a of $$("a", menu)) a.addEventListener("click", () => { menu.open = false; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menu.open) { menu.open = false; $("summary", menu)?.focus(); } });
  document.addEventListener("click", (e) => { if (menu.open && !menu.contains(e.target as Node)) menu.open = false; });
}

initAppearance();
initBanks();
initScenes();
initMonth();
initPointer();
initReveal();
initWaitlist();
initTell();
initMenu();
