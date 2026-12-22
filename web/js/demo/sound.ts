/**
 * What the demo sounds like. Effects are made with WebAudio (no files); the narration is one recording per step
 * (scripts/voz.ts), asked for only after the visitor chooses to hear it. Both start off and nothing is remembered.
 */
import { ms } from "./motion";

let ctx: AudioContext | null = null;
let effects: GainNode | null = null;
export let on = false;

/** Browsers allow sound only from a tap: called from the buttons. */
function wake(): AudioContext {
  if (!ctx) { ctx = new AudioContext(); effects = ctx.createGain(); effects.connect(ctx.destination); }
  void ctx.resume();
  return ctx;
}

/** Notes: frequency (Hz), start and length (s), volume. Soft sine bells: no sound ever says "wrong". */
type Note = [number, number, number, number];
const SOUNDS: Record<string, Note[]> = {
  toque: [[320, 0, 0.05, 0.05]],
  tecla: [[520, 0, 0.025, 0.025]],
  aviso: [[880, 0, 0.22, 0.09], [1318.5, 0.11, 0.38, 0.08]],
  guardado: [[523.25, 0, 0.16, 0.07], [659.25, 0.09, 0.18, 0.07], [783.99, 0.18, 0.42, 0.08]],
  final: [[523.25, 0, 0.3, 0.06], [659.25, 0.12, 0.3, 0.06], [783.99, 0.24, 0.3, 0.06], [1046.5, 0.36, 0.7, 0.07]],
};
export type Sound = "toque" | "tecla" | "aviso" | "guardado" | "final";

export function setEffects(v: boolean): void { on = v; if (v) wake(); }
export function pause(): void { void ctx?.suspend(); }
export function resume(): void { if (on || voice.on) void ctx?.resume(); }

export function sound(name: Sound): void {
  if (!on || !ctx || !effects) return;
  const t = ctx.currentTime + 0.01;
  for (const [hz, at, len, vol] of SOUNDS[name]!) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = hz;
    g.gain.setValueAtTime(0, t + at);
    g.gain.linearRampToValueAtTime(vol, t + at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
    o.connect(g).connect(effects);
    o.start(t + at); o.stop(t + at + len + 0.02);
  }
}

/** How much of the effects is left while the voice speaks. */
const DUCK = 0.3;

/** The narration: plays a step's line, cuts it when the visitor moves on, and never holds anything back. */
class Voice {
  on = false;
  private lines = new Map<string, Promise<AudioBuffer>>();
  private playing: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private turn = 0;
  /** Tells the page whether a line is sounding. */
  onChange: (speaking: boolean) => void = () => {};

  set(v: boolean): void { this.on = v; if (v) wake(); else this.stop(); }

  load(url: string): Promise<AudioBuffer> {
    let p = this.lines.get(url);
    if (!p) {
      p = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status))))).then((b) => wake().decodeAudioData(b));
      p.catch(() => this.lines.delete(url));
      this.lines.set(url, p);
    }
    return p;
  }

  async say(url: string | undefined): Promise<void> {
    this.stop();
    if (!this.on || !url) return;
    const turn = this.turn;
    let buffer: AudioBuffer;
    try { buffer = await this.load(url); } catch { return; } // the caption is on screen anyway
    if (turn !== this.turn || !ctx || !effects) return;
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buffer;
    src.connect(gain).connect(ctx.destination);
    effects.gain.setTargetAtTime(DUCK, ctx.currentTime, 0.03);
    src.onended = () => { if (this.playing?.src === src) this.done(); };
    this.playing = { src, gain };
    src.start();
    this.onChange(true);
  }

  /** A short fade, so the cut has no click. */
  stop(): void {
    this.turn++;
    const p = this.playing;
    if (!p || !ctx) return;
    const cut = ms("instant") / 1000;
    p.gain.gain.setValueAtTime(1, ctx.currentTime);
    p.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + cut);
    p.src.stop(ctx.currentTime + cut);
    this.done();
  }
  private done() { this.playing = null; if (ctx && effects) effects.gain.setTargetAtTime(1, ctx.currentTime, 0.12); this.onChange(false); }
}
export const voice = new Voice();
