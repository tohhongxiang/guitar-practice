import { expect, test } from "bun:test";
import guitar from "@tombatossals/chords-db/lib/guitar.json";
import { CHORDS } from "./chord-shapes";
import {
  classify,
  detectChords,
  fretsMidi,
  keyScale,
  midiName,
  nameIn,
  noteNames,
  positionMidi,
  pretty,
  ROOTS,
  SCALE_GROUPS,
  positionFret,
  scalePosition,
  TUNING,
  written,
} from "./music";

/** A position as the charts write it: the frets on each string, low E first. */
const chart = (root: string, scale: string, n: number) =>
  ["E", "A", "D", "G", "B", "e"]
    .map((name, s) => {
      const frets = scalePosition(root, named(scale), n).filter((note) => note.string === s);
      return `${name}:${frets.map((note) => note.fret).join(",")}`;
    })
    .join(" ");

test("the five positions match the charts of countryguitaronline.com", () => {
  expect([0, 1, 2, 3, 4].map((n) => chart("A", "Major (Ionian)", n))).toEqual([
    "E:4,5,7 A:4,5,7 D:4,6,7 G:4,6,7 B:5,7 e:4,5,7",
    "E:7,9,10 A:7,9 D:6,7,9 G:6,7,9 B:7,9,10 e:7,9,10",
    "E:9,10,12 A:9,11,12 D:9,11,12 G:9,11 B:9,10,12 e:9,10,12",
    "E:12,14 A:11,12,14 D:11,12,14 G:11,13,14 B:12,14,15 e:12,14",
    "E:2,4,5 A:2,4,5 D:2,4,6 G:2,4 B:2,3,5 e:2,4,5",
  ]);
  expect([0, 1, 2, 3, 4].map((n) => chart("A", "Major pentatonic", n))).toEqual([
    "E:5,7 A:4,7 D:4,7 G:4,6 B:5,7 e:5,7",
    "E:7,9 A:7,9 D:7,9 G:6,9 B:7,10 e:7,9",
    "E:9,12 A:9,12 D:9,11 G:9,11 B:10,12 e:9,12",
    "E:12,14 A:12,14 D:11,14 G:11,14 B:12,14 e:12,14",
    "E:2,5 A:2,4 D:2,4 G:2,4 B:2,5 e:2,5",
  ]);
  // The charts draw position 4 at fret 12. It is at the open strings here, the same shape an octave lower.
  expect([0, 1, 2, 3, 4].map((n) => chart("A", "Minor pentatonic", n))).toEqual([
    "E:5,8 A:5,7 D:5,7 G:5,7 B:5,8 e:5,8",
    "E:8,10 A:7,10 D:7,10 G:7,9 B:8,10 e:8,10",
    "E:10,12 A:10,12 D:10,12 G:9,12 B:10,13 e:10,12",
    "E:0,3 A:0,3 D:0,2 G:0,2 B:1,3 e:0,3",
    "E:3,5 A:3,5 D:2,5 G:2,5 B:3,5 e:3,5",
  ]);
  expect([0, 1, 2, 3, 4].map((n) => chart("A", "Blues", n))).toEqual([
    "E:5,8 A:5,6,7 D:5,7 G:5,7,8 B:5,8 e:5,8",
    "E:8,10,11 A:7,10 D:7,10 G:7,8,9 B:8,10 e:8,10,11",
    "E:10,11,12 A:10,12 D:10,12,13 G:9,12 B:10,13 e:10,11,12",
    "E:0,3 A:0,3 D:0,1,2 G:0,2 B:1,3,4 e:0,3",
    "E:3,5 A:3,5,6 D:2,5 G:2,5 B:3,4,5 e:3,5",
  ]);
  // The roots are solid.
  expect(
    scalePosition("A", named("Minor pentatonic"), 0)
      .filter((n) => n.root)
      .map((n) => `${n.string}:${n.fret}`),
  ).toEqual(["0:5", "2:7", "5:5"]);
});

test("classify suffixes", () => {
  expect(classify("maj7")).toEqual({ quality: "Major", extension: "7" });
  expect(classify("m7b5")).toEqual({ quality: "Minor", extension: "7b5" });
  expect(classify("mmaj9")).toEqual({ quality: "Minor-major", extension: "9" });
  expect(classify("7")).toEqual({ quality: "Dominant", extension: "7" });
  expect(classify("/E")).toEqual({ quality: "Major", extension: "/E" });
  expect(classify("minor")).toEqual({ quality: "Minor", extension: "triad" });
});

test("A#maj7 has voicings", () => {
  expect(CHORDS.find((c) => c.name === "Bbmaj7")!.positions.length).toBeGreaterThan(0);
});

test("pretty typesets accidentals without touching other letters", () => {
  expect(pretty("Bbm7b5")).toBe("B♭m7♭5");
  expect(pretty("C#/Bb")).toBe("C♯/B♭");
  expect(pretty("Abadd9")).toBe("A♭add9");
  expect(pretty("Dm7(b5)")).toBe("Dm7(♭5)");
});

test("detectChords names shapes, bass note first", () => {
  expect(detectChords([null, 5, 7, 5, 6, 5])).toEqual(["Dm7", "F6/D"]);
  expect(detectChords([null, 3, 2, 0, 1, 0])[0]).toBe("C");
  expect(detectChords([0, 2, 2, 1, 0, 0])[0]).toBe("E");
  expect(detectChords([null, null, null, null, null, null])).toEqual([]);
});

test("positionMidi agrees with the chord db's own MIDI", () => {
  const all = Object.values(guitar.chords)
    .flat()
    .flatMap((c) => c.positions);
  const wrong = all.filter((p) => positionMidi(p).join() !== p.midi.join());
  expect(wrong.length).toBe(0);
});

test("notes are spelled for the song's key, an octave above where they sound", () => {
  const a = keyScale("A");
  expect(written(66, a)).toEqual({ key: "f#/5", accidental: undefined });
  expect(written(67, a)).toEqual({ key: "g/5", accidental: "n" });
  expect(written(67, a, true)).toEqual({ key: "g#/5/x2", accidental: undefined });
  const bb = keyScale("Bb");
  expect(written(63, bb)).toEqual({ key: "eb/5", accidental: undefined });
  expect(written(61, bb)).toEqual({ key: "db/5", accidental: "b" });
  expect(written(71, bb)).toEqual({ key: "b/5", accidental: "n" });
  expect([...keyScale("F#m")].sort()).toEqual([...keyScale("A")].sort());
});

const allScales = SCALE_GROUPS.flatMap((g) => g.scales);
const named = (name: string) => allScales.find((s) => s.name === name) ?? allScales[0];

test("scales are spelled for their key, one letter per note", () => {
  expect(noteNames("Bb", named("Major (Ionian)"))).toEqual(["B♭", "C", "D", "E♭", "F", "G", "A"]);
  expect(noteNames("F", named("Major (Ionian)"))).toEqual(["F", "G", "A", "B♭", "C", "D", "E"]);
  expect(noteNames("A", named("Blues"))).toEqual(["A", "C", "D", "E♭", "E", "G"]);
  expect(named("Major blues").steps).toEqual([0, 2, 3, 4, 7, 9]);
});

test("C major has position 3 at the open strings, the lowest on the neck", () => {
  expect([0, 1, 2, 3, 4].map((n) => positionFret("C", named("Major (Ionian)"), n))).toEqual([7, 9, 0, 2, 5]);
});

test("every position of every scale climbs within five frets, with each pitch once and every note of the scale", () => {
  for (const { key } of ROOTS)
    for (const scale of allScales)
      for (let n = 0; n < 5; n++) {
        const box = scalePosition(key, scale, n);
        const pitches = box.map((note) => TUNING[note.string] + note.fret);
        expect(pitches.every((p, i) => i === 0 || p > pitches[i - 1])).toBe(true);
        expect(new Set(pitches.map((p) => p % 12)).size).toBe(scale.steps.length);
        const frets = box.map((note) => note.fret);
        expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(4);
        expect(Math.max(...frets)).toBeLessThanOrEqual(15);
      }
});

test("notes spelled across an octave line keep their written octave", () => {
  expect(written(60, keyScale("C#")).key).toBe("b#/4");
  expect(written(59, keyScale("Gb")).key).toBe("cb/5");
  expect(written(64, keyScale("F#m")).key).toBe("e/5");
});

test("fret numbers per string become MIDI notes, muted strings skipped", () => {
  expect(fretsMidi([null, 3, 2, 0, 1, 0])).toEqual([48, 52, 55, 60, 64]);
  expect(midiName(61)).toBe("C#");
});

test("a note on the neck is spelled as its scale spells it", () => {
  expect(nameIn("A", named("Locrian"), 46)).toBe("Bb");
  expect(nameIn("E", named("Major (Ionian)"), 42)).toBe("F#");
});
