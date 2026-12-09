import { Interval, Key, Midi, Note, Scale, Chord as TonalChord } from "tonal";
import { TUNING } from "./tuning";

export { STRING_NAMES, TUNING } from "./tuning";

export type Position = {
  frets: number[];
  fingers: number[];
  barres: number[];
  baseFret: number;
};

export type Root = { key: string; label: string };

export const ROOTS: Root[] = [
  { key: "A", label: "A" },
  { key: "Bb", label: "A#/Bb" },
  { key: "B", label: "B" },
  { key: "C", label: "C" },
  { key: "C#", label: "C#/Db" },
  { key: "D", label: "D" },
  { key: "Eb", label: "D#/Eb" },
  { key: "E", label: "E" },
  { key: "F", label: "F" },
  { key: "F#", label: "F#/Gb" },
  { key: "G", label: "G" },
  { key: "Ab", label: "G#/Ab" },
];

export const QUALITIES = ["Major", "Minor", "Dominant", "Diminished", "Augmented", "Suspended", "Minor-major"] as const;
export type Quality = (typeof QUALITIES)[number];

const PREFIXES: [string, Quality][] = [
  ["mmaj", "Minor-major"],
  ["maj", "Major"],
  ["dim", "Diminished"],
  ["aug", "Augmented"],
  ["m", "Minor"],
];

export function classify(suffix: string): { quality: Quality; extension: string } {
  if (suffix === "major") return { quality: "Major", extension: "triad" };
  if (suffix === "minor") return { quality: "Minor", extension: "triad" };
  if (suffix.includes("sus")) return { quality: "Suspended", extension: suffix };
  for (const [p, quality] of PREFIXES)
    if (suffix.startsWith(p)) return { quality, extension: suffix.slice(p.length) || "triad" };
  const major = suffix.startsWith("6") || suffix.startsWith("add") || suffix.startsWith("/");
  return { quality: major ? "Major" : "Dominant", extension: suffix };
}

export const pretty = (s: string) => s.replace(/#/g, "♯").replace(/(?<=[A-Gm0-9/(])b/g, "♭");

export const suffixLabel = (suffix: string) => (suffix === "major" ? "" : suffix === "minor" ? "m" : suffix);

export const ROOT_OPTIONS = ROOTS.map((r) => ({ value: r.key, label: pretty(r.label) }));

export type Chord = {
  key: string;
  suffix: string;
  name: string;
  quality: Quality;
  extension: string;
  positions: Position[];
};

export type Frets = (number | null)[];

export const fretsMidi = (frets: Frets) => frets.flatMap((f, s) => (f === null ? [] : [TUNING[s] + f]));

export const positionMidi = ({ frets, baseFret }: Position) =>
  fretsMidi(frets.map((f) => (f < 0 ? null : f > 0 ? f + baseFret - 1 : 0)));

export const midiName = (midi: number) => Midi.midiToNoteName(midi, { sharps: true, pitchClass: true });

const TONAL_MAJOR_M = /^([A-G][#b]?)M(\/|$)/;

export function detectChords(frets: Frets) {
  const notes = [...new Set(fretsMidi(frets).map(midiName))];
  return TonalChord.detect(notes).map((n) => n.replace(TONAL_MAJOR_M, "$1$2"));
}

export type ScaleShape = { name: string; tonal: string; steps: number[] };

const scale = (name: string, tonal: string): ScaleShape => ({
  name,
  tonal,
  steps: Scale.get(`C ${tonal}`).intervals.map(Interval.semitones),
});

export const SCALE_GROUPS = [
  {
    name: "Major and minor",
    scales: [
      scale("Major (Ionian)", "major"),
      scale("Natural minor (Aeolian)", "aeolian"),
      scale("Harmonic minor", "harmonic minor"),
      scale("Melodic minor", "melodic minor"),
    ],
  },
  {
    name: "Pentatonic and blues",
    scales: [
      scale("Major pentatonic", "major pentatonic"),
      scale("Minor pentatonic", "minor pentatonic"),
      scale("Blues", "blues"),
      scale("Major blues", "major blues"),
    ],
  },
  {
    name: "Modes",
    scales: [
      scale("Dorian", "dorian"),
      scale("Phrygian", "phrygian"),
      scale("Lydian", "lydian"),
      scale("Mixolydian", "mixolydian"),
      scale("Locrian", "locrian"),
    ],
  },
];

export const SCALES = SCALE_GROUPS.flatMap((g) => g.scales);

export const noteNames = (root: string, { tonal }: ScaleShape) => Scale.get(`${root} ${tonal}`).notes.map(pretty);

export const nameIn = (root: string, { tonal }: ScaleShape, midi: number) =>
  Scale.get(`${root} ${tonal}`).notes.find((n) => Note.chroma(n) === midi % 12) ?? midiName(midi);

const isMinor = (steps: number[]) => steps.includes(3) && !steps.includes(4);

export function scaleKey(root: string, { steps }: ScaleShape) {
  const minor = isMinor(steps);
  const marks = (tonic: string) => Math.abs((minor ? Key.minorKey(tonic) : Key.majorKey(tonic)).alteration);
  const tonic = marks(Note.enharmonic(root)) < marks(root) ? Note.enharmonic(root) : root;
  return tonic + (minor ? "m" : "");
}

type TabNote = { string: number; fret: number; root: boolean };

const POSITION_FRETS = { major: [-1, 1, 4, 6, 9], minor: [0, 2, 4, 7, 9] };
export const POSITIONS = 5;

export const positionFret = (root: string, { steps }: ScaleShape, n: number) =>
  (Note.chroma(root) - Note.chroma("E") + POSITION_FRETS[isMinor(steps) ? "minor" : "major"][n] + 24) % 12;

export function positionsOf(root: Root, scale: ScaleShape, position: string) {
  if (position !== "all") return [Number(position) - 1];
  const up = Array.from({ length: POSITIONS }, (_, n) => n).sort(
    (a, b) => positionFret(root.key, scale, a) - positionFret(root.key, scale, b),
  );
  return [...up, ...up.slice(0, -1).reverse()];
}

const withoutStringOverlap = <T extends { fret: number; pitch: number }>(notes: T[]) =>
  notes.filter((note) => !notes.some((other) => other.pitch === note.pitch && other.fret < note.fret));

export function scalePosition(root: string, scale: ScaleShape, n: number): TabNote[] {
  const rootFret = (Note.chroma(root) - Note.chroma("E") + 12) % 12;
  const low = positionFret(root, scale, n);
  const degree = (pitch: number) => (pitch - TUNING[0] - rootFret + 24) % 12;
  const notes = TUNING.flatMap((open, string) =>
    Array.from({ length: 5 }, (_, i) => ({ string, fret: low + i, pitch: open + low + i })).filter((note) =>
      scale.steps.includes(degree(note.pitch)),
    ),
  );
  return withoutStringOverlap(notes).map(({ string, fret, pitch }) => ({ string, fret, root: degree(pitch) === 0 }));
}

export const keyScale = (key: string) =>
  key.endsWith("m") ? Key.minorKey(key.slice(0, -1)).natural.scale : Key.majorKey(key).scale;

export const chordTones = (name: string | undefined) => (name ? TonalChord.get(name).notes : []);

export const WRITTEN_OCTAVE_UP = 12;

export function written(midi: number, scale: readonly string[], muted = false, tones: readonly string[] = []) {
  const m = midi + WRITTEN_OCTAVE_UP;
  const pc =
    scale.find((n) => Note.chroma(n) === m % 12) ??
    tones.find((n) => Note.chroma(n) === m % 12) ??
    Midi.midiToNoteName(m, { sharps: !scale.some((n) => n.endsWith("b")), pitchClass: true });
  const inKey = scale.find((n) => n[0] === pc[0]) ?? pc;
  const octave = Math.floor((m - Note.get(pc).alt) / 12) - 1;
  const name = muted ? inKey : pc;
  return {
    key: `${name.toLowerCase()}/${octave}${muted ? "/x2" : ""}`,
    accidental: name.slice(1) === inKey.slice(1) ? undefined : name.slice(1) || "n",
  };
}
