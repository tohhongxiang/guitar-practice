import guitar from "@tombatossals/chords-db/lib/guitar.json";
import { Interval, Key, Midi, Note, Scale, Chord as TonalChord } from "tonal";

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
type Quality = (typeof QUALITIES)[number];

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

/** The roots as the options of a control. */
export const ROOT_OPTIONS = ROOTS.map((r) => ({ value: r.key, label: pretty(r.label) }));

type Chord = {
  key: string;
  suffix: string;
  name: string;
  quality: Quality;
  extension: string;
  positions: Position[];
};

const rootOrder = (key: string) => ROOTS.findIndex((r) => r.key === key);

export const CHORDS: Chord[] = Object.values(guitar.chords)
  .flat()
  .map((c) => ({
    key: c.key,
    suffix: c.suffix,
    name: c.key + suffixLabel(c.suffix),
    ...classify(c.suffix),
    positions: c.positions,
  }))
  .sort((a, b) => rootOrder(a.key) - rootOrder(b.key) || QUALITIES.indexOf(a.quality) - QUALITIES.indexOf(b.quality));

export const TUNING = [40, 45, 50, 55, 59, 64];
export const STRING_NAMES = ["E", "A", "D", "G", "B", "e"];

export type Frets = (number | null)[];

export const fretsMidi = (frets: Frets) => frets.flatMap((f, s) => (f === null ? [] : [TUNING[s] + f]));

export const positionMidi = ({ frets, baseFret }: Position) =>
  fretsMidi(frets.map((f) => (f < 0 ? null : f > 0 ? f + baseFret - 1 : 0)));

export const midiName = (midi: number) => Midi.midiToNoteName(midi, { sharps: true, pitchClass: true });

export function detectChords(frets: Frets) {
  const notes = [...new Set(fretsMidi(frets).map(midiName))];
  // tonal writes C major as "CM"
  return TonalChord.detect(notes).map((n) => n.replace(/^([A-G][#b]?)M(\/|$)/, "$1$2"));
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

/** The name of a note as the scale spells it: B flat in A Locrian, not A sharp. */
export const nameIn = (root: string, { tonal }: ScaleShape, midi: number) =>
  Scale.get(`${root} ${tonal}`).notes.find((n) => Note.chroma(n) === midi % 12) ?? midiName(midi);

/** A scale with a minor third and no major third is a minor scale. */
const isMinor = (steps: number[]) => steps.includes(3) && !steps.includes(4);

/** The key signature for a scale: the major or minor key on its root, in the spelling with fewer sharps or flats. */
export function scaleKey(root: string, { steps }: ScaleShape) {
  const minor = isMinor(steps);
  const marks = (tonic: string) => Math.abs((minor ? Key.minorKey(tonic) : Key.majorKey(tonic)).alteration);
  const tonic = marks(Note.enharmonic(root)) < marks(root) ? Note.enharmonic(root) : root;
  return tonic + (minor ? "m" : "");
}

type TabNote = { string: number; fret: number; root: boolean };

/** Where each of the five positions starts, in frets from the root on the low E string. A minor scale has the boxes
 * of the minor pentatonic, any other scale the boxes of the major pentatonic. */
const POSITION_FRETS = { major: [-1, 1, 4, 6, 9], minor: [0, 2, 4, 7, 9] };
export const POSITIONS = 5;

/** The first fret of the window of position `n` (0 to 4). A window at fret 12 is at the open strings instead, the same
 * shape an octave lower, so every window fits the neck. */
export const positionFret = (root: string, { steps }: ScaleShape, n: number) =>
  (Note.chroma(root) - Note.chroma("E") + POSITION_FRETS[isMinor(steps) ? "minor" : "major"][n] + 24) % 12;

/** Position `n` (0 to 4) of a scale: every note of the scale in a window of five frets, from the lowest to the highest. */
export function scalePosition(root: string, scale: ScaleShape, n: number): TabNote[] {
  const { steps } = scale;
  const rootFret = (Note.chroma(root) - Note.chroma("E") + 12) % 12;
  const low = positionFret(root, scale, n);
  const degree = (pitch: number) => (pitch - TUNING[0] - rootFret + 24) % 12;
  const notes = TUNING.flatMap((open, string) =>
    Array.from({ length: 5 }, (_, i) => ({ string, fret: low + i, pitch: open + low + i })).filter((note) =>
      steps.includes(degree(note.pitch)),
    ),
  );
  // The G and B strings overlap by one fret: a note on both is played on the B string, at the lower fret.
  return notes
    .filter((note) => !notes.some((other) => other.pitch === note.pitch && other.fret < note.fret))
    .map(({ string, fret, pitch }) => ({ string, fret, root: degree(pitch) === 0 }));
}

export const keyScale = (key: string) =>
  key.endsWith("m") ? Key.minorKey(key.slice(0, -1)).natural.scale : Key.majorKey(key).scale;

/** The notes of a chord by its name ("C7": C E G Bb); none for a name that is not a chord ("N.C."). */
export const chordTones = (name: string | undefined) => (name ? TonalChord.get(name).notes : []);

/** How a sounding pitch is written for guitar: an octave up, spelt as the key has it, or else as the chord (`tones`). */
export function written(midi: number, scale: readonly string[], muted = false, tones: readonly string[] = []) {
  const m = midi + 12;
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
