import { expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { ZodError } from "zod";
import {
  countInFrom,
  findSongs,
  loadSong,
  noteMidi,
  parseBar,
  parseMarks,
  SONGS,
  schedule,
  songHits,
  tempoRange,
  unwarp,
  warp,
} from "./songs";

test("parseBar reads chords, rests, mutes, triplets and techniques", () => {
  const [chord, rest, mute, legato, scrape] = parseBar("B10+G9:2 r:2 Gx:4/3 D(9)11h~/>bvm.n:1 ps:4");
  expect(chord.notes.map((n) => [n.string, n.fret])).toEqual([
    [4, 10],
    [3, 9],
  ]);
  expect(rest).toMatchObject({ at: 2, length: 2, notes: [] });
  expect(mute).toMatchObject({ at: 4, length: 4 / 3, notes: [{ string: 3, fret: null }] });
  expect(legato.notes[0]).toEqual({
    string: 2,
    fret: 11,
    grace: 9,
    tie: true,
    hammer: true,
    slide: false,
    slideIn: true,
    slideOut: true,
    bend: true,
    halfBend: false,
    release: false,
    vibrato: true,
    palmMute: true,
    letRing: false,
    staccato: true,
    harmonic: true,
  });
  expect(scrape.notes).toMatchObject([{ string: 0, fret: null, scrape: true }]);
  expect(() => parseBar("Q5:2")).toThrow();
});

test("parseMarks places names on events", () => {
  expect(parseMarks("F#m7 E@6 A@44/3")).toEqual([
    { name: "F#m7", at: 0 },
    { name: "E", at: 6 },
    { name: "A", at: 44 / 3 },
  ]);
  expect(parseMarks("")).toEqual([]);
});

test("songHits ties, slides, grace notes and starting mid-song", () => {
  const bars = [{ chords: [], events: parseBar("D7:4 D7~:4 D(5)9s:4 Dx:4") }];
  expect(songHits(bars, 0, 1)).toEqual([
    { midi: 57, at: 0, length: 8 },
    { midi: 55, at: 8, length: 1 },
    { midi: 59, at: 9, length: 3, gain: 0.6, from: 57 },
    { midi: 55, at: 12, length: 4, muted: true },
  ]);
  expect(songHits(bars, 12, 1)).toEqual([{ midi: 55, at: 0, length: 4, muted: true }]);
  expect(songHits([{ chords: [], events: parseBar("A5m:4 A5.:4 ps:8") }], 0, 1)).toEqual([
    { midi: 50, at: 0, length: 4, palmMute: true },
    { midi: 50, at: 4, length: 2 },
    { midi: 40, at: 8, length: 8, scrape: true },
  ]);
  const marked = [
    { chords: [], events: parseBar("D7:4 D9h:12"), dynamics: [{ name: "p" as const, at: 4 }] },
    { chords: [], events: parseBar("D7:16") },
  ];
  expect(songHits(marked, 0, 1).map((h) => h.gain)).toEqual([undefined, 0.6 * 0.55, 0.55]);
});

test("songHits slides one ringing note, slides in from below, and sounds harmonics", () => {
  const hits = (notes: string) => songHits([{ chords: [], events: parseBar(notes) }], 0, 1);
  expect(hits("D7:4 D9s:4 D9~>:8")).toEqual([
    { midi: 57, at: 0, length: 16, glides: [{ at: 4, midi: 59 }], slideOut: true },
  ]);
  expect(hits("B7:8 B5/:8")).toEqual([
    { midi: 66, at: 0, length: 8 },
    { midi: 64, at: 8, length: 8, from: 60 },
  ]);
  expect(hits("D7n:4 A12n:4 G5n+B4:8").map((h) => [h.midi, h.harmonic])).toEqual([
    [69, true],
    [57, true],
    [79, true],
    [63, undefined],
  ]);
});

test("songHits holds let-ring notes until their string is struck again or the run ends", () => {
  const bars = [{ chords: [], events: parseBar("D7l:4 G5l:4 D9l:4 e3:4") }];
  expect(songHits(bars, 0, 1).map((h) => [h.midi, h.at, h.length])).toEqual([
    [57, 0, 8],
    [60, 4, 8],
    [59, 8, 4],
    [67, 12, 4],
  ]);
});

test("parseBar repeats an event with *N", () => {
  expect(parseBar("D7:2*3 r:10").map((e) => [e.at, e.notes.length])).toEqual([
    [0, 1],
    [2, 1],
    [4, 1],
    [6, 0],
  ]);
  expect(() => parseBar("D7")).toThrow("no duration");
});

const file = (bars: unknown[], extra = {}) => ({
  slug: "t",
  title: "T",
  artist: "A",
  bpm: 90,
  key: "C",
  parts: [{ name: "Gtr", bars }],
  ...extra,
});

test("loadSong expands phrases and repeats", () => {
  const song = loadSong(
    file(["@two*2", { chords: "C", notes: "@one", key: "G" }], { phrases: { one: "e0:16", two: ["@one", "r:16"] } }),
  );
  expect(song.parts[0].bars.map((b) => b.events.length)).toEqual([1, 1, 1, 1, 1]);
  expect(song.parts[0].bars[4]).toMatchObject({ chords: [{ name: "C", at: 0 }], key: "G" });
});

test("a capo holds from where it's set, and frets count from it", () => {
  const song = loadSong(
    file(["A0:16", { notes: "A(2)3:16", capo: 2 }, "A3:16", { notes: "A3:16", capo: 0 }], { capo: 5 }),
  );
  const bars = song.parts[0].bars;
  expect([song.capo, ...bars.map((b) => b.capo)]).toEqual([5, 5, 2, 2, undefined]);
  expect(songHits(bars, 0, 1).map((h) => h.midi)).toEqual([50, 49, 50, 50, 48]);
  expect(() => loadSong(file(["e20:16"], { capo: 5 }))).toThrow("has fret 20 above a capo at 5");
});

test("loadSong names every bad bar", () => {
  const issues = (json: unknown) => {
    try {
      loadSong(json);
      return [];
    } catch (e) {
      return e instanceof ZodError ? e.issues.map((i) => i.message) : [];
    }
  };
  expect(
    issues(file(["e0:8", "Q5:16", "@nope", "e0:5*2 e0:6", "e30:16", "e6n:16", { notes: "r:16", dynamics: "loud@20" }])),
  ).toEqual([
    'no phrase "nope"',
    'Gtr bar 1 adds up to 8 sixteenths, not 16: "e0:8"',
    'Gtr bar 2: Bad note "Q5" in "Q5:16"',
    `Gtr bar 3 has a note 5 sixteenths long, which the score can't draw: "e0:5*2 e0:6"`,
    'Gtr bar 4 has fret 30: "e30:16"',
    'Gtr bar 5 has a harmonic at fret 6, not one of 3 4 5 7 9 12 16 19 24: "e6n:16"',
    'Gtr bar 6 places loud outside the bar: "r:16"',
    'Gtr bar 6 has dynamic "loud", not one of pp p mp mf f ff: "r:16"',
  ]);
  expect(issues(file(["@loop"], { phrases: { loop: ["@loop"] } }))).toEqual(['phrase "loop" includes itself']);
  expect(
    issues({
      ...file(["r:16"]),
      parts: [
        { name: "A", bars: ["r:16"] },
        { name: "B", bars: ["r:16", "r:16"] },
      ],
    }),
  ).toEqual(["parts play side by side, so need the same number of bars: A 1, B 2"]);
  expect(issues({ ...file(["r:16"]), bpm: "fast" })).toHaveLength(1);
});

test("every file in src/songs is loaded, named after its slug", () => {
  const files = readdirSync(join(import.meta.dir, "../songs")).filter((f) => f.endsWith(".json"));
  expect(files.sort()).toEqual(SONGS.map((s) => `${s.slug}.json`).sort());
});

test("findSongs matches every word in the title or artist, ignoring case", () => {
  expect(findSongs("").length).toBe(SONGS.length);
  expect(findSongs("paramore  STILL").map((s) => s.slug)).toEqual(["still-into-you"]);
  expect(findSongs("still benson")).toEqual([]);
});

test("schedule counts in four beats and runs the metronome from the next beat, accenting each bar", () => {
  const song = loadSong(file(["e0:16", "e0:16"]));
  const { hits, clicks, lead } = schedule(song, 0, 1, true);
  expect(lead).toBe(16);
  expect(hits.map((h) => [h.part, h.at])).toEqual([
    [0, 16],
    [0, 32],
  ]);
  expect(clicks).toEqual([
    ...[0, 4, 8, 12].map((at) => ({ at, accent: at === 0 })),
    ...[0, 4, 8, 12, 16, 20, 24, 28].map((b) => ({ at: 16 + b, accent: b % 16 === 0, bus: "metronome" })),
  ]);
  const carryOn = schedule(song, 8, 1, false);
  expect(carryOn.lead).toBe(0);
  expect(carryOn.clicks.map((c) => c.at)).toEqual([0, 4, 8, 12, 16, 20]);
});

test("starting off the beat counts in on the beat, so the count-in runs straight into the metronome", () => {
  const song = loadSong(file(["e0:16", "e0:16"]));
  const { clicks, lead } = schedule(song, 2, 1, true);
  expect(lead).toBe(14);
  expect(countInFrom(2)).toBe(-12);
  const beats = clicks.map((c) => c.at);
  expect(beats.slice(0, 6)).toEqual([0, 4, 8, 12, 16, 20]);
});

test("triplets must come in consecutive threes", () => {
  expect(() => loadSong(file(["e0:4/3*3 e0:4 e0:8"]))).not.toThrow();
  expect(() => loadSong(file(["e0:4/3 e0:4 e0:4/3 e0:4/3 e0:4 e0:4"]))).toThrow("has triplets not in threes");
});

test("only real dynamics are accepted, not names an object happens to have", () => {
  expect(() => loadSong(file([{ notes: "r:16", dynamics: "toString@0" }]))).toThrow("toString");
});

test("errors point at the bar entry in the file", () => {
  const paths = (json: unknown) => {
    try {
      loadSong(json);
      return [];
    } catch (e) {
      return e instanceof ZodError ? e.issues.map((i) => i.path.join(".")) : [];
    }
  };
  expect(
    paths(file(["r:16", "@nope", { notes: "@one*2" }, { notes: "r:16", key: "H" }], { phrases: { one: "r:16" } })),
  ).toEqual(["parts.0.bars.3.key"]);
  expect(paths(file(["r:16", "@nope", { notes: "@one*2" }], { phrases: { one: "r:16" } }))).toEqual([
    "parts.0.bars.1",
    "parts.0.bars.2.notes",
  ]);
  expect(paths(file(["@a"], { phrases: { a: ["@b"], b: ["@a"] } }))).toEqual(["phrases.b.0"]);
});

test("noteMidi gives dead notes the chord's register and harmonics their overtone above the capo", () => {
  const [lone] = parseBar("Dx:16")[0].notes;
  expect(noteMidi(lone, [lone])).toBe(55);
  const [mutedInChord, fretted] = parseBar("Dx+G7:16")[0].notes;
  expect(noteMidi(mutedInChord, [mutedInChord, fretted])).toBe(57);
  const [harmonic] = parseBar("e12n:16")[0].notes;
  expect(noteMidi(harmonic, [harmonic], 2)).toBe(64 + 2 + 12);
});

test("starting inside a held note leaves it silent until the next one", () => {
  expect(songHits([{ chords: [], events: parseBar("D7:8 D7~:8") }], 8, 1)).toEqual([]);
});

test("findSongs also searches the source", () => {
  expect(findSongs("rockschool").map((s) => s.slug)).toEqual(["on-broadway"]);
});

test("a half bend rises one fret and a release lets the same note back down", () => {
  const hits = songHits([{ chords: [], events: parseBar("B12u:4 B12r:8 G12:4") }], 0, 1);
  expect(hits[0]).toMatchObject({ midi: 71, bend: 1, length: 12, glides: [{ at: 4, midi: 71 }] });
  expect(hits).toHaveLength(2);
});

test("a tempo change stretches the notes, clicks and clock from its bar on", () => {
  const song = loadSong(file(["e0:16", "e0:16"], { bpm: 120, tempos: [{ bar: 2, bpm: 60 }] }));
  expect([warp(song, 16), warp(song, 32), unwarp(song, 48), unwarp(song, 8)]).toEqual([16, 48, 32, 8]);
  const { hits, clicks } = schedule(song, 0, 1, false);
  expect(hits.map((h) => [h.at, h.length])).toEqual([
    [0, 16],
    [16, 32],
  ]);
  expect(clicks.map((c) => c.at)).toEqual([0, 4, 8, 12, 16, 24, 32, 40]);
  expect(schedule(song, 16, 1, true).lead).toBe(32);
  expect(() => loadSong(file(["e0:16"], { tempos: [{ bar: 2, bpm: 60 }] }))).toThrow("rising bar numbers");
  expect([tempoRange(song), tempoRange(loadSong(file(["e0:16"])))]).toEqual(["60–120 bpm", "90 bpm"]);
});
