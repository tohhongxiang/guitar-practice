import { expect, test } from "bun:test";
import {
  backingRuns,
  backingSong,
  barLength,
  METERS,
  PROGRESSIONS,
  progressionChords,
  progressionLabel,
} from "./improvise";
import { ROOTS, SCALE_GROUPS } from "./music";
import { barStarts, songHits } from "./songs";

const root = (key: string) => ROOTS.find((r) => r.key === key)!;
const [majorPenta, minorPenta, blues, majorBlues] = SCALE_GROUPS[1].scales;

test("a progression spells its chords in the key, and in the relative minor form for a minor scale", () => {
  expect(progressionChords(root("G"), majorPenta, "pop")).toEqual(["G", "D", "Em", "C"]);
  expect(progressionChords(root("E"), minorPenta, "pop")).toEqual(["Em", "C", "G", "D"]);
  expect(progressionChords(root("A"), blues, "rock")).toEqual(["Am", "Dm", "Em", "Dm"]);
  expect(progressionChords(root("C"), majorBlues, "ballad")).toEqual(["C", "Am", "F", "G"]);
  expect(progressionChords(root("A"), minorPenta, "blues")).toEqual("A7 A7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7".split(" "));
  expect(progressionLabel(root("G"), majorPenta, "pop")).toBe("I–V–vi–IV");
  expect(progressionLabel(root("E"), minorPenta, "pop")).toBe("i–VI–III–VII");
  expect(progressionLabel(root("E"), minorPenta, "blues")).toBe("12-bar blues");
});

test("the backing track goes up the five boxes and back down, a run of loops for each box", () => {
  expect(backingRuns(root("A"), minorPenta)).toEqual([3, 4, 0, 1, 2, 1, 0, 4]);
  const song = backingSong(root("G"), majorPenta, "pop", "4/4", 8);
  const { played } = song.parts[0];
  expect(played).toHaveLength(8 * 8 * 4);
  expect(barStarts(played).at(-1)).toBe(8 * 8 * 4 * 16);
});

test("every key, scale, progression and meter makes a track of strummed chords that fill each bar", () => {
  for (const r of ROOTS)
    for (const scale of SCALE_GROUPS[1].scales)
      for (const p of PROGRESSIONS)
        for (const meter of METERS) {
          const song = backingSong(r, scale, p.value, meter, 1);
          const bar = song.parts[0].played[0];
          expect(barStarts([bar])[1]).toBe(barLength(meter));
          expect(bar.events.every((e) => e.notes.length >= 4 && e.notes.every((n) => n.down || n.up))).toBe(true);
        }
});

test("a G bar strums the open G shape, down and up", () => {
  const [bar] = backingSong(root("G"), majorPenta, "pop", "3/4", 1).parts[0].played;
  const hits = songHits([bar], 0, 1);
  expect([...new Set(hits.map((h) => h.midi))].sort()).toEqual([43, 47, 50, 55, 59, 67]);
  expect(bar.events.map((e) => [e.length, e.notes[0].down ? "d" : "U"])).toEqual([
    [4, "d"],
    [2, "d"],
    [2, "U"],
    [2, "d"],
    [2, "U"],
  ]);
});
