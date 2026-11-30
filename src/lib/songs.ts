import { z } from "zod";
import asuNoYozora from "@/songs/asu-no-yozora-shoukaihan/studio.json";
import asuNoYozoraInfo from "@/songs/asu-no-yozora-shoukaihan/metadata.json";
import loneliness from "@/songs/guitar-loneliness-blue-planet/studio.json";
import lonelinessInfo from "@/songs/guitar-loneliness-blue-planet/metadata.json";
import constellation from "@/songs/if-i-could-be-a-constellation/studio.json";
import constellationInfo from "@/songs/if-i-could-be-a-constellation/metadata.json";
import matasaburo from "@/songs/matasaburo/studio.json";
import matasaburoInfo from "@/songs/matasaburo/metadata.json";
import missingYou from "@/songs/officially-missing-you/studio.json";
import missingYouInfo from "@/songs/officially-missing-you/metadata.json";
import onBroadway from "@/songs/on-broadway/studio.json";
import onBroadwayInfo from "@/songs/on-broadway/metadata.json";
import payphone from "@/songs/payphone/studio.json";
import payphoneInfo from "@/songs/payphone/metadata.json";
import senbonzakura from "@/songs/senbonzakura/studio.json";
import senbonzakuraInfo from "@/songs/senbonzakura/metadata.json";
import starryNightEasy from "@/songs/starry-night/easy.json";
import starryNight from "@/songs/starry-night/studio.json";
import starryNightInfo from "@/songs/starry-night/metadata.json";
import stillIntoYou from "@/songs/still-into-you/studio.json";
import stillIntoYouInfo from "@/songs/still-into-you/metadata.json";
import kids from "@/songs/the-kids-arent-alright/studio.json";
import kidsInfo from "@/songs/the-kids-arent-alright/metadata.json";
import blackParade from "@/songs/welcome-to-the-black-parade/studio.json";
import blackParadeInfo from "@/songs/welcome-to-the-black-parade/metadata.json";
import whatYouKnow from "@/songs/what-you-know/studio.json";
import whatYouKnowInfo from "@/songs/what-you-know/metadata.json";
import type { Click, Hit } from "./audio";
import { STRING_NAMES, TUNING } from "./music";

const BAR = 16;
export const BEAT = 4;
const COUNT_IN = BAR;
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

/** The letters after a note that say how it is played: "E5~" is tied. A slide is "s", or "S" to pick the note again. */
const MARKS = {
  tie: "~",
  hammer: "h",
  slide: "sS",
  repick: "S",
  slideIn: "/",
  slideOut: ">",
  bend: "b",
  halfBend: "u",
  quarterBend: "q",
  preBend: "p",
  release: "r",
  vibrato: "v",
  palmMute: "m",
  letRing: "l",
  staccato: ".",
  harmonic: "n",
  artificial: "N",
  pinch: "P",
  tap: "t",
  fretTap: "T",
  accent: "a",
  roll: "w",
  down: "d",
  up: "U",
  tremolo: "z",
};
type Technique = keyof typeof MARKS;
export type SongNote = {
  string: number;
  fret: number | null;
  grace?: number;
  trill?: number;
  scrape?: boolean;
} & Record<Technique, boolean>;
type SongEvent = { at: number; length: number; notes: SongNote[] };
type Mark = { name: string; at: number };
const JUMPS = ["D.S. al Coda", "D.S. al Fine", "D.C. al Coda", "D.C. al Fine"] as const;
const DYNAMICS = { pp: 0.4, p: 0.55, mp: 0.75, mf: 1, f: 1.25, ff: 1.5 };
type Dynamic = { name: keyof typeof DYNAMICS; at: number };
export type Bar = {
  chords: Mark[];
  events: SongEvent[];
  key?: string;
  dynamics?: Dynamic[];
  capo?: number;
  time?: string;
  repeat?: "start" | "end" | "both";
  ending?: number;
  segno?: boolean;
  toCoda?: boolean;
  coda?: boolean;
  fine?: boolean;
  jump?: (typeof JUMPS)[number];
};
/** `bars` as printed; `played` in playing order, repeats and jumps unrolled, sharing the same Bar objects. */
type Part = { name: string; bars: Bar[]; played: Bar[] };
/** A run of printed bars to practise, counted from 0, both ends included. */
export type Section = { from: number; to: number };
export type Song = {
  slug: string;
  version: string;
  title: string;
  artist: string;
  source?: string;
  url?: string;
  bpm: number;
  style?: string;
  key: string;
  capo?: number;
  tempos?: { bar: number; bpm: number }[];
  parts: Part[];
};

const isDynamic = (mark: Mark): mark is Dynamic => Object.hasOwn(DYNAMICS, mark.name);

const sixteenths = (s: string) => {
  const [a, b = 1] = s.split("/").map(Number);
  return a / b;
};

const NOTE = new RegExp(
  String.raw`^([EADGBe])(?:\((\d+)\))?(\d+|x)(?:-(\d+))?([${Object.values(MARKS)
    .join("")
    .replace(/[\\\]^-]/g, "\\$&")}]*)$`,
);
const techniques = (marks = "") =>
  Object.fromEntries(
    Object.entries(MARKS).map(([name, letters]) => [name, [...letters].some((l) => marks.includes(l))]),
  ) as Record<Technique, boolean>;
const ACCENT = 1.4;
// How far each string of a rolled chord sounds after the one below it, in sixteenths.
const ROLL = 1 / 4;
// A downstroke sounds each string this many seconds after the one below it, an upstroke the one above it.
const STRUM = 0.012;
// An upstroke usually catches fewer strings, less firmly.
const UPSTROKE = 0.85;
const HARMONICS: Record<number, number> = { 3: 31, 4: 28, 5: 24, 7: 19, 9: 28, 12: 12, 16: 28, 19: 19, 24: 24 };
// shortcut: a pinched harmonic sounds an octave and a fifth up here; the real overtone depends on where the thumb catches the string.
const PINCH = 19;
// A trill alternates its two frets every 32nd note.
const TRILL = 1 / 2;
// Tremolo picking strikes the string again every 32nd note.
const TREMOLO = 1 / 2;

/** How far a bend goes, in semitones: a whole step unless marked half or quarter. */
export const bendAmount = (n: SongNote) => (n.halfBend ? 1 : n.quarterBend ? 0.5 : n.bend || n.preBend ? 2 : 0);

function parseNotes(notes: string, src: string): SongNote[] {
  if (notes === "r") return [];
  if (notes === "ps") return [{ string: 0, fret: null, scrape: true, ...techniques() }];
  return notes.split("+").map((n) => {
    const m = n.match(NOTE);
    if (!m) throw new Error(`Bad note "${n}" in "${src}"`);
    const [, string, grace, fret, trill, mk] = m;
    return {
      string: STRING_NAMES.indexOf(string),
      fret: fret === "x" ? null : Number(fret),
      ...(grace && { grace: Number(grace) }),
      ...(trill && { trill: Number(trill) }),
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
  (n.fret === null
    ? (chord.find((c) => c.fret !== null)?.fret ?? 5)
    : n.harmonic
      ? HARMONICS[n.fret]
      : n.fret + (n.artificial ? 12 : n.pinch ? PINCH : 0));

const meter = (bar: Bar) => (bar.time ?? "4/4").split("/").map(Number);

function barLength(bar: Bar) {
  const [count, unit] = meter(bar);
  return (count * BAR) / unit;
}

/** The metronome's beat, in sixteenths: a dotted quarter in 6/8, 9/8 and 12/8, else the signature's note. */
function beatLength(bar: Bar) {
  const [count, unit] = meter(bar);
  return unit === 8 && count > 3 && count % 3 === 0 ? 6 : BAR / unit;
}

/** Where each bar starts, in sixteenths, followed by where the last one ends. */
export function barStarts(bars: Bar[]) {
  const starts = [0];
  for (const bar of bars) starts.push(starts[starts.length - 1] + barLength(bar));
  return starts;
}

/** When a section plays, in sixteenths: from where its first bar first plays to where its last bar next ends. Nothing
 * for bars that the part lacks. */
export function sectionSpan({ bars, played }: Pick<Part, "bars" | "played">, { from, to }: Section) {
  const first = played.indexOf(bars[from]);
  const last = played.indexOf(bars[to], first);
  if (first < 0 || last < 0) return null;
  const starts = barStarts(played);
  return { start: starts[first], end: starts[last + 1] };
}

export function timeline(bars: Bar[]) {
  const starts = barStarts(bars);
  return bars.flatMap((bar, b) => bar.events.map((event) => ({ event, bar: b, start: starts[b] + event.at })));
}

export function songHits(bars: Bar[], from: number, sixteenth: number): Hit[] {
  const hits: Hit[] = [];
  const starts = barStarts(bars);
  const dynamics = bars.flatMap((bar, b) =>
    (bar.dynamics ?? []).map((d) => ({ start: starts[b] + d.at, level: DYNAMICS[d.name] })),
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
      // Slides, hammer-ons and pull-offs move a string that still rings; after a rest or a mute they're struck.
      const sounding = prev && !prev.muted && prev.at + (prev.length ?? 0) >= at - 1e-6;
      const legato = n.hammer || n.fretTap;
      const glide = ((n.slide && !n.repick) || legato) && sounding && n.grace === undefined;
      if (prev && (n.tie || n.release || glide)) {
        prev.length = at + length - prev.at;
        const midi = noteMidi(n, event.notes, capo);
        if (!n.tie) (prev.glides ??= []).push({ at: at - prev.at, midi, ...(legato && !n.slide && { step: true }) });
        if (n.slideOut) prev.slideOut = true;
        continue;
      }
      if (n.scrape) {
        hits.push(loud({ midi: TUNING[0], at, length, scrape: true }));
        continue;
      }
      const before = (m: SongNote) => (event.notes.some((o) => o.up) ? m.string > n.string : m.string < n.string);
      const strummed = event.notes.some((m) => m.roll || m.down || m.up);
      const spread = event.notes.some((m) => m.roll) ? ROLL * sixteenth : STRUM;
      const late = strummed ? event.notes.filter(before).length * spread : 0;
      const played = n.staccato ? length / 2 : length;
      const hit: Hit = { midi: noteMidi(n, event.notes, capo), at: at + late, length: played - late };
      if (n.fret === null) hit.muted = true;
      if (legato) hit.gain = 0.6;
      if (n.accent) hit.gain = (hit.gain ?? 1) * ACCENT;
      if (event.notes.length > 1 && event.notes.some((m) => m.up)) hit.gain = (hit.gain ?? 1) * UPSTROKE;
      if (n.slide && prev) hit.from = prev.midi;
      else if (n.slideIn || n.slide) hit.from = hit.midi - 4;
      if (n.preBend) hit.midi += bendAmount(n);
      else if (bendAmount(n)) hit.bend = bendAmount(n);
      if (n.trill !== undefined && n.fret !== null) {
        const [a, b] = [hit.midi, hit.midi + n.trill - n.fret];
        hit.glides = [];
        for (let t = TRILL * sixteenth, i = 1; t < played - 1e-6; t += TRILL * sixteenth, i++)
          hit.glides.push({ at: t, midi: i % 2 ? b : a, step: true });
      }
      if (n.slideOut) hit.slideOut = true;
      if (n.harmonic || n.artificial || n.pinch) hit.harmonic = true;
      if (n.vibrato) hit.vibrato = true;
      if (n.palmMute) hit.palmMute = true;
      if (n.grace !== undefined) {
        const g = Math.min(sixteenth, length / 2);
        hits.push(loud({ midi: TUNING[n.string] + capo + n.grace, at, length: g }));
        Object.assign(hit, { at: at + g, length: length - g, gain: 0.6 });
      }
      const h = loud(hit);
      hits.push(h);
      // A tie, slide or let ring that follows holds the last stroke.
      let end = h;
      if (n.tremolo) {
        const stroke = TREMOLO * sixteenth;
        const start = h.at;
        const stop = start + (h.length ?? 0);
        // shortcut: a bend on a tremolo note bends again on every stroke, hold it across them if a song needs both.
        for (let t = start + stroke; t < stop - 1e-6; t += stroke)
          hits.push((end = { ...h, at: t, length: Math.min(stroke, stop - t), from: undefined }));
        h.length = Math.min(stroke, stop - start);
      }
      last[n.string] = end;
      delete ringing[n.string];
      if (n.letRing) ringing[n.string] = end;
    }
    ringing.forEach((h) => (h.length = at + length - h.at));
  }
  return hits.filter((h) => h.at >= 0);
}

/** The slowest and fastest tempo the song reaches. */
export function bpmRange({ bpm, tempos = [] }: Song) {
  const all = [bpm, ...tempos.map((t) => t.bpm)];
  return [Math.min(...all), Math.max(...all)] as const;
}

export function tempoRange(song: Song) {
  const [low, high] = bpmRange(song);
  return low === high ? `${low} bpm` : `${low}–${high} bpm`;
}

export const secondsPerSixteenth = (bpm: number, speed: number) => 60 / bpm / 4 / speed;

export const countInFrom = (from: number) => Math.ceil(from / BEAT) * BEAT - COUNT_IN;

// Song time is counted in sixteenths of the opening tempo, so one seconds-per-sixteenth covers every tempo change.
function stretches({ bpm, tempos = [], parts: [{ bars, played }] }: Song) {
  const starts = barStarts(played);
  // A tempo change takes effect where its printed bar first plays.
  return tempos.map((t) => ({ at: starts[played.indexOf(bars[t.bar - 1])], scale: bpm / t.bpm }));
}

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

/** The notes and the clicks from `from` on, up to `until`: a note that starts at `until` or later is left out. */
export function schedule(song: Song, from: number, sixteenth: number, countIn: boolean, until = Infinity) {
  const bars = song.parts[0].played;
  const starts = barStarts(bars);
  const beats = bars.flatMap((bar, b) =>
    Array.from({ length: barLength(bar) / beatLength(bar) }, (_, i) => starts[b] + i * beatLength(bar)),
  );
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
  const hits = song.parts.flatMap((p, part) =>
    songHits(p.played, from, 1)
      .filter((h) => from + h.at < until - 1e-6)
      .map((h) => ({ ...timed(h), part })),
  );
  // shortcut: the count-in is four quarter notes in every time signature, count the first bar's beats if that confuses.
  const clicks: Click[] = countIn ? [0, 1, 2, 3].map((i) => ({ at: i * BEAT * countSixteenth, accent: i === 0 })) : [];
  for (const b of beats.filter((b) => b >= from && b < until))
    clicks.push({ at: lead + after(b), accent: starts.includes(b), bus: "metronome" });
  return { hits, clicks, lead };
}

const CAPO = z.number().int().min(0).max(24);
const KEY = z.string().regex(/^[A-G][b#]?m?$/, "a key like A, Bb or F#m");
const TIME = z.string().regex(/^([1-9]|1[0-9])\/(1|2|4|8|16)$/, "a time signature like 3/4 or 6/8");

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const BarSource = z.strictObject({
  notes: z.string(),
  repeat: z.enum(["start", "end", "both"]).optional(),
  ending: z.number().int().min(1).max(9).optional(),
  segno: z.literal(true).optional(),
  toCoda: z.literal(true).optional(),
  coda: z.literal(true).optional(),
  fine: z.literal(true).optional(),
  jump: z.enum(JUMPS).optional(),
  chords: z.string().optional(),
  key: KEY.optional(),
  comment: z.string().optional(),
  dynamics: z.string().optional(),
  capo: CAPO.optional(),
  time: TIME.optional(),
});
type BarSource = z.infer<typeof BarSource>;
const BarEntry = z.union([z.string(), BarSource]);
type BarEntry = z.infer<typeof BarEntry>;

const SongFile = z.strictObject({
  slug: z.string().regex(SLUG, "kebab-case, the same as the folder name"),
  version: z.string().regex(SLUG, "kebab-case, the same as the file name").default("studio"),
  title: z.string().min(1),
  artist: z.string().min(1),
  source: z.string().optional(),
  url: z.url().optional(),
  bpm: z.number().positive(),
  style: z.string().optional(),
  key: KEY,
  capo: CAPO.optional(),
  time: TIME.optional(),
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

function barProblems(bar: Bar, dynamics: Mark[]) {
  const { events, chords, capo = 0 } = bar;
  const length = barLength(bar);
  const problems: string[] = [];
  const total = Math.round(events.reduce((sum, e) => sum + e.length, 0) * 1000) / 1000;
  if (total !== length) problems.push(`adds up to ${total} sixteenths, not ${length}`);
  const odd = events.find((e) => !DRAWABLE.includes(e.length));
  if (odd) problems.push(`has a note ${odd.length} sixteenths long, which the score can't draw`);
  if (!tripletsInThrees(events)) problems.push("has triplets not in threes");
  for (const c of [...chords, ...dynamics])
    if (!(c.at >= 0 && c.at < length)) problems.push(`places ${c.name} outside the bar`);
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

/** The order the printed bars play in: repeats taken, endings chosen, D.S./D.C. jumps followed once. */
export function playOrder(bars: Bar[]): number[] {
  const order: number[] = [];
  const opens = (bar: Bar) => bar.repeat === "start" || bar.repeat === "both";
  const closes = (bar: Bar) => bar.repeat === "end" || bar.repeat === "both";
  /** The last ending of the run of ending bars that holds bar i. */
  const lastEnding = (i: number) => {
    let last = 0;
    for (let j = i; bars[j]?.ending; j++) last = Math.max(last, bars[j].ending ?? 0);
    return last;
  };
  let [from, pass, jump] = [0, 1, undefined as Bar["jump"]];
  for (let i = 0; i < bars.length; i++) {
    const bar = bars[i];
    if ((opens(bar) && i !== from) || (!bar.ending && bars[i - 1]?.ending)) [from, pass] = [i, 1];
    // After a jump, repeats are played once and only the last ending.
    if (bar.ending && bar.ending !== (jump ? lastEnding(i) : pass)) continue;
    order.push(i);
    if (jump?.endsWith("Fine") && bar.fine) break;
    if (jump?.endsWith("Coda") && bar.toCoda) {
      i = bars.findIndex((b) => b.coda) - 1;
      if (i < -1) break; // no coda: navigationProblems reports it
      continue;
    }
    if (closes(bar) && !jump) {
      if (pass < 2 || (bar.ending ?? 0) < lastEnding(i)) {
        pass++;
        i = from - 1;
        continue;
      }
      [from, pass] = [i + 1, 1];
    }
    if (bar.jump && !jump) {
      jump = bar.jump;
      [from, pass] = [0, 1];
      i = (jump.startsWith("D.S.") ? bars.findIndex((b) => b.segno) : 0) - 1;
      if (i < -1) break; // no segno: navigationProblems reports it
    }
  }
  return order;
}

function navigationProblems(bars: Bar[]) {
  const jump = bars.find((b) => b.jump)?.jump;
  const has = (mark: "segno" | "toCoda" | "coda" | "fine") => bars.some((b) => b[mark]);
  const problems: string[] = [];
  if (bars.filter((b) => b.jump).length > 1) problems.push("has more than one D.S./D.C. jump");
  if (jump?.startsWith("D.S.") && !has("segno")) problems.push(`has "${jump}" but no bar with "segno"`);
  if (jump?.endsWith("Coda") && !(has("toCoda") && has("coda")))
    problems.push(`has "${jump}" but not both a "toCoda" bar and a "coda" bar`);
  if (jump?.endsWith("Fine") && !has("fine")) problems.push(`has "${jump}" but no bar with "fine"`);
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
      let time = file.time ?? "4/4";
      return {
        name,
        bars: expand(bars, ["parts", p, "bars"]).map((source, b): Bar => {
          const where = ["parts", p, "bars"];
          capo = source.capo ?? capo;
          time = source.time ?? time;
          const { repeat, ending, segno, toCoda, coda, fine, jump } = source;
          try {
            const marks = parseMarks(source.dynamics ?? "");
            const bar: Bar = {
              chords: parseMarks(source.chords ?? ""),
              events: parseBar(source.notes),
              ...(source.key && { key: source.key }),
              ...(source.dynamics && { dynamics: marks.filter(isDynamic) }),
              ...(capo > 0 && { capo }),
              ...(time !== "4/4" && { time }),
              repeat,
              ending,
              segno,
              toCoda,
              coda,
              fine,
              jump,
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
    for (const [p, { name, bars }] of parts.entries())
      for (const problem of navigationProblems(bars)) fail(["parts", p, "bars"], `${name} ${problem}`);
    const orders = parts.map((p) => playOrder(p.bars));
    const played = parts.map((p, i) => ({ ...p, played: orders[i].map((b) => p.bars[b]) }));
    if (parts.some((p) => p.bars.length !== parts[0].bars.length)) {
      fail(
        ["parts"],
        `parts play side by side, so need the same number of bars: ${parts.map((p) => `${p.name} ${p.bars.length}`).join(", ")}`,
      );
    } else if (parts.some((p) => p.bars.some((bar, b) => bar.time !== parts[0].bars[b].time))) {
      fail(["parts"], "parts play side by side, so each bar needs the same time signature in all of them");
    } else if (orders.some((o) => o.join() !== orders[0].join())) {
      fail(["parts"], "parts play side by side, so need the same repeats, endings and jumps");
    }
    file.tempos?.forEach(({ bar }, i, all) => {
      if (bar > (parts[0]?.bars.length ?? 0) || bar <= (all[i - 1]?.bar ?? 1))
        fail(["tempos", i, "bar"], `tempo changes need rising bar numbers inside the song, not ${bar}`);
    });
    const { slug, version, title, artist, source, url, bpm, style, key, capo, tempos } = file;
    return { slug, version, title, artist, source, url, bpm, style, key, capo, tempos, parts: played };
  }).parse(json);

// What a song's versions share, from its metadata.json. A version file may override all but the title and artist.
const Metadata = z.strictObject({
  ...SongFile.pick({ source: true, url: true, bpm: true, style: true, key: true, capo: true, time: true }).partial()
    .shape,
  ...SongFile.pick({ title: true, artist: true }).shape,
});

/** Loads a song folder: `versions` maps each file name to its contents, the default version first. */
export function loadVersions(slug: string, metadata: unknown, versions: Record<string, object>): Song[] {
  const shared = Metadata.parse(metadata);
  return Object.entries(versions).map(([version, file]) => {
    const taken = ["slug", "version", "title", "artist"].filter((field) => field in file);
    if (taken.length) throw new Error(`${slug}/${version}.json can't set ${taken.join(", ")}`);
    return loadSong({ ...shared, ...file, slug, version });
  });
}

const LIBRARY = [
  loadVersions("asu-no-yozora-shoukaihan", asuNoYozoraInfo, { studio: asuNoYozora }),
  loadVersions("guitar-loneliness-blue-planet", lonelinessInfo, { studio: loneliness }),
  loadVersions("if-i-could-be-a-constellation", constellationInfo, { studio: constellation }),
  loadVersions("matasaburo", matasaburoInfo, { studio: matasaburo }),
  loadVersions("officially-missing-you", missingYouInfo, { studio: missingYou }),
  loadVersions("on-broadway", onBroadwayInfo, { studio: onBroadway }),
  loadVersions("payphone", payphoneInfo, { studio: payphone }),
  loadVersions("senbonzakura", senbonzakuraInfo, { studio: senbonzakura }),
  loadVersions("starry-night", starryNightInfo, { studio: starryNight, easy: starryNightEasy }),
  loadVersions("still-into-you", stillIntoYouInfo, { studio: stillIntoYou }),
  loadVersions("the-kids-arent-alright", kidsInfo, { studio: kids }),
  loadVersions("welcome-to-the-black-parade", blackParadeInfo, { studio: blackParade }),
  loadVersions("what-you-know", whatYouKnowInfo, { studio: whatYouKnow }),
];

/** One entry per song: its default version. */
export const SONGS: Song[] = LIBRARY.map(([song]) => song);

export const versionsOf = (slug: string): Song[] => LIBRARY.find(([song]) => song.slug === slug) ?? [];

/** A version of a song by name; with no name, its default version. */
export const songVersion = (slug: string, version?: string) =>
  version ? versionsOf(slug).find((s) => s.version === version) : versionsOf(slug)[0];

/** The order of the songs index. */
export const byTitle = (a: Song, b: Song) => a.title.localeCompare(b.title);

export function findSongs(query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return SONGS.filter((s) => words.every((w) => `${s.title} ${s.artist} ${s.source ?? ""}`.toLowerCase().includes(w)));
}
