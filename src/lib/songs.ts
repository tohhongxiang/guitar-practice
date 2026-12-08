import { z } from "zod";
import type { Click, Hit } from "./audio";
import { STRING_NAMES, TUNING } from "./tuning";

const BAR = 16;
const BEAT = 4;
const TRIPLET = 4 / 3;
/** Triplet eighths and triplet quarters. Each comes in threes of one length. */
export const TRIPLETS = [TRIPLET, TRIPLET * 2];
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
  [TRIPLET * 2]: "q",
};

/** The letters after a note that say how it is played: "E5~" is tied. A slide is "s", or "S" to pick the note again. */
const MARKS = {
  tie: "~",
  shown: "=",
  hammer: "h",
  slide: "sS",
  repick: "S",
  slideIn: "/",
  slideOut: ">",
  slideUp: "<",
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
  graceSlide?: boolean;
  trill?: number;
  /** Where an artificial or pinched harmonic touches the string: a fret above the fretted one, printed `AH 16`. */
  touch?: number;
  scrape?: boolean;
} & Record<Technique, boolean>;
/** A slash is a beat of rhythm with no pitch (an improvised solo): drawn, silent. */
type SongEvent = { at: number; length: number; notes: SongNote[]; slash?: "struck" | "tied" };
type Mark = { name: string; at: number };
const JUMPS = ["D.S. al Coda", "D.S. al Fine", "D.C. al Coda", "D.C. al Fine"] as const;
const DYNAMICS = { pp: 0.4, p: 0.55, mp: 0.75, mf: 1, f: 1.25, ff: 1.5 };
type Dynamic = { name: keyof typeof DYNAMICS; at: number };
/** A word or a syllable sung at a time in a bar. `joined`: a syllable that the next one finishes, printed with a hyphen
 * between the two. */
type Lyric = { text: string; at: number; joined: boolean };
export type Bar = {
  chords: Mark[];
  /** The words sung in the bar: a line for each verse, the first on top. */
  lyrics?: Lyric[][];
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
  /** A double barline at the end of the bar. A section letter on the next bar draws one too. */
  barline?: "double";
  /** A section letter, boxed over the bar. */
  section?: string;
  /** An instruction printed over the bar. */
  text?: string;
  /** An instruction printed between the staves, over the tab. */
  tabText?: string;
  /** On a bar that ends a repeat: how often the repeated bars play, if not twice. */
  times?: number;
  /** A short or unnumbered first bar. */
  pickup?: boolean;
  /** Printed as the one-bar repeat sign; its notes are those of the bar before. */
  simile?: boolean;
};
/** `bars` as printed; `played` in playing order, repeats and jumps unrolled, sharing the same Bar objects. */
type Part = { name: string; bars: Bar[]; played: Bar[] };
/** A run of printed bars to practise, counted from 0, both ends included. */
export type Section = { from: number; to: number };
/** A video of the song and when its bars play in it: `pos` where a bar starts, in sixteenths in playing order, plays
 * at `seconds` into the video. */
type SongVideo = { id: string; sync: { pos: number; seconds: number }[] };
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
  swing?: boolean;
  tempos?: { bar: number; bpm: number }[];
  video?: SongVideo;
  parts: Part[];
};

/** Whether a bar has a section letter or words over it, in the band over the chord names. */
export const headed = (bar: Bar) => !!(bar.section || bar.text || bar.times);

const isDynamic = (mark: Mark): mark is Dynamic => Object.hasOwn(DYNAMICS, mark.name);

const sixteenths = (s: string) => {
  const [a, b = 1] = s.split("/").map(Number);
  return a / b;
};

const NOTE = new RegExp(
  String.raw`^([EADGBe])(?:\((\d+)(s)?\))?(\d+|x)(?:-(\d+))?((?:[${Object.values(MARKS)
    .join("")
    .replace(/[\\\]^-]/g, "\\$&")}]|[NP]\d+)*)$`,
);
// A long song has thousands of notes and few ways to play them: each run of marks is read once.
const marked = new Map<string, Record<Technique, boolean>>();
function techniques(marks = "") {
  let found = marked.get(marks);
  if (!found) {
    found = Object.fromEntries(
      Object.entries(MARKS).map(([name, letters]) => [name, [...letters].some((l) => marks.includes(l))]),
    ) as Record<Technique, boolean>;
    marked.set(marks, found);
  }
  return found;
}
const ACCENT = 1.4;
// How far each string of a rolled chord sounds after the one below it, in sixteenths.
const ROLL = 1 / 4;
// A downstroke sounds each string this many seconds after the one below it, an upstroke the one above it.
const STRUM = 0.012;
// An upstroke usually catches fewer strings, less firmly.
const UPSTROKE = 0.85;
const HARMONICS: Record<number, number> = { 3: 31, 4: 28, 5: 24, 7: 19, 9: 28, 12: 12, 16: 28, 19: 19, 24: 24 };
// A pinched harmonic with no touch fret sounds an octave and a fifth up, where the thumb most often catches the string.
const PINCH = 19;
// A trill alternates its two frets every 32nd note.
const TRILL = 1 / 2;
// Tremolo picking strikes the string again every 32nd note.
const TREMOLO = 1 / 2;

/** A bend in steps: a tied note that bends, as books print it (BU), with its own rhythm. It sounds bent. */
export const stepBend = (n: SongNote) => n.tie && bendAmount(n) > 0;

/** Which way a note slides off at its end, if it does. */
const slideOff = (n: SongNote) => (n.slideUp ? "up" : n.slideOut ? "down" : undefined);

/** How far a bend goes, in semitones: a whole step unless marked half or quarter. */
export const bendAmount = (n: SongNote) => (n.halfBend ? 1 : n.quarterBend ? 0.5 : n.bend || n.preBend ? 2 : 0);

// The notes of each chord as it is written, read once: a song plays the same few chords many times.
const chords = new Map<string, SongNote[]>();
/** The notes of an event. Each event has notes of its own. */
function parseNotes(notes: string, src: string): SongNote[] {
  let found = chords.get(notes);
  if (!found) chords.set(notes, (found = readNotes(notes, src)));
  return found.map((n) => ({ ...n }));
}

function readNotes(notes: string, src: string): SongNote[] {
  if (notes === "r") return [];
  if (notes === "ps") return [{ string: 0, fret: null, scrape: true, ...techniques() }];
  return notes.split("+").map((n) => {
    const m = n.match(NOTE);
    if (!m) throw new Error(`Bad note "${n}" in "${src}"`);
    const [, string, grace, graceSlide, fret, trill, mk] = m;
    // The fret a harmonic touches comes right after its N or P.
    const [touch, more] = mk.match(/\d+/g) ?? [];
    if (more) throw new Error(`Bad note "${n}" in "${src}": more than one touch fret`);
    if (touch && !HARMONICS[Number(touch) - Number(fret)])
      throw new Error(`Bad note "${n}" in "${src}": no harmonic ${Number(touch) - Number(fret)} frets above the fret`);
    return {
      string: STRING_NAMES.indexOf(string),
      fret: fret === "x" ? null : Number(fret),
      ...(grace && { grace: Number(grace) }),
      ...(graceSlide && { graceSlide: true }),
      ...(trill && { trill: Number(trill) }),
      ...(touch && { touch: Number(touch) }),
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
        const slash = notes === "/" ? "struck" : notes === "/~" ? "tied" : undefined;
        const length = sixteenths(dur);
        const event: SongEvent = { at, length, notes: slash ? [] : parseNotes(notes, src), ...(slash && { slash }) };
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

const JAPANESE = /[\p{scx=Hira}\p{scx=Kana}\p{scx=Han}]/u;
// A run of Latin letters, or one kana or kanji with the small kana and long-vowel marks after it, and the stops around
// it; an opening bracket goes with what follows it.
const JAPANESE_UNITS =
  /[^\p{L}]*(?:[\p{sc=Latin}']+|\p{L}[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮー]*)[^\p{L}\p{Ps}\p{Pi}]*/gu;

/** The words of a line of lyrics.txt, as they are sung. A word in `syllables` ("star-ry") is split as it says, keeping
 * the case and the stops of the text; so is a word with a "-" between two letters. A syllable that the next one
 * finishes, in the same word or (with a "-" at its end) in the next line, is `joined`. Japanese is sung a kana or a
 * kanji at a time, with no hyphens. */
export function lyricWords(line: string, syllables: string[] = []) {
  const split = new Map(syllables.map((s) => [s.replaceAll("-", "").toLowerCase(), s.split("-").map((p) => p.length)]));
  return line
    .trim()
    .split(/\s+/)
    .flatMap((word) => {
      if (JAPANESE.test(word)) return (word.match(JAPANESE_UNITS) ?? [word]).map((text) => ({ text, joined: false }));
      // The letters of the word, between the stops around it: "Starry," is "Starry".
      const [, before, core, after] = word.match(/^([^\p{L}]*)(.*?)([^\p{L}]*)$/u) ?? ["", "", word, ""];
      const lengths = split.get(core.toLowerCase());
      let pieces = core.split(/(?<=\p{L})-(?=\p{L})/u);
      if (lengths && pieces.length === 1)
        pieces = lengths.map((n, k) => core.slice(lengths.slice(0, k).reduce((a, b) => a + b, 0)).slice(0, n));
      pieces[0] = before + pieces[0];
      pieces[pieces.length - 1] += after;
      return pieces.map((piece, k) => {
        const trailing = piece.length > 1 && piece.endsWith("-");
        return { text: trailing ? piece.slice(0, -1) : piece, joined: trailing || k < pieces.length - 1 };
      });
    });
}

/** Where each word of a line is sung: "5:0 4 8 6:2" is bar 5 at 0, 4 and 8 sixteenths, then bar 6 at 2. A bar is
 * numbered as the score prints it. */
function lyricPlaces(src: string) {
  let bar: number | undefined;
  return src
    .trim()
    .split(/\s+/)
    .map((token) => {
      const [first, second] = token.split(":");
      if (second !== undefined) bar = Number(first);
      return { bar, at: sixteenths(second ?? first) };
    });
}

/** The id of a YouTube video, from its address. */
function youTubeId(url: string) {
  const { hostname, pathname, searchParams } = new URL(url);
  const host = hostname.replace(/^(www|m|music)\./, "");
  const id =
    host === "youtu.be"
      ? pathname.slice(1)
      : host === "youtube.com"
        ? (searchParams.get("v") ?? pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1])
        : undefined;
  return id && /^[\w-]{11}$/.test(id) ? id : undefined;
}

export const noteMidi = (n: SongNote, chord: SongNote[], capo = 0) =>
  TUNING[n.string] +
  capo +
  (n.fret === null
    ? (chord.find((c) => c.fret !== null)?.fret ?? 5)
    : n.harmonic
      ? HARMONICS[n.fret]
      : n.fret + overtone(n) + (stepBend(n) ? bendAmount(n) : 0));

/** The pitches of the notes of a song as they are fretted, grace notes too: the samples to load when its page opens.
 * This does not play the song through, as `schedule` does: a bend or a slide to a pitch that no note frets loads its
 * sample at Play. */
export function songMidis(song: Song) {
  const midis = new Set<number>();
  for (const { bars } of song.parts)
    for (const bar of bars)
      for (const { notes } of bar.events)
        for (const n of notes) {
          midis.add(noteMidi(n, notes, bar.capo));
          if (n.grace !== undefined) midis.add(TUNING[n.string] + (bar.capo ?? 0) + n.grace);
        }
  return [...midis];
}

/** How far above the fretted note an artificial or pinched harmonic sounds. */
const overtone = (n: SongNote) =>
  n.touch !== undefined ? HARMONICS[n.touch - (n.fret ?? 0)] : n.artificial ? 12 : n.pinch ? PINCH : 0;

const meter = (bar: Bar) => (bar.time ?? "4/4").split("/").map(Number);

/** The length the time signature gives a bar. */
function fullLength(bar: Bar) {
  const [count, unit] = meter(bar);
  return (count * BAR) / unit;
}

const eventsLength = (events: SongEvent[]) => Math.round(events.reduce((sum, e) => sum + e.length, 0) * 1000) / 1000;

/** A pickup is as long as its notes. */
const barLength = (bar: Bar) => (bar.pickup ? eventsLength(bar.events) : fullLength(bar));

/** The number printed at bar `i`, counted from 0: a pickup bar has none, so the bar after it is bar 1. */
export const barNumber = (bars: Bar[], i: number) => (bars[0]?.pickup ? i : i + 1);

/** How the page names bar `i` in words: "bar 9", or "pickup". */
export const barName = (bars: Bar[], i: number) =>
  bars[0]?.pickup && i === 0 ? "pickup" : `bar ${barNumber(bars, i)}`;

/** How many numbered bars the song has. */
export const barCount = (bars: Bar[]) => barNumber(bars, bars.length - 1);

/** Where a position sounds: as written, or (`swung`) with a swing feel. */
type Feel = (pos: number) => number;
const straight: Feel = (pos) => pos;
export const feelOf = (song: Pick<Song, "swing">): Feel => (song.swing ? swung : straight);

/** Where a position sounds with a swing feel: the two eighths of a beat play as a triplet quarter and eighth. A
 * position between two sixteenths (a triplet) is written as it sounds. */
export function swung(pos: number) {
  const whole = Math.round(pos);
  if (Math.abs(pos - whole) > 1e-6) return pos;
  const beat = Math.floor(whole / BEAT) * BEAT;
  return beat + [0, 4 / 3, 8 / 3, 10 / 3][whole - beat];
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

/** Each event of the bars, with where it starts as it sounds. */
export function timeline(bars: Bar[], feel = straight) {
  const starts = barStarts(bars);
  return bars.flatMap((bar, b) => bar.events.map((event) => ({ event, bar: b, start: feel(starts[b] + event.at) })));
}

/** The event that plays at a position: the last one of a timeline that starts at or before it, or -1. The playhead
 * asks on each frame, so this halves the timeline at each step: a long song has thousands of events. */
export function eventAt(events: { start: number }[], pos: number) {
  let [low, high] = [0, events.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (events[middle].start <= pos) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}

/** How far a position has gone into the event that plays there, from 0 to 1: up to the start of the next event. */
export function along(events: ReturnType<typeof timeline>, pos: number) {
  const i = eventAt(events, pos);
  const e = events[i];
  if (!e) return 0;
  const end = events[i + 1]?.start ?? e.start + e.event.length;
  return end > e.start ? Math.min(1, (pos - e.start) / (end - e.start)) : 0;
}

export function songHits(bars: Bar[], from: number, sixteenth: number, feel = straight): Hit[] {
  const hits: Hit[] = [];
  const starts = barStarts(bars);
  const dynamics = bars.flatMap((bar, b) =>
    (bar.dynamics ?? []).map((d) => ({ start: starts[b] + d.at, level: DYNAMICS[d.name] })),
  );
  const last: Hit[] = [];
  const ringing: Hit[] = []; // by string
  for (const { event, start, bar } of timeline(bars)) {
    const capo = bars[bar].capo ?? 0;
    const at = (feel(start) - from) * sixteenth;
    const length = (feel(start + event.length) - feel(start)) * sixteenth;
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
        // Glides and vibrato count from the start of the note, before the stroke of a tremolo that still sounds.
        const since = at - prev.at + (prev.into ?? 0);
        // A tied note keeps the pitch, unless it bends in steps: the string is picked first and bent at the tied note.
        if (!n.tie || stepBend(n))
          (prev.glides ??= []).push({ at: since, midi, ...(legato && !n.slide && { step: true }) });
        // Vibrato that starts on a note the string already sounds.
        if (n.vibrato) prev.vibratoFrom ??= since;
        prev.slideOff = slideOff(n) ?? prev.slideOff;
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
      if (slideOff(n)) hit.slideOff = slideOff(n);
      if (n.harmonic || n.artificial || n.pinch) hit.harmonic = true;
      if (n.vibrato) hit.vibratoFrom = 0;
      if (n.palmMute) hit.palmMute = true;
      if (n.grace !== undefined) {
        const midi = TUNING[n.string] + capo + n.grace;
        // A grace note that slides is not struck again: the one note starts at the grace fret.
        if (n.graceSlide) hit.from = midi;
        else {
          // The grace note takes the stroke, its accent and its place in a strum. The note is reached from it, softer.
          const g = Math.min(sixteenth, (hit.length ?? 0) / 2);
          hits.push(loud({ midi, at: hit.at, length: g, ...(hit.gain !== undefined && { gain: hit.gain }) }));
          Object.assign(hit, { at: hit.at + g, length: (hit.length ?? 0) - g, gain: (hit.gain ?? 1) * 0.6 });
        }
      }
      const h = loud(hit);
      hits.push(h);
      // A tie, slide or let ring that follows holds the last stroke.
      let end = h;
      if (n.tremolo) {
        const stroke = TREMOLO * sixteenth;
        const start = h.at;
        const stop = start + (h.length ?? 0);
        // Each stroke picks the string again at the pitch the note has got to: a bend or a slide goes on across them.
        const { slideOff: off, ...picked } = h;
        for (let t = start + stroke; t < stop - 1e-6; t += stroke)
          hits.push((end = { ...picked, at: t, length: Math.min(stroke, stop - t), into: t - start }));
        h.length = Math.min(stroke, stop - start);
        // Only the last stroke slides off.
        if (off && end !== h) {
          end.slideOff = off;
          delete h.slideOff;
        }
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

/** A range of tempos in words: "92 bpm", "80–130 bpm". */
export const bpmText = ([low, high]: readonly number[]) => (low === high ? `${low} bpm` : `${low}–${high} bpm`);

export const tempoRange = (song: Song) => bpmText(bpmRange(song));

export const secondsPerSixteenth = (bpm: number, speed: number) => 60 / bpm / 4 / speed;

/** The bar that plays at a position, counted from 0 in `bars`. */
export const barIndexAt = (bars: Bar[], pos: number) =>
  Math.max(
    0,
    Math.min(
      bars.length - 1,
      barStarts(bars).findLastIndex((s) => s <= pos),
    ),
  );

/** Each beat of the bars, numbered from 1 in its bar. A pickup's beats count back from its end, where the bar after it
 * starts on a downbeat. */
function beatsOf(bars: Bar[]) {
  const starts = barStarts(bars);
  return bars.flatMap((bar, b) => {
    const beat = beatLength(bar);
    const count = Math.floor(barLength(bar) / beat + 1e-6);
    const first = bar.pickup ? starts[b + 1] - count * beat : starts[b];
    const skipped = bar.pickup ? Math.round(fullLength(bar) / beat) - count : 0;
    return Array.from({ length: count }, (_, i) => ({ at: first + i * beat, n: skipped + i + 1 }));
  });
}

/** Where the first note or rhythm slash at or after `from` sounds, in any part: Infinity if none does. */
const firstNote = (song: Song, from: number) =>
  Math.min(
    ...song.parts.flatMap((p) => [
      from + songHits(p.played, from, 1, feelOf(song)).reduce((m, h) => Math.min(m, h.at), Infinity),
      timeline(p.played, feelOf(song)).find((e) => e.event.slash && e.start >= from - 1e-6)?.start ?? Infinity,
    ]),
  );

/** A rest in every part at `from`. */
const restAt = (song: Song, from: number) =>
  song.parts.every((p) => {
    const e = timeline(p.played, feelOf(song)).findLast((e) => e.start <= from + 1e-6)?.event;
    return !e?.notes.length && !e?.slash;
  });

/** The count-in before `from`: each beat it clicks, with the number it counts, from its first beat up to `until`, the
 * first note at or after `from` (or the end of a section). It is one bar in the beats of the bar that plays at `from`,
 * its "1" where that bar's falls, and ends on the first beat at or after `from`. Before a pickup or a rest, it is the
 * bar before and the beats of the bar up to `from`. Then it goes on through any silence, to the first note. */
export function countIn(song: Song, from: number, end = Infinity) {
  const bars = song.parts[0].played;
  const starts = barStarts(bars);
  const b = barIndexAt(bars, from);
  // A pickup has the meter of the bar after it, and ends where that bar starts.
  const { pickup } = bars[b];
  const meter = (pickup && bars[b + 1]) || bars[b];
  const [length, beat] = [fullLength(meter), beatLength(meter)];
  const beats = Math.round(length / beat);
  const downbeat = pickup ? starts[b + 1] - length : starts[b];
  const until = Math.min(end, firstNote(song, from));
  const onBeat = downbeat + Math.ceil((from - downbeat) / beat - 1e-6) * beat;
  const start = (pickup || restAt(song, from) ? downbeat : onBeat) - length;
  const before = Array.from({ length: Math.ceil((from - start) / beat - 1e-6) }, (_, i) => {
    const k = Math.round((start - downbeat) / beat) + i;
    return { at: start + i * beat, n: (((k % beats) + beats) % beats) + 1 };
  });
  const silence = beatsOf(bars).filter((x) => x.at >= from - 1e-6 && x.at < until - 1e-6);
  return { from: start, until, beats: [...before, ...silence] };
}

export type CountIn = ReturnType<typeof countIn>;

// Song time is counted in sixteenths of the opening tempo, so one seconds-per-sixteenth covers every tempo change.
// Found once per song: schedule asks for it for every note.
const stretchesOf = new WeakMap<Song, { at: number; scale: number }[]>();
function stretches(song: Song) {
  let found = stretchesOf.get(song);
  if (!found) {
    const { bars, played } = song.parts[0];
    const starts = barStarts(played);
    // A tempo change takes effect where its printed bar first plays.
    found = (song.tempos ?? []).map((t) => ({ at: starts[played.indexOf(bars[t.bar - 1])], scale: song.bpm / t.bpm }));
    stretchesOf.set(song, found);
  }
  return found;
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

/** The notes and the clicks from `from` on, up to `until`: a note that starts at `until` or later is left out. `count`:
 * the count-in that leads to `from`. */
export function schedule(song: Song, from: number, sixteenth: number, count: CountIn | null, until = Infinity) {
  const countSixteenth = tempoScale(song, from) * sixteenth;
  const lead = count ? (from - count.from) * countSixteenth : 0;
  const after = (pos: number) => (warp(song, pos) - warp(song, from)) * sixteenth;
  const timed = ({ at, length = 0, glides, vibratoFrom, into, ...hit }: Hit): Hit => {
    const start = after(from + at);
    // Glides and vibrato count from the start of the note, which is `into` before a later stroke of a tremolo.
    const origin = after(from + at - (into ?? 0));
    const since = (offset: number) => after(from + at - (into ?? 0) + offset) - origin;
    return {
      ...hit,
      at: lead + start,
      length: after(from + at + length) - start,
      ...(glides && { glides: glides.map((g) => ({ ...g, at: since(g.at) })) }),
      ...(vibratoFrom !== undefined && { vibratoFrom: since(vibratoFrom) }),
      ...(into !== undefined && { into: start - origin }),
    };
  };
  const hits = song.parts.flatMap((p, part) =>
    songHits(p.played, from, 1, feelOf(song))
      .filter((h) => from + h.at < until - 1e-6)
      .map((h) => ({ ...timed(h), part })),
  );
  // The count-in keeps the tempo of `from` up to there. On through a silence, it keeps the song's.
  const clicks = clicksFrom(song, from, count, until).map((c) => ({
    ...c,
    at: c.at < from ? (c.at - (count?.from ?? from)) * countSixteenth : lead + after(c.at),
  }));
  return { hits, clicks, lead };
}

/** The clicks from `from`, at positions of the song: the count-in, then the metronome where the count-in ends. */
export function clicksFrom(song: Song, from: number, count: CountIn | null, until = Infinity): Click[] {
  return [
    ...(count?.beats ?? []).map(({ at, n }) => ({ at, accent: n === 1 })),
    ...beatsOf(song.parts[0].played)
      .filter((b) => b.at >= (count?.until ?? from) && b.at < until)
      .map(({ at, n }) => ({ at, accent: n === 1, bus: "metronome" as const })),
  ];
}

const CAPO = z.number().int().min(0).max(24);
const KEY = z.string().regex(/^[A-G][b#]?m?$/, "a key like A, Bb or F#m");
const TIME = z.string().regex(/^([1-9]|1[0-9])\/(1|2|4|8|16)$/, "a time signature like 3/4 or 6/8");

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const BarSource = z.strictObject({
  /** Left out on a simile bar: it has the notes of the bar before it. */
  notes: z.string().optional(),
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
  barline: z.literal("double").optional(),
  section: z.string().min(1).max(3).optional(),
  text: z.string().min(1).optional(),
  tabText: z.string().min(1).optional(),
  times: z.number().int().min(3).max(9).optional(),
  pickup: z.literal(true).optional(),
  simile: z.literal(true).optional(),
});
type BarSource = z.infer<typeof BarSource>;
const BarEntry = z.union([z.string(), BarSource]);
export type BarEntry = z.infer<typeof BarEntry>;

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
  swing: z.literal(true).optional(),
  comment: z.string().optional(),
  tempos: z.array(z.strictObject({ bar: z.number().int().min(2), bpm: z.number().positive() })).optional(),
  /** Where the words of lyrics.txt are sung: a string for each of its lines, blank lines left out. */
  lyrics: z.array(z.string().regex(/^\d+:[\d/.]+(\s+(\d+:)?[\d/.]+)*$/, 'places like "5:0 4 8 6:2"')).optional(),
  /** How the words of lyrics.txt that are sung in more than one place split into syllables: "star-ry". */
  syllables: z.array(z.string().regex(/^[\p{L}']+(-[\p{L}']+)+$/u, 'a word in syllables, as "star-ry"')).optional(),
  /** The words: lyrics.txt in the song's folder, as the library reads it. */
  words: z.string().optional(),
  /** The video the score follows, if not the one at `url`. */
  video: z.url().optional(),
  /** When bars start in the video: `bar` counts the bars in the order they play, from 1, repeats and all. */
  sync: z
    .array(z.strictObject({ bar: z.number().int().min(1), seconds: z.number().min(0) }))
    .min(1)
    .optional(),
  phrases: z.record(z.string().regex(/^[\w-]+$/), z.union([z.string(), z.array(BarEntry)])).default({}),
  parts: z.array(z.strictObject({ name: z.string().min(1), bars: z.array(BarEntry).min(1) })).min(1),
});

const REF = /^@([\w-]+)(?:\*(\d+))?$/;
const DRAWABLE = Object.keys(NOTE_VALUES).map(Number);

function tripletsInThrees(events: SongEvent[]) {
  for (let k = 0; k < events.length; k++) {
    const { length } = events[k];
    if (!TRIPLETS.includes(length)) continue;
    if (!events.slice(k, k + 3).every((e) => e.length === length) || k + 3 > events.length) return false;
    k += 2;
  }
  return true;
}

function barProblems(bar: Bar, dynamics: Mark[], swing: boolean) {
  const { events, chords, capo = 0 } = bar;
  const length = barLength(bar);
  const problems: string[] = [];
  const total = eventsLength(events);
  if (!bar.pickup && total !== length) problems.push(`adds up to ${total} sixteenths, not ${length}`);
  if (bar.pickup && total > fullLength(bar)) problems.push(`is a pickup of ${total} sixteenths, more than one bar`);
  // Swing counts its eighths from the start of the song.
  if (bar.pickup && swing && total % BEAT !== 0)
    problems.push(`is a pickup of ${total} sixteenths in a swung song, not whole quarter notes`);
  if (bar.times && bar.repeat !== "end" && bar.repeat !== "both") problems.push('has "times" but ends no repeat');
  const odd = events.find((e) => !DRAWABLE.includes(e.length));
  if (odd) problems.push(`has a note ${odd.length} sixteenths long, which the score can't draw`);
  if (!tripletsInThrees(events)) problems.push("has triplets not in threes");
  for (const c of [...chords, ...dynamics])
    if (!(c.at >= 0 && c.at < length)) problems.push(`places ${c.name} outside the bar`);
  for (const d of dynamics)
    if (!isDynamic(d)) problems.push(`has dynamic "${d.name}", not one of ${Object.keys(DYNAMICS).join(" ")}`);
  for (const n of events.flatMap((e) => e.notes)) {
    if (n.shown && !n.tie) problems.push('has a "=" on a note that is not tied');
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
      i = bars.findIndex((b, j) => j > i && b.coda) - 1;
      if (i < -1) break; // no coda after it: navigationProblems reports it
      continue;
    }
    if (closes(bar) && !jump) {
      if (pass < (bar.times ?? 2) || (bar.ending ?? 0) < lastEnding(i)) {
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
  else if (jump?.endsWith("Coda") && !bars.some((b, i) => b.coda && i > bars.findIndex((t) => t.toCoda)))
    problems.push(`has its "coda" bar before its "toCoda" bar`);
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
        const ref = bar.notes?.match(REF);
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
      // The notes a one-bar repeat sign plays again: those of the last bar written out.
      let written: string | undefined;
      return {
        name,
        bars: expand(bars, ["parts", p, "bars"]).map((source, b): Bar => {
          const where = ["parts", p, "bars"];
          capo = source.capo ?? capo;
          time = source.time ?? time;
          const { notes, chords, key, dynamics, capo: _, time: __, comment: ___, ...marks } = source;
          written = notes ?? written;
          const played = source.simile ? written : notes;
          try {
            if (source.simile && (notes !== undefined || b === 0))
              throw new Error('a "simile" bar has no notes of its own and comes after another bar');
            if (played === undefined) throw new Error('a bar needs "notes"');
            const dynamicMarks = parseMarks(dynamics ?? "");
            const bar: Bar = {
              ...marks,
              chords: parseMarks(chords ?? ""),
              events: parseBar(played),
              ...(key && { key }),
              ...(dynamics && { dynamics: dynamicMarks.filter(isDynamic) }),
              ...(capo > 0 && { capo }),
              ...(time !== "4/4" && { time }),
            };
            for (const problem of barProblems(bar, dynamicMarks, !!file.swing))
              fail(where, `${name} bar ${b + 1} ${problem}: "${played}"`);
            return bar;
          } catch (e) {
            fail(where, `${name} bar ${b + 1}: ${e instanceof Error ? e.message : String(e)}`);
            return { chords: [], events: [] };
          }
        }),
      };
    });
    for (const [p, { name, bars }] of parts.entries()) {
      for (const problem of navigationProblems(bars)) fail(["parts", p, "bars"], `${name} ${problem}`);
      for (const [b, bar] of bars.entries())
        if (bar.pickup && b > 0) fail(["parts", p, "bars"], `${name} bar ${b + 1}: only the first bar can be a pickup`);
    }
    const orders = parts.map((p) => playOrder(p.bars));
    const played = parts.map((p, i) => ({ ...p, played: orders[i].map((b) => p.bars[b]) }));
    if (parts.some((p) => p.bars.length !== parts[0].bars.length)) {
      fail(
        ["parts"],
        `parts play side by side, so need the same number of bars: ${parts.map((p) => `${p.name} ${p.bars.length}`).join(", ")}`,
      );
    } else if (
      parts.some((p) =>
        p.bars.some((bar, b) => bar.time !== parts[0].bars[b].time || barLength(bar) !== barLength(parts[0].bars[b])),
      )
    ) {
      fail(["parts"], "parts play side by side, so each bar needs the same time signature and length in all of them");
    } else if (orders.some((o) => o.join() !== orders[0].join())) {
      fail(["parts"], "parts play side by side, so need the same repeats, endings and jumps");
    }
    file.tempos?.forEach(({ bar }, i, all) => {
      if (bar > (parts[0]?.bars.length ?? 0) || bar <= (all[i - 1]?.bar ?? 1))
        fail(["tempos", i, "bar"], `tempo changes need rising bar numbers inside the song, not ${bar}`);
    });
    const lines = file.words?.split("\n").filter((line) => line.trim()) ?? [];
    // A song with places for its words but no lyrics.txt has no lyrics: the words can be kept out of the repository.
    if (file.words !== undefined && file.lyrics) {
      if (lines.length !== file.lyrics.length)
        fail(["lyrics"], `lyrics.txt has ${lines.length} lines, and "lyrics" places ${file.lyrics.length}`);
      file.lyrics.slice(0, lines.length).forEach((src, i) => {
        const where = ["lyrics", i];
        const words = lyricWords(lines[i], file.syllables);
        const places = lyricPlaces(src);
        if (words.length !== places.length)
          return fail(
            where,
            `line ${i + 1} of lyrics.txt sings ${words.length} syllables, and has ${places.length} places`,
          );
        words.forEach((word, k) => {
          const { bar: number = 0, at } = places[k];
          const b = parts[0]?.bars[0]?.pickup ? number : number - 1;
          const bar = parts[0]?.bars[b];
          if (!bar) return fail(where, `"${word.text}" is in bar ${number}, which the song does not have`);
          if (!(at >= 0 && at < barLength(bar))) return fail(where, `"${word.text}" is outside bar ${number}`);
          // A word goes on the first line of its bar that it comes after: a bar played again with other words has a
          // line for each pass.
          for (const part of parts) {
            const rows = (part.bars[b].lyrics ??= []);
            const row = rows.find((r) => (r.at(-1)?.at ?? -1) < at) ?? (rows[rows.length] = []);
            row.push({ ...word, at });
          }
        });
      });
    }
    const starts = barStarts(played[0]?.played ?? []);
    file.sync?.forEach(({ bar, seconds }, i, all) => {
      if (bar > starts.length) fail(["sync", i, "bar"], `the song plays ${starts.length - 1} bars, not ${bar}`);
      if (i > 0 && (bar <= all[i - 1].bar || seconds <= all[i - 1].seconds))
        fail(["sync", i], "sync points need rising bars and seconds");
    });
    const videoUrl = file.video ?? file.url;
    const id = videoUrl && youTubeId(videoUrl);
    if (file.sync && !id) fail(["sync"], "sync points need a YouTube video, in `video` or `url`");
    const video =
      id && file.sync
        ? { id, sync: file.sync.map(({ bar, seconds }) => ({ pos: starts[bar - 1], seconds })) }
        : undefined;
    const { slug, version, title, artist, source, url, bpm, style, key, capo, swing, tempos } = file;
    return { slug, version, title, artist, source, url, bpm, style, key, capo, swing, tempos, video, parts: played };
  }).parse(json);

// What a song's versions share, from its metadata.json. A version file may override all but the title and artist.
const Metadata = z.strictObject({
  ...SongFile.pick({
    source: true,
    url: true,
    bpm: true,
    style: true,
    key: true,
    capo: true,
    time: true,
    swing: true,
    video: true,
    lyrics: true,
    syllables: true,
  }).partial().shape,
  ...SongFile.pick({ title: true, artist: true }).shape,
});

/** The files of a song folder, as they are: `versions` maps each file name to its contents, the default version first. */
export type SongFiles = { slug: string; metadata: unknown; versions: Record<string, object>; words?: string };

/** Loads a song folder. `words`: its lyrics.txt, if it has one. */
export function loadVersions(slug: string, metadata: unknown, versions: SongFiles["versions"], words?: string): Song[] {
  const shared = Metadata.parse(metadata);
  return Object.entries(versions).map(([version, file]) => {
    const taken = ["slug", "version", "title", "artist", "words"].filter((field) => field in file);
    if (taken.length) throw new Error(`${slug}/${version}.json can't set ${taken.join(", ")}`);
    return loadSong({ ...shared, ...file, slug, version, ...(words !== undefined && { words }) });
  });
}
