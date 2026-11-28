import { z } from "zod";
import loneliness from "@/songs/guitar-loneliness-blue-planet.json";
import matasaburo from "@/songs/matasaburo.json";
import onBroadway from "@/songs/on-broadway.json";
import stillIntoYou from "@/songs/still-into-you.json";
import blackParade from "@/songs/welcome-to-the-black-parade.json";
import whatYouKnow from "@/songs/what-you-know.json";
import type { Click, Hit } from "./audio";
import { STRING_NAMES, TUNING } from "./music";

export const BAR = 16;
export const BEAT = 4;
export const COUNT_IN = BAR;
export const TRIPLET = 4 / 3;
export const NOTE_VALUES: Record<number, string> = {
  1: "16",
  2: "8",
  3: "8d",
  4: "q",
  6: "qd",
  8: "h",
  12: "hd",
  16: "w",
  [TRIPLET]: "8",
};

export type SongNote = {
  string: number;
  fret: number | null;
  grace?: number;
  tie: boolean;
  hammer: boolean;
  slide: boolean;
  slideIn: boolean;
  slideOut: boolean;
  bend: boolean;
  halfBend: boolean;
  release: boolean;
  vibrato: boolean;
  palmMute: boolean;
  letRing: boolean;
  staccato: boolean;
  harmonic: boolean;
  scrape?: boolean;
};
export type SongEvent = { at: number; length: number; notes: SongNote[] };
export type Mark = { name: string; at: number };
export const DYNAMICS = { pp: 0.4, p: 0.55, mp: 0.75, mf: 1, f: 1.25, ff: 1.5 };
export type Dynamic = { name: keyof typeof DYNAMICS; at: number };
export type Bar = { chords: Mark[]; events: SongEvent[]; key?: string; dynamics?: Dynamic[]; capo?: number };
export type Part = { name: string; bars: Bar[] };
export type Tempo = { bar: number; bpm: number };
export type Song = {
  slug: string;
  title: string;
  artist: string;
  source?: string;
  url?: string;
  bpm: number;
  style?: string;
  key: string;
  capo?: number;
  tempos?: Tempo[];
  parts: Part[];
};

const isDynamic = (mark: Mark): mark is Dynamic => Object.hasOwn(DYNAMICS, mark.name);

const sixteenths = (s: string) => {
  const [a, b = 1] = s.split("/").map(Number);
  return a / b;
};

const NOTE = /^([EADGBe])(?:\((\d+)\))?(\d+|x)([~hs/>burvm.nl]*)$/;
const techniques = (m = "") => ({
  tie: m.includes("~"),
  hammer: m.includes("h"),
  slide: m.includes("s"),
  slideIn: m.includes("/"),
  slideOut: m.includes(">"),
  bend: m.includes("b"),
  halfBend: m.includes("u"),
  release: m.includes("r"),
  vibrato: m.includes("v"),
  palmMute: m.includes("m"),
  letRing: m.includes("l"),
  staccato: m.includes("."),
  harmonic: m.includes("n"),
});
const HARMONICS: Record<number, number> = { 3: 31, 4: 28, 5: 24, 7: 19, 9: 28, 12: 12, 16: 28, 19: 19, 24: 24 };

function parseNotes(notes: string, src: string): SongNote[] {
  if (notes === "r") return [];
  if (notes === "ps") return [{ string: 0, fret: null, scrape: true, ...techniques() }];
  return notes.split("+").map((n) => {
    const m = n.match(NOTE);
    if (!m) throw new Error(`Bad note "${n}" in "${src}"`);
    const [, string, grace, fret, mk] = m;
    return {
      string: STRING_NAMES.indexOf(string),
      fret: fret === "x" ? null : Number(fret),
      ...(grace && { grace: Number(grace) }),
      ...techniques(mk),
    };
  });
}

export function parseBar(src: string): SongEvent[] {
  let at = 0;
  return src
    .trim()
    .split(/\s+/)
    .flatMap((token) => {
      const [notes, timing] = token.split(":");
      if (!timing) throw new Error(`Bad event "${token}" in "${src}": no duration`);
      const [dur, times = "1"] = timing.split("*");
      return Array.from({ length: Number(times) }, () => {
        const event = { at, length: sixteenths(dur), notes: parseNotes(notes, src) };
        at += event.length;
        return event;
      });
    });
}

export const parseMarks = (src: string): Mark[] =>
  src
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const [name, at = "0"] = token.split("@");
      return { name, at: sixteenths(at) };
    });

export const noteMidi = (n: SongNote, chord: SongNote[], capo = 0) =>
  TUNING[n.string] +
  capo +
  (n.harmonic && n.fret !== null ? HARMONICS[n.fret] : (n.fret ?? chord.find((c) => c.fret !== null)?.fret ?? 5));

export const timeline = (bars: Bar[]) =>
  bars.flatMap((bar, b) => bar.events.map((event) => ({ event, bar: b, start: b * BAR + event.at })));

export function songHits(bars: Bar[], from: number, sixteenth: number): Hit[] {
  const hits: Hit[] = [];
  const dynamics = bars.flatMap((bar, b) =>
    (bar.dynamics ?? []).map((d) => ({ start: b * BAR + d.at, level: DYNAMICS[d.name] })),
  );
  const last: Hit[] = [];
  const ringing: Hit[] = []; // by string
  for (const { event, start, bar } of timeline(bars)) {
    const capo = bars[bar].capo ?? 0;
    const at = (start - from) * sixteenth;
    const length = event.length * sixteenth;
    const level = dynamics.findLast((d) => d.start <= start + 1e-6)?.level;
    const loud = (hit: Hit) => (level === undefined ? hit : { ...hit, gain: (hit.gain ?? 1) * level });
    if (!event.notes.some((n) => n.letRing)) ringing.length = 0;
    for (const n of event.notes) {
      const prev = last[n.string];
      const glide = n.slide && !prev?.muted && n.grace === undefined;
      if (prev && (n.tie || n.release || glide)) {
        prev.length = at + length - prev.at;
        if (!n.tie) (prev.glides ??= []).push({ at: at - prev.at, midi: noteMidi(n, event.notes, capo) });
        if (n.slideOut) prev.slideOut = true;
        continue;
      }
      if (n.scrape) {
        hits.push(loud({ midi: TUNING[0], at, length, scrape: true }));
        continue;
      }
      const hit: Hit = { midi: noteMidi(n, event.notes, capo), at, length: n.staccato ? length / 2 : length };
      if (n.fret === null) hit.muted = true;
      if (n.hammer) hit.gain = 0.6;
      if (n.slide && prev) hit.from = prev.midi;
      else if (n.slideIn || n.slide) hit.from = hit.midi - 4;
      if (n.bend || n.halfBend) hit.bend = n.bend ? 2 : 1;
      if (n.slideOut) hit.slideOut = true;
      if (n.harmonic) hit.harmonic = true;
      if (n.vibrato) hit.vibrato = true;
      if (n.palmMute) hit.palmMute = true;
      if (n.grace !== undefined) {
        const g = Math.min(sixteenth, length / 2);
        hits.push(loud({ midi: TUNING[n.string] + capo + n.grace, at, length: g }));
        Object.assign(hit, { at: at + g, length: length - g, gain: 0.6 });
      }
      const h = loud(hit);
      hits.push(h);
      last[n.string] = h;
      delete ringing[n.string];
      if (n.letRing) ringing[n.string] = h;
    }
    ringing.forEach((h) => (h.length = at + length - h.at));
  }
  return hits.filter((h) => h.at >= 0);
}

export function tempoRange({ bpm, tempos = [] }: Song) {
  const all = [bpm, ...tempos.map((t) => t.bpm)];
  const [low, high] = [Math.min(...all), Math.max(...all)];
  return low === high ? `${low} bpm` : `${low}–${high} bpm`;
}

export const secondsPerSixteenth = (bpm: number, speed: number) => 60 / bpm / 4 / speed;

export const countInFrom = (from: number) => Math.ceil(from / BEAT) * BEAT - COUNT_IN;

// Song time is counted in sixteenths of the opening tempo, so one seconds-per-sixteenth covers every tempo change.
const stretches = ({ bpm, tempos = [] }: Song) => tempos.map((t) => ({ at: (t.bar - 1) * BAR, scale: bpm / t.bpm }));

export const tempoScale = (song: Song, pos: number) => stretches(song).findLast((s) => s.at <= pos)?.scale ?? 1;

export function warp(song: Song, pos: number) {
  let [at, time, scale] = [0, 0, 1];
  for (const next of stretches(song)) {
    if (next.at >= pos) break;
    time += (next.at - at) * scale;
    ({ at, scale } = next);
  }
  return time + (pos - at) * scale;
}

export function unwarp(song: Song, time: number) {
  let [at, passed, scale] = [0, 0, 1];
  for (const next of stretches(song)) {
    const reached = passed + (next.at - at) * scale;
    if (reached >= time) break;
    passed = reached;
    ({ at, scale } = next);
  }
  return at + (time - passed) / scale;
}

export function schedule(song: Song, from: number, sixteenth: number, countIn: boolean) {
  const end = song.parts[0].bars.length * BAR;
  const firstBeat = Math.ceil(from / BEAT) * BEAT;
  const countSixteenth = tempoScale(song, from) * sixteenth;
  const lead = countIn ? (from - countInFrom(from)) * countSixteenth : 0;
  const after = (pos: number) => (warp(song, pos) - warp(song, from)) * sixteenth;
  const timed = ({ at, length = 0, glides, ...hit }: Hit): Hit => {
    const start = after(from + at);
    const since = (offset: number) => after(from + at + offset) - start;
    return {
      ...hit,
      at: lead + start,
      length: since(length),
      ...(glides && { glides: glides.map((g) => ({ ...g, at: since(g.at) })) }),
    };
  };
  const hits = song.parts.flatMap((p, part) => songHits(p.bars, from, 1).map((h) => ({ ...timed(h), part })));
  const clicks: Click[] = countIn ? [0, 1, 2, 3].map((i) => ({ at: i * BEAT * countSixteenth, accent: i === 0 })) : [];
  for (let b = firstBeat; b < end; b += BEAT)
    clicks.push({ at: lead + after(b), accent: b % BAR === 0, bus: "metronome" });
  return { hits, clicks, lead };
}

const CAPO = z.number().int().min(0).max(24);
const KEY = z.string().regex(/^[A-G][b#]?m?$/, "a key like A, Bb or F#m");

const BarSource = z.strictObject({
  notes: z.string(),
  chords: z.string().optional(),
  key: KEY.optional(),
  comment: z.string().optional(),
  dynamics: z.string().optional(),
  capo: CAPO.optional(),
});
type BarSource = z.infer<typeof BarSource>;
const BarEntry = z.union([z.string(), BarSource]);
type BarEntry = z.infer<typeof BarEntry>;

export const SongFile = z.strictObject({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "kebab-case, the same as the file name"),
  title: z.string().min(1),
  artist: z.string().min(1),
  source: z.string().optional(),
  url: z.url().optional(),
  bpm: z.number().positive(),
  style: z.string().optional(),
  key: KEY,
  capo: CAPO.optional(),
  comment: z.string().optional(),
  tempos: z.array(z.strictObject({ bar: z.number().int().min(2), bpm: z.number().positive() })).optional(),
  phrases: z.record(z.string().regex(/^[\w-]+$/), z.union([z.string(), z.array(BarEntry)])).default({}),
  parts: z.array(z.strictObject({ name: z.string().min(1), bars: z.array(BarEntry).min(1) })).min(1),
});

const REF = /^@([\w-]+)(?:\*(\d+))?$/;
const DRAWABLE = Object.keys(NOTE_VALUES).map(Number);

function tripletsInThrees(events: SongEvent[]) {
  for (let k = 0; k < events.length; k++) {
    if (events[k].length !== TRIPLET) continue;
    if (!events.slice(k, k + 3).every((e) => e.length === TRIPLET) || k + 3 > events.length) return false;
    k += 2;
  }
  return true;
}

function barProblems({ events, chords, capo = 0 }: Bar, dynamics: Mark[]) {
  const problems: string[] = [];
  const total = Math.round(events.reduce((sum, e) => sum + e.length, 0) * 1000) / 1000;
  if (total !== BAR) problems.push(`adds up to ${total} sixteenths, not ${BAR}`);
  const odd = events.find((e) => !DRAWABLE.includes(e.length));
  if (odd) problems.push(`has a note ${odd.length} sixteenths long, which the score can't draw`);
  if (!tripletsInThrees(events)) problems.push("has triplets not in threes");
  for (const c of [...chords, ...dynamics])
    if (!(c.at >= 0 && c.at < BAR)) problems.push(`places ${c.name} outside the bar`);
  for (const d of dynamics)
    if (!isDynamic(d)) problems.push(`has dynamic "${d.name}", not one of ${Object.keys(DYNAMICS).join(" ")}`);
  for (const n of events.flatMap((e) => e.notes)) {
    if (n.fret !== null && n.fret + capo > 24)
      problems.push(`has fret ${n.fret}${capo ? ` above a capo at ${capo}` : ""}`);
    if (n.harmonic && (n.fret === null || !(n.fret in HARMONICS)))
      problems.push(`has a harmonic at fret ${n.fret}, not one of ${Object.keys(HARMONICS).join(" ")}`);
  }
  return problems;
}

export const loadSong = (json: unknown): Song =>
  SongFile.transform((file, ctx): Song => {
    const fail = (path: PropertyKey[], message: string): [] => {
      ctx.addIssue({ code: "custom", path, message });
      return [];
    };
    const expand = (entries: BarEntry[], path: PropertyKey[], seen: string[] = []): BarSource[] =>
      entries.flatMap((entry, i) => {
        const bare = typeof entry === "string";
        const bar = bare ? { notes: entry } : entry;
        const ref = bar.notes.match(REF);
        if (!ref) return [bar];
        const [, name, times] = ref;
        const at = bare ? [...path, i] : [...path, i, "notes"];
        const phrase = file.phrases[name];
        if (phrase === undefined) return fail(at, `no phrase "${name}"`);
        if (!bare && (typeof phrase !== "string" || times))
          return fail(at, `"${bar.notes}" must name a one-bar phrase, without *N`);
        if (seen.includes(name)) return fail(at, `phrase "${name}" includes itself`);
        const bars =
          typeof phrase === "string" ? [{ ...bar, notes: phrase }] : expand(phrase, ["phrases", name], [...seen, name]);
        return Array.from({ length: Number(times ?? 1) }, () => bars).flat();
      });

    const parts = file.parts.map(({ name, bars }, p) => {
      let capo = file.capo ?? 0;
      return {
        name,
        bars: expand(bars, ["parts", p, "bars"]).map((source, b): Bar => {
          const where = ["parts", p, "bars"];
          capo = source.capo ?? capo;
          try {
            const marks = parseMarks(source.dynamics ?? "");
            const bar: Bar = {
              chords: parseMarks(source.chords ?? ""),
              events: parseBar(source.notes),
              ...(source.key && { key: source.key }),
              ...(source.dynamics && { dynamics: marks.filter(isDynamic) }),
              ...(capo > 0 && { capo }),
            };
            for (const problem of barProblems(bar, marks))
              fail(where, `${name} bar ${b + 1} ${problem}: "${source.notes}"`);
            return bar;
          } catch (e) {
            fail(where, `${name} bar ${b + 1}: ${e instanceof Error ? e.message : String(e)}`);
            return { chords: [], events: [] };
          }
        }),
      };
    });
    if (parts.some((p) => p.bars.length !== parts[0].bars.length)) {
      fail(
        ["parts"],
        `parts play side by side, so need the same number of bars: ${parts.map((p) => `${p.name} ${p.bars.length}`).join(", ")}`,
      );
    }
    file.tempos?.forEach(({ bar }, i, all) => {
      if (bar > (parts[0]?.bars.length ?? 0) || bar <= (all[i - 1]?.bar ?? 1))
        fail(["tempos", i, "bar"], `tempo changes need rising bar numbers inside the song, not ${bar}`);
    });
    const { slug, title, artist, source, url, bpm, style, key, capo, tempos } = file;
    return { slug, title, artist, source, url, bpm, style, key, capo, tempos, parts };
  }).parse(json);

export const SONGS: Song[] = [loneliness, matasaburo, onBroadway, stillIntoYou, blackParade, whatYouKnow].map(loadSong);

export function findSongs(query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return SONGS.filter((s) => words.every((w) => `${s.title} ${s.artist} ${s.source ?? ""}`.toLowerCase().includes(w)));
}
