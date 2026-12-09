import { Note, Progression } from "tonal";
import { CHORDS } from "./chord-shapes";
import { positionsOf, type Root, type ScaleShape, STRING_NAMES, scaleKey } from "./music";
import { loadSong } from "./songs";

const BLUES = "I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7";

export const PROGRESSIONS = [
  { value: "pop", major: "I V VIm IV", minor: "Im bVI bIII bVII" },
  { value: "rock", major: "I IV V IV", minor: "Im IVm Vm IVm" },
  { value: "ballad", major: "I VIm IV V", minor: "Im bVII bVI bVII" },
  { value: "blues", major: BLUES, minor: BLUES, label: "12-bar blues" },
];

const STRUMS = {
  "4/4": "d:4 d:2 U:4 U:2 d:2 U:2",
  "3/4": "d:4 d:2 U:2 d:2 U:2",
  "6/8": "d:4 U:2 d:4 U:2",
  "5/4": "d:4 d:2 U:2 d:4 d:4 d:2 U:2",
  "7/8": "d:4 d:4 d:2 U:2 d:2",
};
export type Meter = keyof typeof STRUMS;
export const METERS = Object.keys(STRUMS) as Meter[];
export const LOOPS = [1, 2, 4, 8, 16];

export const barLength = (meter: Meter) => {
  const [count, unit] = meter.split("/").map(Number);
  return (count * 16) / unit;
};

const numeral = (step: string) => step.replace(/^b/, "").replace(/^([IV]+)m/, (_, n: string) => n.toLowerCase());

const keyOf = (root: Root, scale: ScaleShape) => {
  const key = scaleKey(root.key, scale);
  return { key, minor: key.endsWith("m"), tonic: key.replace(/m$/, "") };
};

export function progressionLabel(root: Root, scale: ScaleShape, value: string) {
  const p = PROGRESSIONS.find((p) => p.value === value)!;
  return p.label ?? p[keyOf(root, scale).minor ? "minor" : "major"].split(" ").map(numeral).join("–");
}

export function progressionChords(root: Root, scale: ScaleShape, value: string) {
  const { minor, tonic } = keyOf(root, scale);
  const p = PROGRESSIONS.find((p) => p.value === value)!;
  return Progression.fromRomanNumerals(tonic, p[minor ? "minor" : "major"].split(" "));
}

const SUFFIXES: Record<string, string> = { "": "major", m: "minor", "7": "7" };

function strum(chord: string, stroke: string) {
  const [, root, type] = chord.match(/^([A-G][#b]?)(.*)$/)!;
  const shape = CHORDS.find((c) => Note.chroma(c.key) === Note.chroma(root) && c.suffix === SUFFIXES[type])!;
  const { frets, baseFret } = shape.positions[0];
  return frets.flatMap((f, s) => (f < 0 ? [] : [`${STRING_NAMES[s]}${f && f + baseFret - 1}${stroke}`])).join("+");
}

export const backingRuns = (root: Root, scale: ScaleShape) => positionsOf(root, scale, "all").slice(0, -1);

export function backingSong(root: Root, scale: ScaleShape, progression: string, meter: Meter, loops: number) {
  const chords = progressionChords(root, scale, progression);
  const bars = chords.map((chord) => STRUMS[meter].replace(/[dU]/g, (stroke) => strum(chord, stroke)));
  const run = Array.from({ length: loops }, () => bars).flat();
  return loadSong({
    slug: "improvise",
    title: `${root.label} ${scale.name}`,
    artist: "Backing track",
    bpm: 120,
    key: keyOf(root, scale).key,
    time: meter,
    parts: [{ name: "Guitar", bars: backingRuns(root, scale).flatMap(() => run) }],
  });
}
