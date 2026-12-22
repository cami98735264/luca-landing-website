/**
 * The tour's voice: one recording per sentence, levelled and hashed (design/docs/site/landing-page.md §1).
 *   pnpm voz <folder> --nombre "Luca" --modelo "Qwen3-TTS" --licencia "Apache 2.0" --ia   recordings named as in --guion: aviso-1.wav, aviso-2.wav, aviso-hecho.wav…
 *                             (add --ia when the voice is synthetic: the demo then says "Voz generada con IA")
 *   pnpm voz --provisional    placeholder voice made with edge-tts, for local review only
 *   pnpm voz --sin-voz        the demo without narration
 *   pnpm voz --guion [file]   prints the script to record, or writes it as JSON (step, kind, sentence, text, event, pause)
 * Writes web/demo/voz/voz.json (which voice, and a hash of each sentence's text and audio) and the MP3s next to it.
 * Pauses aren't in the audio: they live in recorrido.json and can change without recording again. A
 * placeholder goes to provisional/, which git ignores: its audio may not be published, and this repo is public.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, parse } from "node:path";
import { fileURLToPath } from "node:url";
import { loadTour, type Sentence, type Tour } from "./demo";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "../web/demo/voz");
const MANIFEST = join(DIR, "voz.json");
const PLACEHOLDER = { name: "es-CO-SalomeNeural", model: "edge-tts", license: "placeholder, not licensed for publishing", placeholder: true, ai: true };
/** Spoken web audio, mono: −16 LUFS, peaks under −1.5 dB. */
const LUFS = -16, PEAK = 0.84;

export type Voice = { name: string; model: string | null; license: string; placeholder: boolean; ai: boolean };
export type VoiceManifest = { voice: Voice | null; lines: Record<string, { text: string; audio: string; seconds: number }> };
export const sha = (s: string | Uint8Array) => createHash("sha256").update(s).digest("hex").slice(0, 16);
export const loadVoice = () => JSON.parse(readFileSync(MANIFEST, "utf8")) as VoiceManifest;
export const voiceFile = (v: VoiceManifest, id: string) => join(DIR, v.voice?.placeholder ? "provisional" : "", `${id}.mp3`);
/** The screen event of each `con`, as the recording list names it. */
const EVENTS = { aviso: "notification_drops", mira: "element_highlighted", entra: "movement_enters", saldo: "balance_changes", toca: "tap_target_in_view" } as const;
export type Kind = "opening" | "reaction" | "hint";
/** Every sentence to record: opening ones are step-1, step-2…; the reaction is step-hecho and the hint step-ayuda. */
export const lines = (tour: Tour = loadTour()) => tour.steps.flatMap((s) => {
  const one = (kind: Kind, id: string, n: number, x: Sentence) => ({ id: `${s.id}-${id}`, step: s.id, kind, n, text: x.dicho ?? x.t, pause: x.pausa, event: kind === "reaction" ? "visitor_completed_action" : kind === "hint" ? "visitor_idle" : x.con ? EVENTS[x.con] : null });
  return [...s.voz.map((x, i) => one("opening", String(i + 1), i + 1, x)), ...(s.hecho ? [one("reaction", "hecho", 1, s.hecho)] : []), ...(s.ayuda ? [one("hint", "ayuda", 1, s.ayuda)] : [])];
});

/** Texts and recordings that don't match any more. `publish`: also what keeps this voice from going live. */
export function voiceProblems(v: VoiceManifest = loadVoice(), publish = false, all: { id: string; text: string }[] = lines()): string[] {
  if (!v.voice) return [];
  const out: string[] = [];
  for (const { id, text } of all) {
    const l = v.lines[id], f = voiceFile(v, id);
    if (!l) { out.push(`"${id}" has no recording`); continue; }
    if (l.text !== sha(text)) out.push(`the sentence "${id}" changed after it was recorded`);
    if (existsSync(f)) { if (sha(readFileSync(f)) !== l.audio) out.push(`${id}.mp3 is not the file in voz.json`); }
    else if (publish || !v.voice.placeholder) out.push(`${id}.mp3 is missing`);
  }
  for (const id of Object.keys(v.lines)) if (!all.some((l) => l.id === id)) out.push(`voz.json has "${id}", which is no longer in the script`);
  if (publish && v.voice.placeholder) out.push(`the demo's voice is a ${v.voice.license}: record one (pnpm voz <folder>) or publish without it (pnpm voz --sin-voz)`);
  return out;
}

const ff = (...a: string[]) => execFileSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", ...a], { stdio: ["ignore", "ignore", "pipe"] });
const TRIM = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.04,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.12,areverse,aresample=44100,aformat=channel_layouts=mono";
/** Trims each sentence and gives all of a step the same gain: measured together (one short sentence can't be measured well), so its own ups and downs stay. */
function level(files: { src: string; dst: string }[]) {
  const clean = files.map((f) => { const w = f.dst + ".wav"; ff("-i", f.src, "-af", TRIM, w); return w; });
  const log = execFileSync("sh", ["-c", 'exec ffmpeg -hide_banner -nostdin "$@" -f null - 2>&1', "sh", ...clean.flatMap((c) => ["-i", c]), "-filter_complex", `${clean.map((_, i) => `[${i}:a]`).join("")}concat=n=${clean.length}:v=0:a=1,loudnorm=print_format=json`], { encoding: "utf8" });
  const loud = Number((JSON.parse(log.slice(log.lastIndexOf("{"), log.lastIndexOf("}") + 1)) as { input_i: string }).input_i);
  if (!Number.isFinite(loud)) throw new Error(`no sound in ${files.map((f) => f.src).join(", ")}`);
  files.forEach((f, i) => { ff("-i", clean[i]!, "-af", `volume=${(LUFS - loud).toFixed(2)}dB,alimiter=limit=${PEAK}:level=false`, "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1", "-f", "mp3", f.dst); });
}
const seconds = (f: string) => Number(Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" })).toFixed(2));

function save(voice: Voice, source: (id: string, text: string, tmp: string) => string) {
  const tmp = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), "voz-"));
  const v: VoiceManifest = { voice, lines: {} };
  try {
    // Everything is made before anything is replaced: a bad recording leaves the current voice as it was.
    const all = lines().map((l) => ({ ...l, dst: join(tmp, `${l.id}.ok.mp3`) }));
    for (const step of new Set(all.map((l) => l.step))) level(all.filter((l) => l.step === step).map((l) => ({ src: source(l.id, l.text, tmp), dst: l.dst })));
    for (const l of all) v.lines[l.id] = { text: sha(l.text), audio: sha(readFileSync(l.dst)), seconds: seconds(l.dst) };
    clear();
    for (const { id } of lines()) { const f = voiceFile(v, id); mkdirSync(dirname(f), { recursive: true }); renameSync(join(tmp, `${id}.ok.mp3`), f); }
    writeFileSync(MANIFEST, JSON.stringify(v, null, 2) + "\n");
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
function clear() {
  mkdirSync(DIR, { recursive: true });
  for (const f of readdirSync(DIR)) if (f.endsWith(".mp3")) rmSync(join(DIR, f));
  rmSync(join(DIR, "provisional"), { recursive: true, force: true });
}

function main(args: string[]) {
  const opt = (n: string) => { const i = args.indexOf(n); return i < 0 ? undefined : args[i + 1]; };
  if (args.includes("--guion")) {
    const file = opt("--guion");
    if (file) writeFileSync(file, JSON.stringify(lines().map((l) => ({ step: l.step, kind: l.kind, sentence: l.n, text: l.text, event: l.event, pause_ms: l.pause, file: l.id })), null, 2) + "\n");
    else lines().forEach((l) => console.log(`${l.id}  ${l.text}  (${l.pause} ms)`));
    return;
  }
  if (args.includes("--sin-voz")) { clear(); writeFileSync(MANIFEST, JSON.stringify({ voice: null, lines: {} }, null, 2) + "\n"); console.log("The demo has no voice now."); return; }
  if (args.includes("--provisional")) {
    save(PLACEHOLDER, (id, text, tmp) => { const f = join(tmp, `${id}.mp3`); execFileSync("edge-tts", ["--voice", "es-CO-SalomeNeural", "--rate=-6%", "--text", text, "--write-media", f], { stdio: "ignore" }); return f; });
    return;
  }
  const folder = args[0], name = opt("--nombre"), license = opt("--licencia");
  if (!folder || folder.startsWith("--") || !name || !license) throw new Error('usage: pnpm voz <folder> --nombre "who speaks" [--modelo "what made it"] --licencia "what lets us publish it" [--ia]  (or --provisional, --sin-voz, --guion)');
  const files = new Map(readdirSync(folder).filter((f) => /\.(wav|mp3|m4a|aac|ogg|opus|flac)$/i.test(f)).map((f) => [parse(f).name.toLowerCase(), join(folder, f)]));
  const missing = lines().filter((l) => !files.has(l.id)).map((l) => l.id);
  if (missing.length) throw new Error(`recordings missing in ${folder}: ${missing.join(", ")}`);
  // The list the recordings were made from, when it comes with them: a voice reading an older text is refused.
  const made = join(folder, "guion-voz.json");
  if (existsSync(made)) {
    const was = new Map((JSON.parse(readFileSync(made, "utf8")) as { file: string; text: string }[]).map((x) => [x.file, x.text]));
    const changed = lines().filter((l) => was.get(l.id) !== l.text).map((l) => l.id);
    if (changed.length) throw new Error(`recorded from another text, record again: ${changed.join(", ")}`);
  }
  save({ name, model: opt("--modelo") ?? null, license, placeholder: false, ai: args.includes("--ia") }, (id) => files.get(id)!);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
