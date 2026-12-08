import { afterAll, beforeEach, expect, spyOn, test } from "bun:test";
import { playClicks, playHits, setVolume, stopAll, stopClicks, strum } from "./audio";

type Automation = [kind: string, value: number, time: number];

class FakeParam {
  events: Automation[] = [];
  constructor(public value = 0) {}
  add(event: Automation) {
    // As a browser does.
    if (event[2] < 0) throw new RangeError(`${event[0]} at ${event[2]}`);
    this.events.push(event);
  }
  setValueAtTime(v: number, t: number) {
    this.add(["set", v, t]);
  }
  linearRampToValueAtTime(v: number, t: number) {
    this.add(["linear", v, t]);
  }
  exponentialRampToValueAtTime(v: number, t: number) {
    this.add(["exp", v, t]);
  }
  timeConstants: number[] = [];
  setTargetAtTime(v: number, t: number, timeConstant: number) {
    this.timeConstants.push(timeConstant);
    this.add(["target", v, t]);
  }
}

const nodes: FakeNode[] = [];

class FakeNode {
  outputs: (FakeNode | FakeParam)[] = [];
  constructor() {
    nodes.push(this);
  }
  connect<T extends FakeNode | FakeParam>(dest: T) {
    this.outputs.push(dest);
    return dest;
  }
}

class FakeGain extends FakeNode {
  gain: FakeParam;
  constructor(_ctx: FakeContext, { gain = 1 } = {}) {
    super();
    this.gain = new FakeParam(gain);
  }
}

class FakeSource extends FakeNode {
  startedAt?: number;
  stoppedAt?: number;
  start(t: number) {
    this.startedAt = t;
  }
  stop(t: number) {
    this.stoppedAt = t;
  }
}

class FakeBufferSource extends FakeSource {
  buffer: FakeBuffer;
  playbackRate: FakeParam;
  detune = new FakeParam();
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  constructor(_ctx: FakeContext, { buffer, playbackRate = 1 }: { buffer: FakeBuffer; playbackRate?: number }) {
    super();
    this.buffer = buffer;
    this.playbackRate = new FakeParam(playbackRate);
  }
}

class FakeOscillator extends FakeSource {
  frequency: FakeParam;
  detune = new FakeParam();
  constructor(_ctx: FakeContext, { frequency = 440 } = {}) {
    super();
    this.frequency = new FakeParam(frequency);
  }
}

class FakeFilter extends FakeNode {
  frequency: FakeParam;
  constructor(_ctx: FakeContext, { frequency = 350 } = {}) {
    super();
    this.frequency = new FakeParam(frequency);
  }
}

class FakeBuffer {
  sampleRate = 100;
  numberOfChannels = 1;
  data: Float32Array;
  constructor(public length: number) {
    this.data = new Float32Array(length);
  }
  get duration() {
    return this.length / this.sampleRate;
  }
  getChannelData() {
    return this.data;
  }
  copyToChannel(source: Float32Array) {
    this.data.set(source);
  }
}

class FakeContext {
  static last: FakeContext | undefined;
  constructor() {
    FakeContext.last = this;
  }
  currentTime = 10;
  state = "suspended";
  resumed = 0;
  resume() {
    this.resumed++;
    this.state = "running";
    return Promise.resolve();
  }
  sampleRate = 100;
  destination = new FakeNode();
  createBuffer(_channels: number, length: number) {
    return new FakeBuffer(length);
  }
  decodeAudioData() {
    return Promise.resolve(new FakeBuffer(400));
  }
}

class FakeCompressor extends FakeNode {}
class FakeWaveShaper extends FakeNode {}

const fakes = {
  AudioContext: FakeContext,
  GainNode: FakeGain,
  AudioBufferSourceNode: FakeBufferSource,
  OscillatorNode: FakeOscillator,
  BiquadFilterNode: FakeFilter,
  DynamicsCompressorNode: FakeCompressor,
  WaveShaperNode: FakeWaveShaper,
};
const originals = Object.fromEntries(Object.keys(fakes).map((name) => [name, Reflect.get(globalThis, name)]));
Object.assign(globalThis, fakes);
afterAll(() => Object.assign(globalThis, originals));

const fetched: string[] = [];
let respond = (url: string) => Promise.resolve(new Response(url));
beforeEach(() => {
  nodes.length = 0;
  fetched.length = 0;
  respond = (url) => Promise.resolve(new Response(url));
  const fakeFetch = async (input: RequestInfo | URL) => {
    const url = String(input);
    fetched.push(url);
    return respond(url);
  };
  spyOn(globalThis, "fetch").mockImplementation(Object.assign(fakeFetch, { preconnect: () => {} }));
});

const sampled = () =>
  nodes.filter((n): n is FakeBufferSource => n instanceof FakeBufferSource && n.buffer.length === 400);
const deferred = () => {
  let resolve = () => {};
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

test("strums each note from the nearest sample, low to high, repitching it", async () => {
  const t0 = await strum([30, 52, 95]);
  expect(t0).toBeCloseTo(10.03);
  expect(fetched).toEqual(["/samples/guitar/Db2.mp3", "/samples/guitar/Eb3.mp3", "/samples/guitar/C6.mp3"]);
  const notes = sampled();
  expect(notes.map((n) => n.startedAt)).toEqual([10.03, 10.065, 10.1].map((t) => expect.closeTo(t, 6)));
  expect(notes.map((n) => n.playbackRate.events[0][1])).toEqual(
    [2 ** (-7 / 12), 2 ** (1 / 12), 2 ** (11 / 12)].map((r) => expect.closeTo(r, 6)),
  );
});

test("stopping while samples load means the stale run schedules nothing and spares the next one", async () => {
  const gate = deferred();
  respond = async (url) => {
    await gate.promise;
    return new Response(url);
  };
  const stale = playHits([{ midi: 60, at: 0, length: 1 }]);
  stopAll();
  const next = playHits([{ midi: 60, at: 0, length: 1 }]);
  gate.resolve();
  expect(await stale).toBeNull();
  expect(await next).toBeCloseTo(10.03);
  const [note] = sampled();
  expect(sampled()).toHaveLength(1);
  expect(note.stoppedAt).toBeCloseTo(10.03 + 1 + 0.4);
});

test("a failed download rejects, and the next play fetches the sample again", async () => {
  respond = () => Promise.reject(new Error("offline"));
  await expect(playHits([{ midi: 66, at: 0 }])).rejects.toThrow("offline");
  respond = (url) => Promise.resolve(new Response(url));
  expect(await playHits([{ midi: 66, at: 0 }])).toBeCloseTo(10.03);
  expect(fetched).toEqual(["/samples/guitar/Gb4.mp3", "/samples/guitar/Gb4.mp3"]);
});

test("a sample plays from its pick, without the silence the MP3 decodes with", async () => {
  const decode = spyOn(FakeContext.prototype, "decodeAudioData").mockImplementation(() => {
    // At 1000 Hz, the 2 ms kept before the pick are 2 frames.
    const buffer = Object.assign(new FakeBuffer(4000), { sampleRate: 1000 });
    buffer.data.fill(0.5, 5);
    return Promise.resolve(buffer);
  });
  try {
    await strum([78]);
  } finally {
    decode.mockRestore();
  }
  const note = nodes.find((n): n is FakeBufferSource => n instanceof FakeBufferSource);
  expect(note?.buffer.length).toBe(3997);
});

test("a note longer than its sample loops the end of it, and fades on from where the loop starts", async () => {
  await strum([64]);
  const [note] = sampled();
  // The silent fake sample lines up the same anywhere: the loop ends at the first end it tries, 20 ms early.
  expect([note.loop, note.loopStart, note.loopEnd]).toEqual([true, 2.25, 3.73]);
  const gain = note.outputs[0] as FakeGain;
  const sustain = gain.outputs[0] as FakeGain;
  // Its string does not fade in the fake sample, so the note fades at the slowest rate, 0.5 a second at the pitch of
  // the sample. Eb4 plays E4 a semitone faster.
  const speed = 2 ** (1 / 12);
  expect(sustain.gain.events[0]).toEqual(["target", 0, expect.closeTo(10.03 + 2.25 / speed, 6)]);
  expect(sustain.gain.timeConstants[0]).toBeCloseTo(1 / (0.5 * speed), 6);
  // The gain of the note keeps only its release, and Stop fades that gain: the slow fade of the loop cannot take
  // their place.
  expect(gain.gain.events).toEqual([["target", 0, expect.closeTo(14.03, 6)]]);
});

test("a note gets to its loop as its bends and slides play the sample faster or slower", async () => {
  await playHits([
    { midi: 64, at: 0, length: 6, bend: 2 },
    {
      midi: 64,
      at: 0,
      length: 6,
      bend: 2,
      glides: [
        { at: 0.5, midi: 66 },
        { at: 1, midi: 62 },
      ],
    },
    { midi: 64, at: 0, length: 6, glides: [{ at: 3, midi: 69 }] },
  ]);
  const loopStarts = sampled().map((n) => ((n.outputs[0] as FakeGain).outputs[0] as FakeGain).gain.events[0][2]);
  // The speed of a note against its Eb4 sample, a number of semitones up.
  const speed = (semitones: number) => 2 ** (semitones / 12);
  expect(loopStarts).toEqual(
    [
      // E4 for 0.2 s while it bends, then F#4.
      10.03 + 0.2 + (2.25 - 0.2 * speed(1)) / speed(3),
      // E4 for 0.2 s, F#4 to 1 s, then D4.
      10.03 + 1 + (2.25 - 0.2 * speed(1) - 0.8 * speed(3)) / speed(-1),
      // E4 up to the loop: the slide comes after it.
      10.03 + 2.25 / speed(1),
    ].map((t) => expect.closeTo(t, 6)),
  );
});

test("the loop of a fading string is level, has no seam, and fades the note at the rate the string faded", async () => {
  const decode = spyOn(FakeContext.prototype, "decodeAudioData").mockImplementation(() => {
    const buffer = Object.assign(new FakeBuffer(4000), { sampleRate: 1000 });
    buffer.data.forEach((_, i) => {
      buffer.data[i] = Math.exp(-2 * (i / 1000)) * Math.sin(2 * Math.PI * 50 * (i / 1000));
    });
    return Promise.resolve(buffer);
  });
  try {
    await strum([72]);
  } finally {
    decode.mockRestore();
  }
  const note = nodes.find((n): n is FakeBufferSource => n instanceof FakeBufferSource) as FakeBufferSource;
  const x = note.buffer.data;
  const [from, end] = [note.loopStart * 1000, Math.round(note.loopEnd * 1000)];
  const level = (i: number) => Math.max(...x.subarray(i, i + 20).map(Math.abs));
  // Level from its start to the crossfade, the last 100 ms, and in the middle of the crossfade.
  expect([level(end - 120), level(end - 60)].map((l) => l / level(from))).toEqual(
    [1, 1].map((r) => expect.closeTo(r, 1)),
  );
  // At the seam the wave steps no more than it does between two samples next to it.
  const step = Math.max(...[1, 2, 3, 4, 5].map((k) => Math.abs(x[from + k] - x[from + k - 1])));
  expect(Math.abs(x[from] - x[end - 1])).toBeLessThanOrEqual(step * 1.1);
  // The string fades by a factor of e in 0.5 s, and C5 plays at the pitch of its sample.
  const sustain = (note.outputs[0] as FakeGain).outputs[0] as FakeGain;
  expect(sustain.gain.timeConstants[0]).toBeCloseTo(0.5, 2);
});

test("song parts play through their own buses into the amp, at the squared volume, and the metronome skips the amp", async () => {
  setVolume(0.5, 3);
  const t0 = await playHits([{ midi: 64, at: 0, part: 3 }]);
  playClicks([{ at: 0, accent: true, bus: "metronome" }], t0 ?? 0);
  // A note feeds its gain, then the gain of its loop, then the bus. A click feeds its gain, then the bus.
  const after = (node: FakeNode, steps: number): FakeNode =>
    steps ? after(node.outputs[0] as FakeNode, steps - 1) : node;
  const part = after(sampled()[0], 3) as FakeGain;
  const metronome = after(nodes.find((n) => n instanceof FakeOscillator) as FakeNode, 2) as FakeGain;
  expect([part.gain.value, metronome.gain.value]).toEqual([0.25, 1]);
  expect((part.outputs[0] as FakeNode).outputs[0]).toBeInstanceOf(FakeWaveShaper);
  expect(metronome.outputs[0]).toBeInstanceOf(FakeCompressor);

  setVolume(0, "metronome");
  expect(metronome.gain.events.at(-1)).toEqual(["target", 0, 10]);
});

test("muted notes scratch and scrapes rasp instead of ringing the sample", async () => {
  await playHits([
    { midi: 50, at: 0, muted: true },
    { midi: 40, at: 1, length: 2, scrape: true },
  ]);
  const sources = nodes.filter((n): n is FakeSource => n instanceof FakeSource);
  expect(sources.map((s) => [s.constructor.name, s.startedAt, s.stoppedAt])).toEqual([
    ["FakeBufferSource", 10.03, expect.closeTo(10.09, 6)],
    ["FakeBufferSource", 10.03, expect.closeTo(10.12, 6)],
    ["FakeBufferSource", 10.03, expect.closeTo(10.16, 6)],
    ["FakeBufferSource", 11.03, expect.closeTo(13.33, 6)],
    ["FakeOscillator", 11.03, expect.closeTo(13.33, 6)],
  ]);
});

test("a stroke partway into a note picks up its pitch curve where it has got to", async () => {
  await playHits([{ midi: 64, at: 1, length: 0.5, bend: 2, into: 0.1, vibratoFrom: 0 }]);
  const [note] = sampled();
  expect(note.startedAt).toBeCloseTo(11.03);
  // The bend starts 0.04 s and ends 0.2 s after the note, which started 0.1 s before this stroke.
  expect(note.playbackRate.events.map(([kind, , t]) => [kind, t])).toEqual(
    [
      ["set", 10.93],
      ["set", 10.97],
      ["linear", 11.13],
    ].map(([kind, t]) => [kind, expect.closeTo(t as number, 6)]),
  );
  const lfo = nodes.find((n): n is FakeOscillator => n instanceof FakeOscillator);
  expect(lfo?.startedAt).toBeCloseTo(11.08);
});

test("the last stroke of a tremolo slides off within itself, and a note that started before the clock's 0 plays", async () => {
  await playHits([{ midi: 64, at: 0, length: 0.1, into: 0.5, slideOff: "down" }]);
  const [last] = sampled();
  expect(last.playbackRate.events.at(-2)?.[2]).toBeCloseTo(10.03);
  // The clock is at 10: this stroke comes 20 s into its note.
  await playHits([{ midi: 64, at: 0, length: 0.5, bend: 2, into: 20 }]);
  expect(
    sampled()
      .at(-1)
      ?.playbackRate.events.map(([kind, , t]) => [kind, t]),
  ).toEqual([
    ["set", 0],
    ["set", 0],
    ["linear", 0],
  ]);
});

test("the nodes of a note are made a few seconds before it, a batch each second, until a stop", async () => {
  const timers: (() => void)[] = [];
  const timeout = spyOn(globalThis, "setTimeout").mockImplementation(((f: () => void) => {
    timers.push(f);
    return 0;
  }) as unknown as typeof setTimeout);
  try {
    const t0 = await playHits([0, 5, 10, 20].map((at) => ({ midi: 64, at })));
    playClicks(
      [0, 10].map((at) => ({ at, accent: false })),
      t0 ?? 0,
    );
    const oscillators = () => nodes.filter((n) => n instanceof FakeOscillator).length;
    expect([sampled().length, oscillators()]).toEqual([2, 1]);
    const context = FakeContext.last as FakeContext;
    context.currentTime = 15;
    for (const f of timers.splice(0)) f();
    expect([sampled().length, oscillators()]).toEqual([3, 2]);
    stopAll();
    context.currentTime = 30;
    for (const f of timers.splice(0)) f();
    expect(sampled()).toHaveLength(3);
    expect(timers).toHaveLength(0);
  } finally {
    timeout.mockRestore();
    (FakeContext.last as FakeContext).currentTime = 10;
  }
});

test("a batch that comes late leaves out the notes that are over", async () => {
  const timers: (() => void)[] = [];
  const timeout = spyOn(globalThis, "setTimeout").mockImplementation(((f: () => void) => {
    timers.push(f);
    return 0;
  }) as unknown as typeof setTimeout);
  try {
    await playHits([0, 8, 9, 30].map((at) => ({ midi: 64, at, length: at === 9 ? 12 : 1 })));
    const context = FakeContext.last as FakeContext;
    // The page was held up for 20 s: the note at 8 is over, the long one at 9 still sounds.
    context.currentTime = 30;
    timers.shift()?.();
    expect(sampled().map((n) => n.startedAt)).toEqual([10.03, 19.03].map((t) => expect.closeTo(t, 6)));
  } finally {
    timeout.mockRestore();
    stopAll();
    (FakeContext.last as FakeContext).currentTime = 10;
  }
});

test("playing resumes audio that the system suspended", async () => {
  await strum([52]);
  expect(FakeContext.last?.state).toBe("running");
  const resumed = FakeContext.last?.resumed ?? 0;
  await strum([52]);
  expect(FakeContext.last?.resumed).toBe(resumed);
});

test("clicks play apart from the notes: new notes leave them, and stopClicks stops those still to come", async () => {
  const context = FakeContext.last as FakeContext;
  const clicks = () => nodes.filter((n): n is FakeOscillator => n instanceof FakeOscillator);
  playClicks(
    [0.5, 1].map((at) => ({ at, accent: false })),
    context.currentTime,
  );
  // New notes fade the notes before them, not the clicks.
  await playHits([{ midi: 64, at: 0 }]);
  expect(clicks().map((c) => [c.startedAt, c.stoppedAt])).toEqual([
    [10.5, 10.58],
    [11, 11.08],
  ]);
  // At 10.6 s the first click has sounded: only the second stops, before it starts, so it never sounds.
  context.currentTime = 10.6;
  stopClicks();
  expect(clicks().map((c) => c.stoppedAt)).toEqual([10.58, 10.6]);
  context.currentTime = 10;
});

test("a click a little late plays at once, and one that is over is left out", () => {
  const context = FakeContext.last as FakeContext;
  playClicks(
    [-0.5, -0.05, 0.2].map((at) => ({ at, accent: false })),
    context.currentTime,
  );
  expect(nodes.filter((n) => n instanceof FakeOscillator).map((c) => (c as FakeOscillator).startedAt)).toEqual([
    10, 10.2,
  ]);
});
