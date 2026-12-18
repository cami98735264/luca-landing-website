/**
 * /ideas (decision 0020 §9), same approach as /aportar: progressive enhancement of the plain multipart form. Shrinks each image to 2,000 px and
 * re-encodes it on a canvas (drops EXIF: location, date), shows previews with Quitar, checks the fields, posts with
 * fetch (Accept: application/json) and shows the result in place. Without JS the form still posts and the API
 * redirects to /ideas/gracias or /ideas/revisa. Nothing is stored in the browser.
 */
const MAX = 3;
const MAX_BYTES = 5 * 1024 * 1024;
const SIDE = 2000;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

function revisa() {
  const box = $("revisa-msg");
  if (!box) return;
  const code = new URLSearchParams(location.search).get("error") ?? "";
  const map = JSON.parse(box.dataset.errors ?? "{}") as Record<string, string>;
  const text = map[code];
  if (text) box.querySelector("span")!.textContent = text;
}

async function shrink(f: File): Promise<Blob> {
  const bmp = await createImageBitmap(f);
  const scale = Math.min(1, SIDE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const out = (type: string, q?: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, q));
  const png = f.type === "image/png" ? await out("image/png") : null;
  if (png && png.size <= MAX_BYTES) return png;
  return (await out("image/webp", 0.92)) ?? (await out("image/jpeg", 0.9)) ?? f;
}

function form() {
  const f = $<HTMLFormElement>("idea");
  if (!f) return;
  const state = $("idea-estado")!;
  const fileInput = $<HTMLInputElement>("idea-img")!;
  const list = $("idea-shots")!;
  const button = f.querySelector<HTMLButtonElement>("button[type=submit]")!;
  const thanks = $("idea-gracias")!;
  let shots: { blob: Blob; name: string; url: string }[] = [];
  const bankHint = $("idea-banco");
  const syncHint = () => { if (bankHint) bankHint.hidden = (f.querySelector<HTMLInputElement>('input[name="categoria"]:checked')?.value ?? "") !== "banco"; };
  f.addEventListener("change", syncHint);
  syncHint();

  const setErr = (field: string, text: string) => {
    const el = $(`err-${field}`);
    if (el) el.textContent = text;
    const input = f.querySelector<HTMLElement>(`[name="${field === "imagen" ? "imagen" : field}"]`);
    if (input) input.setAttribute("aria-invalid", text ? "true" : "false");
  };
  const clearAll = () => { for (const el of f.querySelectorAll(".err")) el.textContent = ""; for (const el of f.querySelectorAll("[aria-invalid]")) el.setAttribute("aria-invalid", "false"); state.textContent = ""; state.className = "msg"; };
  const say = (kind: "error" | "info" | "warn", text: string) => { state.className = `msg msg-${kind}`; state.textContent = text; state.focus(); };
  // A field's error goes as soon as the person fixes it; the summary goes with the last one.
  const fixed = (e: Event) => {
    const name = (e.target as HTMLInputElement).name;
    const field = [name];
    for (const f2 of field) setErr(f2, "");
    if (![...f.querySelectorAll(".err")].some((el) => el.textContent)) { state.textContent = ""; state.className = "msg"; }
  };
  f.addEventListener("input", fixed);
  f.addEventListener("change", fixed);

  const render = () => {
    list.replaceChildren(...shots.map((s, i) => {
      const li = document.createElement("li");
      const img = document.createElement("img");
      img.src = s.url; img.alt = `Captura ${i + 1}`; img.width = 90; img.height = 160;
      const rm = document.createElement("button");
      rm.type = "button"; rm.className = "shot-x"; rm.textContent = "Quitar"; rm.setAttribute("aria-label", `Quitar captura ${i + 1}`);
      rm.addEventListener("click", () => { URL.revokeObjectURL(s.url); shots.splice(i, 1); render(); fileInput.focus(); });
      li.append(img, rm);
      return li;
    }));
    
  };

  fileInput.addEventListener("change", async () => {
    setErr("imagen", "");
    const files = [...(fileInput.files ?? [])];
    fileInput.value = "";
    for (const file of files) {
      if (shots.length >= MAX) { setErr("imagen", "Máximo 5 capturas."); break; }
      if (!TYPES.includes(file.type)) { setErr("imagen", "Solo PNG, JPG o WebP."); continue; }
      let blob: Blob;
      try { blob = await shrink(file); } catch { setErr("imagen", "No pudimos abrir una de las capturas. Elige otra."); continue; }
      if (blob.size > MAX_BYTES) { setErr("imagen", "Una de las capturas pesa más de 5 MB. Quítala o elige otra."); continue; }
      const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
      shots.push({ blob, name: `captura-${shots.length + 1}.${ext}`, url: URL.createObjectURL(blob) });
    }
    render();
  });

  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAll();
    const data = new FormData(f);
    const errs: [string, string][] = [];
    if (!data.get("categoria")) errs.push(["categoria", "Elige de qué se trata."]);
    if (!String(data.get("titulo") ?? "").trim()) errs.push(["titulo", "Ponle un título corto."]);
    const desc = String(data.get("descripcion") ?? "").trim();
    if (!desc) errs.push(["descripcion", "Cuéntanos un poco más."]);
    else if (desc.length < 10) errs.push(["descripcion", "Cuéntanos un poco más: con una frase basta."]);
    const mail = String(data.get("correo") ?? "").trim();
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) errs.push(["correo", "Revisa tu correo: parece que le falta algo, como la @."]);
    if (!data.get("consentimiento")) errs.push(["consentimiento", "Marca la casilla para poder enviarla."]);
    if (errs.length) {
      for (const [k, t] of errs) setErr(k, t);
      say("error", "Revisa los campos marcados.");
      return;
    }
    data.delete("imagen");
    for (const s of shots) data.append("imagen", s.blob, s.name);
    button.disabled = true;
    button.textContent = "Enviando…";
    f.setAttribute("aria-busy", "true");
    try {
      const res = await fetch(f.action, { method: "POST", body: data, headers: { accept: "application/json" } });
      const body = (await res.json().catch(() => ({}))) as { error?: string; field?: string };
      if (res.status === 201) {
        for (const s of shots) URL.revokeObjectURL(s.url);
        shots = [];
        render();
        f.reset();
        syncHint();
        f.hidden = true;
        thanks.hidden = false;
        thanks.focus();
        return;
      }
      const code = body.error ?? "server";
      const map = JSON.parse($("idea-errores")?.dataset.errors ?? "{}") as Record<string, string>;
      const text = map[code] ?? map.server!;
      if (code === "rejected_content") say("warn", text);
      else if (body.field === "imagen" || ["too_large", "unsupported_type", "broken_image", "too_small", "too_big_dimensions", "too_many_images"].includes(code)) { setErr("imagen", text); say("error", "Revisa las capturas."); }
      else if (code === "bad_request" && body.field && ["categoria", "titulo", "descripcion", "correo"].includes(body.field)) { setErr(body.field, "Revisa este dato."); say("error", "Revisa los campos marcados."); }
      else if (code === "consent_required") { setErr("consentimiento", text); say("error", "Revisa los campos marcados."); }
      else if (code === "rate_limited" || code === "closed" || code === "busy") say("info", text);
      else say("error", text);
    } catch {
      say("error", "No pudimos conectarnos. Revisa tu internet e intenta otra vez. Lo que llenaste sigue aquí.");
    } finally {
      button.disabled = false;
      button.textContent = "Enviar idea";
      f.removeAttribute("aria-busy");
    }
  });

  $("idea-otra-vez")?.addEventListener("click", () => { thanks.hidden = true; f.hidden = false; f.querySelector<HTMLInputElement>('input[name="categoria"]')?.focus(); });
}

form();
revisa();

export {};
