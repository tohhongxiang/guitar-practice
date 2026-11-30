import { expect, test } from "bun:test";
import guitar from "@tombatossals/chords-db/lib/guitar.json";
import {
  CHORDS,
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
  scaleTab,
  TUNING,
  written,
} from "./music";

test("A minor pentatonic matches the classic box at fret 5", () => {
  const tab = scaleTab("A", SCALE_GROUPS[1].scales[1]);
  const up = tab.slice(0, 11).map((n) => `${n.string}:${n.fret}`);
  expect(up).toEqual(["0:5", "0:8", "1:5", "1:7", "2:5", "2:7", "3:5", "3:7", "4:5", "4:8", "5:5"]);
  expect(tab.length).toBe(21);
  expect(tab.filter((n) => n.root).map((n) => `${n.string}:${n.fret}`)).toEqual(["0:5", "2:7", "5:5", "2:7", "0:5"]);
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

test("every scale box starts on the root, climbs within five frets and comes back down", () => {
  for (const { key } of ROOTS)
    for (const scale of allScales) {
      const tab = scaleTab(key, scale);
      const pitches = tab.map((n) => TUNING[n.string] + n.fret);
      const up = pitches.slice(0, Math.ceil(pitches.length / 2));
      expect(tab[0]).toMatchObject({ string: 0, root: true });
      expect(up.every((p, i) => i === 0 || p > up[i - 1])).toBe(true);
      expect(pitches).toEqual([...pitches].reverse());
      const frets = tab.map((n) => n.fret);
      expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(4);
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
