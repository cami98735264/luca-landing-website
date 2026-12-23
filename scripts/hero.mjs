/**
 * The hero's phone: Luca's real Inicio (design/screens/02-inicio, state recorrido-al-dia) just before and just after the
 * tour's first purchase, as two WebP files in public/img. Same screen, same kit; only the figures and the rows change,
 * and they follow from the tour's (recorrido.json): $2.079.400 at its start = after Rappi ($42.900) and D1 ($64.300).
 *   node scripts/hero.mjs     needs Chrome (CHROME=path) and sharp; run it when the design pin changes Inicio.
 * Prints where the list and the balance are: web/site.css (--f-*) uses those numbers, and test/build.test.ts compares them.
 */
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import sharp from "sharp";

const site = join(dirname(fileURLToPath(import.meta.url)), "..");
const W = 390, H = 844;
const ROWS = { rappi: ["Rappi", "Nequi · Hoy, 1:24 p. m."] };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox", "--allow-file-access-from-files"] });
const p = await browser.newPage();
await p.setViewport({ width: W, height: H, deviceScaleFactor: 2 });
await p.goto(pathToFileURL(join(site, "design/screens/02-inicio/screen.html")).href + "#recorrido-al-dia", { waitUntil: "networkidle0" });
await p.evaluate(async () => { await document.fonts.ready; });
const geo = {};
for (const when of ["antes", "despues"]) {
  geo[when] = await p.evaluate((after, H, ROWS) => {
    const s = document.querySelector('.state-wrap[data-state="recorrido-al-dia"] .screen') ?? document.querySelector('.screen[data-state="recorrido-al-dia"]'); s.id = "hero";
    for (const k of ["height", "min-height", "max-height"]) s.style.setProperty(k, H + "px", "important"); s.style.overflow = "hidden"; s.style.position = "relative"; document.body.style.margin = "0";
    Object.assign(s.querySelector(".tabbar").style, { position: "absolute", left: 0, right: 0, bottom: 0 }); s.querySelector(".statusbar span").textContent = "1:24";
    const fig = (k, v) => { const e = s.querySelector(`[data-cifra="${k}"]`); if (!e) throw new Error("no figure " + k); e.textContent = v; };
    fig("saldo", after ? "$2.143.700" : "$2.186.600"); fig("salio", after ? "−$1.482.100" : "−$1.439.200");
    const list = s.querySelector(".list"), model = [...list.querySelectorAll(".tx")];
    if (!window.keep) window.keep = model.map((x) => x.outerHTML);
    const byName = (n) => window.keep.find((h) => h.includes(`>${n}<`)); const rappi = byName(ROWS.rappi[0]), food = byName("Taxi");
    if (!rappi || !food) throw new Error("the rows of recorrido-al-dia changed");
    const row = (tpl, name, meta, amount, icon, bg, ink, plus) => { const t = document.createElement("template"); t.innerHTML = tpl; const x = t.content.firstElementChild;
      const [a, b] = x.querySelectorAll(".grow p, .grow > *"); a.textContent = name; b.textContent = meta; const v = x.querySelector("[class*=t-amount]") ?? x.lastElementChild; v.textContent = amount; if (plus) v.style.color = "var(--color-success)";
      const c = x.querySelector(".cat"); c.style.background = bg; c.style.color = ink; c.innerHTML = `<i data-lucide="${icon}"></i>`; return x.outerHTML; };
    const rest = [
      row(food, "Te enviaron por Bre-B", "Nequi · Ayer", "+$45.000", "arrow-down-left", "var(--color-primary-soft)", "var(--color-primary-strong)", true),
      row(food, "Almuerzo", "Efectivo · Ayer, por voz", "−$25.000", "utensils", "var(--color-surface-sunken)", "var(--color-chart-5)"),
      row(food, "Pago de nómina", "Davivienda · 12 dic", "+$3.200.000", "briefcase", "var(--color-primary-soft)", "var(--color-primary-strong)", true),
    ];
    list.innerHTML = [...(after ? [rappi] : []), ...rest].join(""); window.lucide?.createIcons();
    const q = (e) => { const r = e.getBoundingClientRect(), o = s.getBoundingClientRect(); return [r.x - o.x, r.y - o.y, r.width, r.height].map((n) => Math.round(n * 10) / 10); };
    const tabs = q(s.querySelector(".tabbar")); if (tabs[1] + tabs[3] > H + 1) throw new Error("the tab bar is off the screen: " + tabs);
    return { list: q(list), row: q(list.querySelector(".tx")), balance: q(s.querySelector(".balance")), tabs };
  }, when === "despues", H, ROWS);
  await new Promise((r) => setTimeout(r, 400));
  const shot = await (await p.$("#hero")).screenshot({ type: "png" });
  const out = join(site, `public/img/hero-${when}.webp`);
  writeFileSync(out, await sharp(shot).resize({ width: 640 }).webp({ quality: 80, effort: 6 }).toBuffer());
}
await browser.close();
writeFileSync(join(site, "public/img/hero.json"), JSON.stringify({ width: W, height: H, ...geo }, null, 2) + "\n");
console.log(JSON.stringify(geo));
