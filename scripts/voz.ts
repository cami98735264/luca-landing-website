/**
 * The tour's voice: one recording per step, levelled and hashed (design/docs/site/landing-page.md §1).
 *   pnpm voz <folder> --nombre "Laura" --licencia "Contrato del 2027-01-10"   recordings named by step: aviso.wav, guardado.m4a…
 *   pnpm voz --provisional    placeholder voice made with edge-tts, for local review only
 *   pnpm voz --sin-voz        the demo without narration
 *   pnpm voz --guion          prints the script to record
 * Writes web/demo/voz/voz.json (which voice, and a hash of each line's text and audio) and the MP3s next to it. A
 * placeholder goes to provisional/, which git ignores: its audio may not be published, and this repo is public.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, parse } from "node:path";
import { fileURLToPath } from "node:url";
import { loadTour, type Tour } from "./demo";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "../web/demo/voz");
const MANIFEST = join(DIR, "voz.json");
const PLACEHOLDER = { name: "es-CO-SalomeNeural (edge-tts)", license: "placeholder, not licensed for publishing", placeholder: true };
/** Spoken web audio, mono: −16 LUFS with peaks under −1.5 dBTP. */
const LEVEL = "I=-16:TP=-1.5:LRA=11";

export type Voice = { name: string; license: string; placeholder: boolean };
export type VoiceManifest = { voice: Voice | null; lines: Record<string, { text: string; audio: string; seconds: number }> };
export const sha = (s: string | Uint8Array) => createHash("sha256").update(s).digest("hex").slice(0, 16);
export const loadVoice = () => JSON.parse(readFileSync(MANIFEST, "utf8")) as VoiceManifest;
export const voiceFile = (v: VoiceManifest, id: string) => join(DIR, v.voice?.placeholder ? "provisional" : "", `${id}.mp3`);
export const lines = (tour: Tour = loadTour()) => tour.steps.map((s) => ({ id: s.id, text: s.voz }));

/** Texts and recordings that don't match any more. `publish`: also what keeps this voice from going live. */
export function voiceProblems(v: VoiceManifest = loadVoice(), publish = false, all = lines()): string[] {
  if (!v.voice) return [];
  const out: string[] = [];
  for (const { id, text } of all) {
    const l = v.lines[id], f = voiceFile(v, id);
    if (!l) { out.push(`step "${id}" has no recording`); continue; }
    if (l.text !== sha(text)) out.push(`the line of "${id}" changed after it was recorded`);
    if (existsSync(f)) { if (sha(readFileSync(f)) !== l.audio) out.push(`${id}.mp3 is not the file in voz.json`); }
    else if (publish || !v.voice.placeholder) out.push(`${id}.mp3 is missing`);
  }
  for (const id of Object.keys(v.lines)) if (!all.some((l) => l.id === id)) out.push(`voz.json has "${id}", which is no longer a step`);
  if (publish && v.voice.placeholder) out.push(`the demo's voice is a ${v.voice.license}: record one (pnpm voz <folder>) or publish without it (pnpm voz --sin-voz)`);
  return out;
}

const ff = (...a: string[]) => execFileSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", ...a], { stdio: ["ignore", "ignore", "pipe"] });
/** Trims the silence around the line, then levels it in two passes so every recording sounds equally loud. */
function level(src: string, dst: string) {
  const trim = "silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.05,areverse,silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.15,areverse";
  const log = execFileSync("sh", ["-c", 'exec ffmpeg -hide_banner -nostdin -i "$1" -af "$2" -f null - 2>&1', "sh", src, `${trim},loudnorm=${LEVEL}:print_format=json`], { encoding: "utf8" });
  const m = JSON.parse(log.slice(log.lastIndexOf("{"), log.lastIndexOf("}") + 1)) as Record<string, string>;
  ff("-i", src, "-af", `${trim},loudnorm=${LEVEL}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`,
    "-ac", "1", "-ar", "44100", "-c:a", "libmp3lame", "-b:a", "64k", "-map_metadata", "-1", "-f", "mp3", dst);
}
const seconds = (f: string) => Number(Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], { encoding: "utf8" })).toFixed(2));

function save(voice: Voice, source: (id: string, text: string, tmp: string) => string) {
  const tmp = mkdtempSync(join(process.env.TMPDIR ?? tmpdir(), "voz-"));
  const v: VoiceManifest = { voice, lines: {} };
  try {
    // Everything is made before anything is replaced: a bad recording leaves the current voice as it was.
    for (const { id, text } of lines()) {
      level(source(id, text, tmp), join(tmp, `${id}.ok.mp3`));
      v.lines[id] = { text: sha(text), audio: sha(readFileSync(join(tmp, `${id}.ok.mp3`))), seconds: seconds(join(tmp, `${id}.ok.mp3`)) };
      console.log(`${id}: ${v.lines[id]!.seconds} s`);
    }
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
  if (args.includes("--guion")) { lines().forEach((l, i) => console.log(`${i + 1}. [${l.id}] ${l.text}`)); return; }
  if (args.includes("--sin-voz")) { clear(); writeFileSync(MANIFEST, JSON.stringify({ voice: null, lines: {} }, null, 2) + "\n"); console.log("The demo has no voice now."); return; }
  if (args.includes("--provisional")) {
    save(PLACEHOLDER, (id, text, tmp) => { const f = join(tmp, `${id}.mp3`); execFileSync("edge-tts", ["--voice", "es-CO-SalomeNeural", "--rate=+4%", "--text", text, "--write-media", f], { stdio: "ignore" }); return f; });
    return;
  }
  const folder = args[0], name = opt("--nombre"), license = opt("--licencia");
  if (!folder || folder.startsWith("--") || !name || !license) throw new Error('usage: pnpm voz <folder> --nombre "who speaks" --licencia "what lets us publish it"  (or --provisional, --sin-voz, --guion)');
  const files = new Map(readdirSync(folder).filter((f) => /\.(wav|mp3|m4a|aac|ogg|opus|flac)$/i.test(f)).map((f) => [parse(f).name.toLowerCase(), join(folder, f)]));
  const missing = lines().filter((l) => !files.has(l.id)).map((l) => l.id);
  if (missing.length) throw new Error(`recordings missing in ${folder}: ${missing.join(", ")}`);
  save({ name, license, placeholder: false }, (id) => files.get(id)!);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
