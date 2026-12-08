const SAMPLES = [37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 69, 72, 75, 78, 81, 84];
const SAMPLE_GAIN = 2;
const FILTERED_SAMPLE_GAIN = 3;
const DRIVE = 3;
const AMP_GAIN = 0.7;
const SCRATCH_GAIN = 0.08;
const DEAD_STRING_GAIN = 2.6;
const DEAD_BODY_GAIN = 0.15;
const VIBRATO_CENTS = 30;
const LOOP_FROM = 2.25;
const LOOP_TO = 3.75;
const XFADE_SECONDS = 0.1;
const PHASE_SEARCH_SECONDS = 0.02;
const MIN_LOOP_DECAY = 0.5;
const AMP_INPUT_GAIN = 0.3;

type Bus = number | "metronome";

export type Hit = {
  midi: number;
  at: number;
  length?: number;
  gain?: number;
  from?: number;
  glides?: { at: number; midi: number; step?: boolean }[];
  bend?: number;
  slideOff?: "down" | "up";
  vibratoFrom?: number;
  sinceNoteStart?: number;
  harmonic?: boolean;
  muted?: boolean;
  palmMute?: boolean;
  scrape?: boolean;
  part?: number;
};
export type Click = { at: number; accent: boolean; bus?: Bus };

type Engine = { ctx: AudioContext; out: AudioNode; amp: AudioNode };
type Voice = { src: AudioScheduledSourceNode; gain: GainNode };

let engine: Engine | undefined;
let generation = 0;
let playing: Voice[] = [];
let clickRun = 0;
let clicking: { src: OscillatorNode; start: number }[] = [];
let noise: AudioBuffer | undefined;
const buses = new Map<Bus, GainNode>();
const levels = new Map<Bus, number>();
const buffers = new Map<number, Promise<AudioBuffer>>();
const loops = new WeakMap<AudioBuffer, { end: number; decay: number }>();

const sampleMidi = (midi: number) => SAMPLES.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
const rate = (pitch: number, sample: number) => 2 ** ((pitch - sample) / 12);

function getEngine(): Engine {
  if (!engine) {
    const ctx = new AudioContext();
    const out = new DynamicsCompressorNode(ctx, { threshold: -10, knee: 6, ratio: 12, attack: 0.003, release: 0.25 });
    out.connect(ctx.destination);
    const curve = Float32Array.from({ length: 1024 }, (_, i) => Math.tanh(DRIVE * (i / 511.5 - 1)) / Math.tanh(DRIVE));
    const amp = new GainNode(ctx, { gain: AMP_INPUT_GAIN });
    amp
      .connect(new WaveShaperNode(ctx, { curve, oversample: "4x" }))
      .connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: 5000, Q: 0.7 }))
      .connect(new GainNode(ctx, { gain: AMP_GAIN }))
      .connect(out);
    engine = { ctx, out, amp };
  }
  return engine;
}

function noiseBuffer(ctx: AudioContext) {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate / 10, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

function trimmed(ctx: AudioContext, buffer: AudioBuffer) {
  const x = buffer.getChannelData(0);
  const peak = x.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  const first = x.findIndex((v) => Math.abs(v) > peak / 10) - Math.round(0.002 * buffer.sampleRate);
  if (first <= 0) return buffer;
  const out = ctx.createBuffer(buffer.numberOfChannels, buffer.length - first, buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) out.copyToChannel(buffer.getChannelData(c).subarray(first), c);
  return out;
}

function loopable(buffer: AudioBuffer) {
  const sr = buffer.sampleRate;
  const [from, latest, fade, search] = [LOOP_FROM, LOOP_TO, XFADE_SECONDS, PHASE_SEARCH_SECONDS].map((t) =>
    Math.round(t * sr),
  );
  const x0 = buffer.getChannelData(0);
  let [end, best] = [latest, -Infinity];
  for (let e = latest - search; e <= latest; e++) {
    let [dot, norm] = [0, 1e-12];
    for (let i = 0; i < search; i++) {
      dot += x0[e - search + i] * x0[from - search + i];
      norm += x0[e - search + i] ** 2;
    }
    if (dot / Math.sqrt(norm) > best) [best, end] = [dot / Math.sqrt(norm), e];
  }
  const rms = (i: number) => Math.sqrt(x0.subarray(i, i + fade).reduce((sum, v) => sum + v * v, 0) / fade) || 1e-9;
  const decay = Math.log(rms(from) / rms(end - fade)) / ((end - fade - from) / sr);
  loops.set(buffer, { end: end / sr, decay: Math.max(MIN_LOOP_DECAY, decay) });
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const x = buffer.getChannelData(c);
    for (let i = from; i < end; i++) x[i] *= Math.exp((decay * (i - from)) / sr);
    for (let i = 0; i < fade; i++) {
      const before = x[from - fade + i] * Math.exp((decay * (i - fade)) / sr);
      x[end - fade + i] += (before - x[end - fade + i]) * (i / fade);
    }
  }
  return buffer;
}

const NOTE_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

function load(ctx: AudioContext, midi: number) {
  const m = sampleMidi(midi);
  let buffer = buffers.get(m);
  if (!buffer) {
    buffer = fetch(`/samples/guitar/${NOTE_NAMES[m % 12]}${Math.floor(m / 12) - 1}.mp3`)
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((b) => loopable(trimmed(ctx, b)));
    buffer.catch(() => buffers.delete(m));
    buffers.set(m, buffer);
  }
  return buffer;
}

function bus({ ctx, out, amp }: Engine, id: Bus) {
  let node = buses.get(id);
  if (!node) {
    node = new GainNode(ctx, { gain: (levels.get(id) ?? 1) ** 2 });
    node.connect(id === "metronome" ? out : amp);
    buses.set(id, node);
  }
  return node;
}

function deadNote(ctx: AudioContext, buffer: AudioBuffer, midi: number, start: number, level: number, dest: AudioNode) {
  const scratch = new AudioBufferSourceNode(ctx, { buffer: noiseBuffer(ctx) });
  const scratchGain = new GainNode(ctx, { gain: 0 });
  scratchGain.gain.setValueAtTime(SCRATCH_GAIN * level, start);
  scratchGain.gain.exponentialRampToValueAtTime(0.001, start + 0.05);
  scratch
    .connect(new BiquadFilterNode(ctx, { type: "bandpass", frequency: 2500, Q: 0.5 }))
    .connect(scratchGain)
    .connect(dest);
  scratch.start(start);
  scratch.stop(start + 0.06);

  const string = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate(midi, sampleMidi(midi)) });
  const damp = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 2000, Q: 0.7 });
  damp.frequency.setValueAtTime(2000, start);
  damp.frequency.exponentialRampToValueAtTime(900, start + 0.06);
  const stringGain = new GainNode(ctx, { gain: 0 });
  stringGain.gain.setValueAtTime(0, start);
  stringGain.gain.linearRampToValueAtTime(DEAD_STRING_GAIN * level, start + 0.002);
  stringGain.gain.exponentialRampToValueAtTime(0.001, start + 0.08);
  string
    .connect(new BiquadFilterNode(ctx, { type: "highpass", frequency: 250, Q: 0.7 }))
    .connect(damp)
    .connect(stringGain)
    .connect(dest);
  string.start(start);
  string.stop(start + 0.09);

  const body = new AudioBufferSourceNode(ctx, { buffer: noiseBuffer(ctx), loop: true });
  const bodyGain = new GainNode(ctx, { gain: 0 });
  bodyGain.gain.setValueAtTime(0, start);
  bodyGain.gain.linearRampToValueAtTime(DEAD_BODY_GAIN * level, start + 0.006);
  bodyGain.gain.setTargetAtTime(0, start + 0.022, 0.018);
  body
    .connect(new BiquadFilterNode(ctx, { type: "highpass", frequency: 400, Q: 0.7 }))
    .connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: 1600, Q: 0.7 }))
    .connect(bodyGain)
    .connect(dest);
  body.start(start);
  body.stop(start + 0.13);
  playing.push({ src: scratch, gain: scratchGain }, { src: string, gain: stringGain }, { src: body, gain: bodyGain });
}

function pickScrape(ctx: AudioContext, start: number, length: number, level: number, dest: AudioNode) {
  const end = start + length;
  const src = new AudioBufferSourceNode(ctx, { buffer: noiseBuffer(ctx), loop: true });
  const band = new BiquadFilterNode(ctx, { type: "bandpass", frequency: 4000, Q: 3 });
  band.frequency.setValueAtTime(4000, start);
  band.frequency.exponentialRampToValueAtTime(500, end);
  const gain = new GainNode(ctx, { gain: 0 });
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(1.2 * level, start + 0.05);
  gain.gain.setTargetAtTime(0, end - 0.1, 0.05);
  const ratchet = new OscillatorNode(ctx, { type: "square", frequency: 70 });
  ratchet.frequency.exponentialRampToValueAtTime(25, end);
  const depth = new GainNode(ctx, { gain: 0.4 * level });
  ratchet.connect(depth).connect(gain.gain);
  src.connect(band).connect(gain).connect(dest);
  src.start(start);
  src.stop(end + 0.3);
  ratchet.start(start);
  ratchet.stop(end + 0.3);
  playing.push({ src, gain }, { src: ratchet, gain: depth });
}

function loopEntry(steps: [number, number][], start: number, sample: number) {
  let [time, played, speed] = [start, 0, rate(steps[0][1], sample)];
  for (const [at, pitch] of steps) {
    if (at > time) {
      if (played + (at - time) * speed >= LOOP_FROM) break;
      played += (at - time) * speed;
      time = at;
    }
    speed = rate(pitch, sample);
  }
  return { at: time + (LOOP_FROM - played) / speed, speed };
}

function ringNote(ctx: AudioContext, buffer: AudioBuffer, hit: Hit, start: number, dest: AudioNode) {
  const { midi, length, gain: level = 1, from, glides = [], bend, slideOff, vibratoFrom, harmonic, palmMute } = hit;
  const noteStart = start - (hit.sinceNoteStart ?? 0);
  const since = (offset: number) => Math.max(0, noteStart + offset);
  const sample = sampleMidi(midi);
  const src = new AudioBufferSourceNode(ctx, { buffer });
  const gain = new GainNode(ctx, { gain: SAMPLE_GAIN * level });
  if (palmMute) {
    const damp = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 3000, Q: 1.2 });
    damp.frequency.setValueAtTime(3000, start);
    damp.frequency.exponentialRampToValueAtTime(500, start + 0.06);
    src.connect(damp).connect(gain);
    gain.gain.value = FILTERED_SAMPLE_GAIN * level;
    gain.gain.setTargetAtTime(0, start + 0.02, 0.12);
  } else if (harmonic) {
    const overtone = 440 * 2 ** ((midi - 69) / 12);
    src.connect(new BiquadFilterNode(ctx, { type: "lowpass", frequency: overtone * 1.5, Q: 0.7 })).connect(gain);
    gain.gain.value = FILTERED_SAMPLE_GAIN * level;
  } else src.connect(gain);
  const sustain = new GainNode(ctx);
  gain.connect(sustain).connect(dest);

  const end = start + (length ?? 4);
  const pitchAt = src.playbackRate;
  pitchAt.setValueAtTime(rate(from ?? midi, sample), since(0));
  if (from !== undefined) pitchAt.exponentialRampToValueAtTime(rate(midi, sample), since(0.08));
  let pitch = midi;
  let settled = since(from === undefined ? 0 : 0.08);
  const steps: [number, number][] = [
    [since(0), from ?? midi],
    [settled, midi],
  ];
  if (bend) {
    pitchAt.setValueAtTime(rate(midi, sample), since(0.04));
    pitch = midi + bend;
    settled = since(0.2);
    pitchAt.linearRampToValueAtTime(rate(pitch, sample), settled);
    steps.push([settled, pitch]);
  }
  for (const glide of glides) {
    const arrive = since(glide.at);
    if (glide.step) {
      pitch = glide.midi;
      settled = arrive;
      pitchAt.setValueAtTime(rate(pitch, sample), arrive);
      steps.push([arrive, pitch]);
      continue;
    }
    pitchAt.setValueAtTime(rate(pitch, sample), Math.max(settled, arrive - Math.min(0.05, (arrive - settled) / 4)));
    pitch = glide.midi;
    settled = arrive;
    pitchAt.exponentialRampToValueAtTime(rate(pitch, sample), settled);
    steps.push([arrive, pitch]);
  }
  if (slideOff) {
    pitchAt.setValueAtTime(rate(pitch, sample), Math.max(start, (settled + end) / 2));
    pitchAt.exponentialRampToValueAtTime(rate(pitch + (slideOff === "up" ? 5 : -7), sample), end);
  }
  if (vibratoFrom !== undefined) {
    const lfo = new OscillatorNode(ctx, { frequency: 5.5 });
    const depth = new GainNode(ctx, { gain: VIBRATO_CENTS });
    lfo.connect(depth).connect(src.detune);
    lfo.start(Math.max(start, since(vibratoFrom + 0.15)));
    lfo.stop(end);
    playing.push({ src: lfo, gain: depth });
  }
  src.loop = true;
  src.loopStart = LOOP_FROM;
  const loop = loops.get(buffer) ?? { end: LOOP_TO, decay: 1 };
  src.loopEnd = loop.end;
  const entry = loopEntry(steps, start, sample);
  sustain.gain.setTargetAtTime(0, entry.at, 1 / (loop.decay * entry.speed));
  src.start(start);
  gain.gain.setTargetAtTime(0, end, length ? 0.05 : 0.5);
  src.stop(end + (length ? 0.4 : 3));
  playing.push({ src, gain });
}

function click(ctx: AudioContext, start: number, accent: boolean, dest: AudioNode) {
  const src = new OscillatorNode(ctx, { frequency: accent ? 1600 : 1100 });
  const gain = new GainNode(ctx, { gain: 0 });
  gain.gain.setValueAtTime(0.6, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + 0.06);
  src.connect(gain).connect(dest);
  src.start(start);
  src.stop(start + 0.08);
  clicking.push({ src, start });
}

function fadeOut() {
  if (!engine) return;
  const now = engine.ctx.currentTime;
  for (const { src, gain } of playing) {
    gain.gain.setTargetAtTime(0, now, 0.03);
    src.stop(now + 0.2);
  }
  playing = [];
}

export function setVolume(level: number, id: Bus) {
  levels.set(id, level);
  const node = buses.get(id);
  if (engine && node) node.gain.setTargetAtTime(level ** 2, engine.ctx.currentTime, 0.02);
}

export function stopAll() {
  generation++;
  fadeOut();
  stopClicks();
}

export function stopClicks() {
  clickRun++;
  if (!engine) return;
  const now = engine.ctx.currentTime;
  for (const { src, start } of clicking) if (start > now) src.stop(now);
  clicking = [];
}

export async function preload(midis: number[]) {
  const { ctx } = getEngine();
  for (const midi of new Set(midis.map(sampleMidi))) {
    await new Promise((next) => setTimeout(next));
    void load(ctx, midi);
  }
}

export const audioTime = () => engine?.ctx.currentTime ?? 0;

export function heardTime() {
  if (!engine) return 0;
  const { ctx } = engine;
  const { contextTime, performanceTime } = ctx.getOutputTimestamp?.() ?? {};
  if (!contextTime || !performanceTime) return ctx.currentTime;
  return Math.min(ctx.currentTime, contextTime + (performance.now() - performanceTime) / 1000);
}

const AHEAD_SECONDS = 6;
const BATCH_SECONDS = 1;

export async function playHits(hits: Hit[]): Promise<number | null> {
  const run = ++generation;
  const current = getEngine();
  const { ctx, amp } = current;
  resumeAudio();
  const route = (id: Bus | undefined) => (id === undefined ? amp : bus(current, id));
  let loaded: AudioBuffer[];
  try {
    loaded = await Promise.all(hits.map((h) => load(ctx, h.midi)));
  } catch (error) {
    if (run !== generation) return null;
    throw error;
  }
  if (run !== generation) return null;
  fadeOut();
  const t0 = ctx.currentTime + 0.03;
  const notes = hits.map((hit, i) => ({ hit, buffer: loaded[i] })).sort((a, b) => a.hit.at - b.hit.at);
  let n = 0;
  const batch = () => {
    if (run !== generation) return;
    const until = ctx.currentTime - t0 + AHEAD_SECONDS;
    for (; n < notes.length && notes[n].hit.at < until; n++) {
      const { hit, buffer } = notes[n];
      const start = t0 + hit.at;
      if (start + (hit.length ?? 0) < ctx.currentTime) continue;
      const dest = route(hit.part);
      if (hit.muted) deadNote(ctx, buffer, hit.midi, start, hit.gain ?? 1, dest);
      else if (hit.scrape) pickScrape(ctx, start, hit.length ?? 1, hit.gain ?? 1, dest);
      else ringNote(ctx, buffer, hit, start, dest);
    }
    if (n < notes.length) setTimeout(batch, BATCH_SECONDS * 1000);
  };
  batch();
  return t0;
}

export function resumeAudio() {
  const { ctx } = getEngine();
  if (ctx.state !== "running") void ctx.resume();
}

const MAX_LATE_SECONDS = 0.1;

export function playClicks(clicks: Click[], t0: number) {
  stopClicks();
  const run = clickRun;
  const current = getEngine();
  const { ctx, out } = current;
  const beats = clicks.toSorted((a, b) => a.at - b.at);
  let c = 0;
  const batch = () => {
    if (run !== clickRun) return;
    const now = ctx.currentTime;
    clicking = clicking.filter((k) => k.start > now - 1);
    for (; c < beats.length && t0 + beats[c].at < now + AHEAD_SECONDS; c++) {
      const { at, accent, bus: id } = beats[c];
      if (t0 + at < now - MAX_LATE_SECONDS) continue;
      click(ctx, Math.max(t0 + at, now), accent, id === undefined ? out : bus(current, id));
    }
    if (c < beats.length) setTimeout(batch, BATCH_SECONDS * 1000);
  };
  batch();
}

export const strum = (midis: number[]) => playHits(midis.map((midi, i) => ({ midi, at: i * 0.035 })));
