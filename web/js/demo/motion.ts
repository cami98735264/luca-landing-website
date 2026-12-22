/**
 * The app's motion in the demo (design/docs/decisions/0017-motion-system.md). This is luca-app
 * apps/mobile/src/motion/spec.ts on the Web Animations API: same presets, same names. Every duration, curve and
 * distance is read from the design's --motion-* tokens when the demo opens, so a token change arrives with the pin.
 * Reduced motion: every movement becomes the app's `duration-fast` fade and nothing scales.
 */
const root = document.documentElement;
const token = (n: string) => getComputedStyle(root).getPropertyValue(`--motion-${n}`).trim();
const num = (n: string) => parseFloat(token(n));
export const ms = (n: string) => { const v = token(`duration-${n}`); return v.endsWith("ms") ? parseFloat(v) : parseFloat(v) * 1000; };
export const ease = (n: string) => token(`ease-${n}`) || "linear";
const mq = matchMedia("(prefers-reduced-motion: reduce)");
export const reduced = () => mq.matches;
export const wait = (t: number) => new Promise<void>((r) => setTimeout(r, t));

/** The one value with no token: how far Android's own push moves a screen (react-native-screens rns_default_*: 10 %). */
const NATIVE_PUSH = "10%";

type Kind = "fade" | "slide" | "rise" | "drop";
type Spec = { kind: Kind; duration: string; ease: string; distance?: string };
/** presetSpec() of the app. `alertaBaja` is Android's heads-up, which the app doesn't draw: the sheet's timing, from the top. */
const SPECS = {
  fadeIn: { kind: "fade", duration: "fast", ease: "enter" },
  fadeOut: { kind: "fade", duration: "fast", ease: "exit" },
  sheetEnter: { kind: "slide", duration: "base", ease: "enter" },
  sheetExit: { kind: "slide", duration: "base-exit", ease: "exit" },
  scrimEnter: { kind: "fade", duration: "base", ease: "enter" },
  scrimExit: { kind: "fade", duration: "base-exit", ease: "exit" },
  toastEnter: { kind: "rise", duration: "base", ease: "enter", distance: "distance-toast" },
  toastExit: { kind: "fade", duration: "base-exit", ease: "exit" },
  rowEnter: { kind: "fade", duration: "base", ease: "standard" },
  rowExit: { kind: "fade", duration: "base-exit", ease: "exit" },
  alertEnter: { kind: "rise", duration: "base", ease: "enter", distance: "distance-alert" },
  alertaBaja: { kind: "drop", duration: "base", ease: "enter" },
  alertaSube: { kind: "drop", duration: "base-exit", ease: "exit" },
} satisfies Record<string, Spec>;
export type Preset = keyof typeof SPECS;

const done = (a: Animation) => a.finished.then(() => undefined, () => undefined);
export function play(el: Element, name: Preset, from?: string): Promise<void> {
  const s: Spec = SPECS[name];
  const out = /Exit$|Out$|Sube$/.test(name);
  const away: Keyframe = reduced() || s.kind === "fade" ? { opacity: 0 }
    : s.kind === "slide" ? { transform: "translateY(100%)" }
    : s.kind === "drop" ? { transform: "translateY(-130%)" }
    : { opacity: 0, transform: `translateY(${token(s.distance!)})` };
  const here: Keyframe = "transform" in away ? { ...("opacity" in away ? { opacity: 1 } : {}), transform: from ?? "none" } : { opacity: 1 };
  return done(el.animate(out ? [here, away] : [away, here], { duration: reduced() ? ms("fast") : ms(s.duration), easing: ease(s.ease), fill: out ? "forwards" : "none" }));
}

export type Move = "push" | "pop" | "task" | "task-close" | "tab" | "gate";
/** Screen changes of decision 0017 §4: push and back, full-screen tasks from the bottom, tabs and gates crossfade. */
export function screens(old: HTMLElement, next: HTMLElement, move: Move): Promise<void> {
  const enter = { duration: ms("slow"), easing: ease("standard"), fill: "both" as const };
  const exit = { duration: ms("slow-exit"), easing: ease("exit"), fill: "both" as const };
  const fade = { duration: ms("fast"), easing: ease("standard"), fill: "both" as const };
  const X = (v: string) => ({ transform: `translateX(${v})` });
  if (reduced() || move === "tab" || move === "gate") return done(next.animate([{ opacity: 0 }, { opacity: 1 }], fade));
  if (move === "task") return done(next.animate([{ transform: "translateY(100%)" }, { transform: "none" }], { ...enter, easing: ease("enter") }));
  if (move === "task-close") { old.style.zIndex = "2"; return done(old.animate([{ transform: "none" }, { transform: "translateY(100%)" }], exit)); }
  if (move === "push") {
    old.animate([X("0"), X("-" + NATIVE_PUSH)], enter);
    next.animate([{ opacity: 0 }, { opacity: 1 }], { ...fade, duration: ms("instant") });
    return done(next.animate([X(NATIVE_PUSH), X("0")], enter));
  }
  old.style.zIndex = "2";
  next.animate([X("-" + NATIVE_PUSH), X("0")], enter);
  old.animate([{ opacity: 1 }, { opacity: 0 }], { ...fade, duration: ms("instant") });
  return done(old.animate([X("0"), X(NATIVE_PUSH)], enter));
}

/** E1/E2: in a short list the rows that stay close or open the gap; new rows fade in; the ones that leave fade out. */
const SHORT_LIST_MAX = 30;
const ROWS = ".tx, .draft, .mi, .src, .budget, .notif-row";
const key = (el: Element) => (el.textContent ?? "").replace(/\s+/g, " ").trim();
export type Rows = Map<string, { top: number; el: HTMLElement }>;
export function rowsOf(scr: HTMLElement, scale: number): Rows {
  const y = scr.getBoundingClientRect().top;
  return new Map([...scr.querySelectorAll<HTMLElement>(ROWS)].map((el) => [key(el), { top: (el.getBoundingClientRect().top - y) / scale, el }]));
}
/** Animates from `before` to the rows now on screen; false when the lists have nothing in common (a different content). */
export function listChange(before: Rows, scr: HTMLElement, scale: number): boolean {
  const now = rowsOf(scr, scale);
  const kept = [...now].filter(([k]) => before.has(k));
  if (!kept.length) return false;
  for (const [k, r] of now) if (!before.has(k)) void play(r.el, "rowEnter");
  if (!reduced() && now.size <= SHORT_LIST_MAX) for (const [k, r] of kept) {
    const dy = before.get(k)!.top - r.top;
    if (Math.abs(dy) > 0.5) r.el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: ms("base"), easing: ease("standard") });
  }
  return true;
}
/** A row that arrives in a list already on screen: it opens its own space while it fades in. */
export function rowOpens(el: HTMLElement): Promise<void> {
  if (reduced()) return play(el, "fadeIn");
  const h = el.offsetHeight;
  for (const s of el.parentElement!.querySelectorAll<HTMLElement>(":scope > *")) if (s !== el && el.compareDocumentPosition(s) & 4) s.animate([{ transform: `translateY(${-h}px)` }, { transform: "none" }], { duration: ms("base"), easing: ease("standard") });
  return play(el, "rowEnter");
}

/** L2 and K1 (0017): meters fill to their value and columns grow once per session; amounts are never touched. */
export function fills(scr: HTMLElement, chart: boolean): void {
  if (reduced()) return;
  const bars = [...scr.querySelectorAll<HTMLElement>(".budget .bar > i, .progress > i, .cupo > i, .hbar .fill")];
  bars.forEach((b, i) => {
    const cat = b.classList.contains("fill");
    if (cat && !chart) return;
    b.style.transformOrigin = "0 50%";
    b.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: ms(cat ? "chart" : "base"), delay: cat ? Math.min(i, 7) * ms("chart-stagger") : 0, easing: ease(cat ? "enter" : "standard"), fill: "backwards" });
  });
  if (!chart) return;
  [...scr.querySelectorAll<SVGElement>("svg[viewBox='0 0 318 170'] rect[rx='4'], svg[viewBox='0 0 318 150'] rect[rx='6']")].forEach((r, i) => {
    r.style.transformBox = "fill-box"; r.style.transformOrigin = "50% 100%";
    r.animate([{ transform: "scaleY(0)" }, { transform: "none" }], { duration: ms("chart"), delay: Math.min(i, 7) * ms("chart-stagger"), easing: ease("enter"), fill: "backwards" });
  });
}

/** C3: the sheet follows the finger from its handle; released past the threshold or flicked down it closes. */
export function draggable(sheet: HTMLElement, scrim: HTMLElement | null, scale: () => number, close: (from: string) => void): void {
  const grab = sheet.querySelector<HTMLElement>(".grab");
  if (!grab) return;
  grab.classList.add("asa");
  let y0 = 0, y = 0, last = 0, t = 0, v = 0, on = false;
  grab.addEventListener("pointerdown", (e) => { on = true; y0 = last = e.clientY; y = v = 0; t = e.timeStamp; grab.setPointerCapture(e.pointerId); });
  grab.addEventListener("pointermove", (e) => {
    if (!on) return;
    y = Math.max(0, (e.clientY - y0) / scale());
    if (e.timeStamp > t) v = ((e.clientY - last) / scale() / (e.timeStamp - t)) * 1000;
    last = e.clientY; t = e.timeStamp;
    sheet.style.transform = `translateY(${y}px)`;
    if (scrim) scrim.style.opacity = String(1 - y / sheet.offsetHeight);
  });
  const end = () => {
    if (!on) return;
    on = false;
    const from = `translateY(${y}px)`;
    if (y > 0 && (v > num("dismiss-velocity") || y > sheet.offsetHeight * num("dismiss-fraction"))) { close(from); return; }
    sheet.style.transform = "";
    if (scrim) scrim.style.opacity = "";
    if (y && !reduced()) sheet.animate([{ transform: from }, { transform: "none" }], { duration: ms("base"), easing: ease("standard") });
  };
  grab.addEventListener("pointerup", end);
  grab.addEventListener("pointercancel", end);
}
