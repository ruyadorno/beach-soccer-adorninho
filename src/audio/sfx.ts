import { Kept } from '../game/kept';
import { SOUND } from '../tuning';
import { audio, letGo } from './engine';
import { noteToFreq } from './notes';

/** Sound effects, all synthesized on the spot: square and triangle waves and a little noise. */
interface Tone {
  type?: OscillatorType;
  /** Hz at the start and, if it slides, at the end. */
  from: number;
  to?: number;
  /** Seconds after the effect starts. */
  at?: number;
  dur: number;
  gain?: number;
}

interface Hiss {
  at?: number;
  dur: number;
  gain?: number;
  /** Filter frequency at the start and end. */
  from: number;
  to?: number;
  kind?: BiquadFilterType;
}

/** What an effect is made of. Writing it down and playing it are two things, so that it can be played into a buffer. */
let parts: Array<{ tone: Tone } | { hiss: Hiss }> = [];
const tone = (t: Tone): void => void parts.push({ tone: t });
const hiss = (h: Hiss): void => void parts.push({ hiss: h });

function playTone(ctx: BaseAudioContext, out: AudioNode, t: Tone): void {
  const start = ctx.currentTime + (t.at ?? 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = t.type ?? 'square';
  osc.frequency.setValueAtTime(t.from, start);
  if (t.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, t.to), start + t.dur);
  const peak = t.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.linearRampToValueAtTime(peak, start + 0.005);
  g.gain.setValueAtTime(peak, start + t.dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, start + t.dur);
  osc.connect(g).connect(out);
  letGo(osc, g);
  osc.start(start);
  osc.stop(start + t.dur + TAIL);
}

function playHiss(ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer, h: Hiss): void {
  const start = ctx.currentTime + (h.at ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = noise;
  const f = ctx.createBiquadFilter();
  f.type = h.kind ?? 'bandpass';
  f.frequency.setValueAtTime(h.from, start);
  if (h.to !== undefined) f.frequency.exponentialRampToValueAtTime(h.to, start + h.dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(h.gain ?? 0.3, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + h.dur);
  src.connect(f).connect(g).connect(out);
  letGo(src, f, g);
  src.start(start, Math.random() * 0.5, h.dur + TAIL);
}

/** A run of notes, one after another. */
function tune(notes: string[], each: number, opts: Partial<Tone> = {}): void {
  notes.forEach((n, i) => tone({ from: noteToFreq(n), at: i * each, dur: each * 1.6, gain: 0.22, ...opts }));
}

const EFFECTS = {
  // The ball. Sand swallows most of a kick: a thud and a hiss, higher and louder the harder it is.
  // A touch comes at every step, so it is soft.
  touch: () => {
    tone({ type: 'sine', from: 190, to: 95, dur: 0.05, gain: 0.1 });
    hiss({ from: 1500, to: 600, dur: 0.05, gain: 0.05 });
  },
  pass: () => {
    tone({ type: 'sine', from: 260, to: 110, dur: 0.08, gain: 0.32 });
    hiss({ from: 2200, to: 700, dur: 0.07, gain: 0.14 });
  },
  shoot: () => {
    tone({ type: 'sine', from: 330, to: 70, dur: 0.13, gain: 0.6 });
    hiss({ from: 3400, to: 500, dur: 0.12, gain: 0.3 });
  },
  land: () => hiss({ from: 700, to: 180, dur: 0.09, gain: 0.2, kind: 'lowpass' }),
  board: () => {
    tone({ type: 'triangle', from: 210, to: 120, dur: 0.1, gain: 0.34 });
    hiss({ from: 900, to: 300, dur: 0.06, gain: 0.2 });
  },
  post: () => {
    tone({ type: 'triangle', from: 890, to: 850, dur: 0.35, gain: 0.3 });
    tone({ type: 'sine', from: 2260, to: 2200, dur: 0.25, gain: 0.12 });
  },
  net: () => hiss({ from: 4200, to: 900, dur: 0.24, gain: 0.3 }),
  splash: () => {
    hiss({ from: 3000, to: 500, dur: 0.2, gain: 0.4, kind: 'lowpass' });
    hiss({ at: 0.05, from: 1500, to: 3800, dur: 0.35, gain: 0.35 });
  },
  // People.
  steal: () => tune(['E5', 'A5'], 0.045, { gain: 0.12 }),
  slide: () => hiss({ from: 2400, to: 500, dur: 0.26, gain: 0.26 }),
  block: () => tone({ type: 'sine', from: 160, to: 60, dur: 0.1, gain: 0.5 }),
  fall: () => hiss({ from: 900, to: 140, dur: 0.2, gain: 0.4, kind: 'lowpass' }),
  // A pea whistle: two notes that beat against each other.
  whistle: () => whistle([0.32]),
  whistles: () => whistle([0.16, 0.16, 0.6]),
  // The things on the sand.
  lift: () => tone({ type: 'sine', from: 220, to: 520, dur: 0.12, gain: 0.25 }),
  drop: () => tone({ type: 'triangle', from: 1180, to: 420, dur: 0.32, gain: 0.12 }),
  power: () => tune(['C5', 'E5', 'G5', 'C6', 'E6'], 0.05, { gain: 0.16 }),
  sting: () => tune(['E5', 'Eb5', 'D5', 'C#5'], 0.07, { gain: 0.16 }),
  meteor: () => {
    tone({ type: 'sawtooth', from: 220, to: 46, dur: 0.6, gain: 0.3 });
    hiss({ from: 700, to: 3200, dur: 0.7, gain: 0.5 });
  },
  frost: () => tune(['B6', 'F#6', 'E6', 'B5'], 0.06, { type: 'triangle', gain: 0.22 }),
  burn: () => {
    tone({ type: 'square', from: 150, to: 40, dur: 0.25, gain: 0.3 });
    hiss({ from: 2600, to: 300, dur: 0.3, gain: 0.45 });
  },
  // The stand: a roar that swells and goes, and a groan.
  roar: () => {
    hiss({ from: 700, to: 1300, dur: 1.9, gain: 0.55 });
    hiss({ at: 0.05, from: 1400, to: 2200, dur: 1.5, gain: 0.3 });
    tune(['C5', 'E5', 'G5', 'C6', 'G5', 'C6'], 0.1, { gain: 0.16 });
  },
  groan: () => {
    hiss({ from: 520, to: 200, dur: 1.1, gain: 0.4 });
    tune(['G4', 'Eb4', 'C4'], 0.18, { type: 'triangle', gain: 0.2 });
  },
  ooh: () => hiss({ from: 480, to: 760, dur: 0.6, gain: 0.35 }),
  won: () => tune(['C5', 'C5', 'C5', 'E5', 'G5', 'F5', 'G5', 'C6'], 0.12),
  over: () => tune(['B4', 'G4', 'E4', 'B3'], 0.22, { type: 'triangle', gain: 0.3 }),
  save: () => {
    tone({ type: 'sine', from: 210, to: 70, dur: 0.12, gain: 0.5 });
    hiss({ from: 700, to: 1300, dur: 1.1, gain: 0.35 });
  },
  sticker: () => tune(['A5', 'C#6', 'E6', 'A6'], 0.06, { type: 'triangle', gain: 0.28 }),
  // The story: a letter as it is written, and somebody amazed.
  say: () => tone({ from: 940, dur: 0.035, gain: 0.06 }),
  wow: () => tune(['G4', 'C5', 'E5'], 0.07, { type: 'triangle', gain: 0.2 }),
  firework: () => {
    tone({ type: 'sine', from: 300, to: 1250, dur: 0.35, gain: 0.08 });
    hiss({ at: 0.36, from: 2600, to: 400, dur: 0.5, gain: 0.3 });
  },
  blip: () => tone({ from: 660, dur: 0.05, gain: 0.14 }),
  confirm: () => tune(['B5', 'E6'], 0.06, { gain: 0.18 }),
} as const;

function whistle(blows: readonly number[]): void {
  let at = 0;
  for (const dur of blows) {
    tone({ from: 2350, dur, at, gain: 0.09 });
    tone({ from: 2290, dur, at, gain: 0.09 });
    at += dur + 0.07;
  }
}

export type SfxName = keyof typeof EFFECTS;

/** Seconds a part goes on for after it has died away. */
const TAIL = 0.02;

function partsOf(name: SfxName): typeof parts {
  parts = [];
  EFFECTS[name]();
  return parts;
}

function perform(name: SfxName, ctx: BaseAudioContext, out: AudioNode, noise: AudioBuffer): void {
  for (const p of partsOf(name)) {
    if ('tone' in p) playTone(ctx, out, p.tone);
    else playHiss(ctx, out, noise, p.hiss);
  }
}

/** Plays an effect out of its parts, a handful of them for each, all made on the spot. */
export const sfxOnTheSpot = (name: SfxName): void => perform(name, audio.ctx!, audio.sfxBus!, audio.noiseBuffer());

const written = new Map<SfxName, AudioBuffer | 'writing'>();

/** Writes an effect into a buffer, once for as long as the page lives. */
function write(name: SfxName): void {
  const rate = audio.ctx!.sampleRate;
  const ends = partsOf(name).map((p) => ('tone' in p ? p.tone : p.hiss)).map((p) => (p.at ?? 0) + p.dur + TAIL);
  written.set(name, 'writing');
  try {
    const desk = new OfflineAudioContext(1, Math.ceil(Math.max(...ends) * rate), rate);
    perform(name, desk, desk.destination, audio.noiseBuffer());
    desk.startRendering().then(
      (b) => written.set(name, b),
      () => written.delete(name),
    );
  } catch {
    written.delete(name);
  }
}

/** An effect is made of its parts the first time, and is a buffer from then on: one thing to play and not ten. */
function play(name: SfxName): void {
  const b = written.get(name);
  if (b === undefined) write(name);
  if (!(b instanceof AudioBuffer)) {
    sfxOnTheSpot(name);
    return;
  }
  const src = audio.ctx!.createBufferSource();
  src.buffer = b;
  src.connect(audio.sfxBus!);
  letGo(src);
  src.start();
}

// The sound of the very first press is asked for before the browser has let the sound start, so
// it waits a moment for it.
const waiting = new Kept<SfxName>(SOUND.keep);
audio.onStart(() => {
  const name = waiting.take(performance.now());
  if (name && !audio.silent) play(name);
});

/** Plays an effect. Silent until the first tap has unlocked audio, but for the tap's own. */
export function sfx(name: SfxName): void {
  if (!audio.ready) {
    waiting.keep(name, performance.now());
    return;
  }
  if (!audio.silent) play(name);
}
