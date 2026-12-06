import { describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { ZodError } from "zod";
import {
  along,
  barCount,
  barName,
  barNumber,
  barStarts,
  countIn,
  loadSong,
  loadVersions,
  lyricWords,
  noteMidi,
  playOrder,
  parseBar,
  parseMarks,
  schedule,
  sectionSpan,
  songHits,
  swung,
  tempoRange,
  timeline,
  unwarp,
  warp,
} from "./songs";
import { CARDS, SONGS, versionsOf } from "./library";
import { findSongs } from "./song-cards";

test("parseBar reads chords, rests, mutes, triplets and techniques", () => {
  const [chord, rest, mute, legato, scrape] = parseBar("B10+G9:2 r:2 Gx:4/3 D(9)11h~/>bvm.naw:1 ps:4");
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
    shown: false,
    hammer: true,
    slide: false,
    repick: false,
    slideIn: true,
    slideOut: true,
    slideUp: false,
    bend: true,
    halfBend: false,
    quarterBend: false,
    preBend: false,
    release: false,
    vibrato: true,
    palmMute: true,
    letRing: false,
    staccato: true,
    harmonic: true,
    artificial: false,
    pinch: false,
    tap: false,
    fretTap: false,
    accent: true,
    roll: true,
    down: false,
    up: false,
    tremolo: false,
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
    { chords: [], events: parseBar("D7:4 D9:12"), dynamics: [{ name: "p" as const, at: 4 }] },
    { chords: [], events: parseBar("D7:16") },
  ];
  expect(songHits(marked, 0, 1).map((h) => h.gain)).toEqual([undefined, 0.55, 0.55]);
});

test("a grace note takes the accent and the strum of its note, and keeps it staccato", () => {
  const hits = (notes: string) =>
    songHits([{ chords: [], events: parseBar(notes) }], 0, 1).map(({ midi, at, length, gain }) => [
      midi,
      at,
      length,
      gain,
    ]);
  expect(hits("e(3)5a:4")).toEqual([
    [67, 0, 1, 1.4],
    [69, 1, 3, expect.closeTo(0.84, 6)],
  ]);
  expect(hits("e(3)5.:4")).toEqual([
    [67, 0, 1, undefined],
    [69, 1, 1, 0.6],
  ]);
  // Rolled: the grace note sounds where the roll reaches its string, a quarter of a sixteenth after the string below.
  expect(hits("B5w+e(3)5:4").slice(1)).toEqual([
    [67, 0.25, 1, undefined],
    [69, 1.25, 2.75, 0.6],
  ]);
});

test("songHits slides one ringing note, slides in from below, and sounds harmonics", () => {
  const hits = (notes: string) => songHits([{ chords: [], events: parseBar(notes) }], 0, 1);
  expect(hits("D7:4 D9s:4 D9~>:8")).toEqual([
    { midi: 57, at: 0, length: 16, glides: [{ at: 4, midi: 59 }], slideOff: "down" },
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

test("every file in src/songs is loaded, from the folder and file it's named after", () => {
  const files = readdirSync(join(import.meta.dir, "../songs"), { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith(".json"))
    .map((f) => f.replaceAll("\\", "/"));
  const loaded = SONGS.flatMap(({ slug }) =>
    ["metadata", ...versionsOf(slug).map((s) => s.version)].map((name) => `${slug}/${name}.json`),
  );
  expect(files.sort()).toEqual(loaded.sort());
});

test("versions share the metadata, override it, and can't rename the song", () => {
  const metadata = { title: "T", artist: "A", bpm: 90, key: "C" };
  const parts = [{ name: "Gtr", bars: ["r:16"] }];
  const versions = loadVersions("t", metadata, { studio: { parts }, easy: { parts, bpm: 60, capo: 2 } });
  expect(versions.map((s) => [s.slug, s.version, s.title, s.bpm, s.key, s.capo])).toEqual([
    ["t", "studio", "T", 90, "C", undefined],
    ["t", "easy", "T", 60, "C", 2],
  ]);
  expect(() => loadVersions("t", metadata, { easy: { parts, title: "U" } })).toThrow("t/easy.json can't set title");
  expect(() => loadVersions("t", { ...metadata, parts }, { studio: { parts } })).toThrow("parts");
  expect(versionsOf("nope")).toEqual([]);
});

test("the playhead moves on through each note, up to the next one", () => {
  const events = timeline(loadSong(file(["e0:8 e0:4 e0:4"])).parts[0].bars);
  expect([0, 4, 8, 11, 12, 14, 99].map((p) => along(events, p))).toEqual([0, 0.5, 0, 0.75, 0, 0.5, 1]);
  expect(along(events, -1)).toBe(0);
});

test("a 2/4 bar moves everything after it up, and keeps its downbeat accent", () => {
  const song = loadSong(
    file(["e0:16", { notes: "e0:8", time: "2/4" }, { notes: "e0:16", time: "4/4" }], { tempos: [{ bar: 3, bpm: 45 }] }),
  );
  expect(timeline(song.parts[0].bars).map((e) => e.start)).toEqual([0, 16, 24]);
  expect(warp(song, 40)).toBe(24 + 16 * 2);
  const { clicks } = schedule(song, 0, 1, null);
  expect(clicks).toHaveLength(10);
  expect(clicks.flatMap((c, i) => (c.accent ? [i] : []))).toEqual([0, 4, 6]);
  expect(() => loadSong(file([{ notes: "e0:16", time: "2/4" }]))).toThrow("adds up to 16 sixteenths, not 8");
  const uneven = {
    ...file([]),
    parts: [
      { name: "A", bars: [{ notes: "r:8", time: "2/4" }] },
      { name: "B", bars: [{ notes: "r:8", time: "4/8" }] },
    ],
  };
  expect(() => loadSong(uneven)).toThrow("same time signature");
});

test("findSongs matches every word in the title or artist, ignoring case", () => {
  expect(findSongs(CARDS, "").length).toBe(SONGS.length);
  expect(findSongs(CARDS, "paramore  STILL").map((s) => s.slug)).toEqual(["still-into-you"]);
  expect(findSongs(CARDS, "still benson")).toEqual([]);
});

test("schedule counts in four beats and runs the metronome from the next beat, accenting each bar", () => {
  const song = loadSong(file(["e0:16", "e0:16"]));
  const { hits, clicks, lead } = schedule(song, 0, 1, countIn(song, 0));
  expect(lead).toBe(16);
  expect(hits.map((h) => [h.part, h.at])).toEqual([
    [0, 16],
    [0, 32],
  ]);
  expect(clicks).toEqual([
    ...[0, 4, 8, 12].map((at) => ({ at, accent: at === 0 })),
    ...[0, 4, 8, 12, 16, 20, 24, 28].map((b) => ({ at: 16 + b, accent: b % 16 === 0, bus: "metronome" })),
  ]);
  const carryOn = schedule(song, 8, 1, null);
  expect(carryOn.lead).toBe(0);
  expect(carryOn.clicks.map((c) => c.at)).toEqual([0, 4, 8, 12, 16, 20]);
});

test("starting off the beat counts in on the beat, so the count-in runs straight into the metronome", () => {
  const song = loadSong(file(["e0:2 e0:2 e0:4 e0:8", "e0:16"]));
  const { clicks, lead } = schedule(song, 2, 1, countIn(song, 2));
  expect(lead).toBe(14);
  const count = countIn(song, 2);
  expect(count).toEqual({
    from: -12,
    until: 2,
    beats: [
      { at: -12, n: 2 },
      { at: -8, n: 3 },
      { at: -4, n: 4 },
      { at: 0, n: 1 },
    ],
  });
  // It counts the beats of the bar, 2 3 4 1: its accent falls on the downbeat.
  expect(clicks.slice(0, 6).map((c) => [c.at, c.accent])).toEqual([
    [0, false],
    [4, false],
    [8, false],
    [12, true],
    [16, false],
    [20, false],
  ]);
});

test("a start in a silence counts in as before a pickup, then on through the silence to the first note", () => {
  const counted = (bars: unknown[], from = 0) => {
    const song = loadSong(file(bars));
    const { clicks, lead } = schedule(song, from, 1, countIn(song, from));
    return { lead, clicks: clicks.map((c) => [c.at, c.accent, c.bus]), n: countIn(song, from).beats.map((b) => b.n) };
  };
  // A pickup that is a rest of two beats: 1 2 3 4 1 2, and 3 4 through the rest. The metronome starts at the note.
  const rest = counted([{ notes: "r:8", pickup: true }, "e0:16"]);
  expect(rest.lead).toBe(24);
  expect(rest.n).toEqual([1, 2, 3, 4, 1, 2, 3, 4]);
  expect(rest.clicks.slice(0, 9)).toEqual([
    ...[0, 4, 8, 12, 16, 20, 24, 28].map((at) => [at, at % 16 === 0, undefined]),
    [32, true, "metronome"],
  ]);
  // From a rest on beat 3: the bar before, then 1 2 up to the rest, and 3 4 through it.
  expect(counted(["e0:16", "e0:8 r:8", "e0:16"], 24).n).toEqual([1, 2, 3, 4, 1, 2, 3, 4]);
  // From the middle of a note that rings: one bar, as before a note, but the note does not sound again, so the count
  // goes on to the next note.
  expect(counted(["e0:16", "e0:16"], 20).n).toEqual([2, 3, 4, 1, 2, 3, 4]);
  // A rhythm slash is played: the count stops there.
  expect(counted(["e0:16", "r:16", "/:4*4"], 16).n).toEqual([1, 2, 3, 4, 1, 2, 3, 4]);
  // A rest in one part is not a silence when another part plays.
  const parts = (from: number, end?: number) =>
    countIn(
      loadSong({
        ...file([]),
        parts: [
          { name: "A", bars: ["e0:16", "r:16", "e0:16"] },
          { name: "B", bars: ["e0:16", "r:8 e0:8", "e0:16"] },
        ],
      }),
      from,
      end,
    );
  expect(parts(16).beats.map((b) => b.n)).toEqual([1, 2, 3, 4, 1, 2]);
  // At 24 part B plays: one bar on the beat, as before a note.
  expect(parts(24).beats.map((b) => b.n)).toEqual([3, 4, 1, 2]);
  // The end of a section ends the count.
  expect(parts(16, 20).beats.map((b) => b.n)).toEqual([1, 2, 3, 4, 1]);
});

test("the count-in is one bar of the beats of the bar it leads into", () => {
  const counted = (bars: unknown[], from = 0) => {
    const song = loadSong(file(bars));
    const { clicks, lead } = schedule(song, from, 1, countIn(song, from));
    return { lead, beats: clicks.filter((c) => !c.bus).map((c) => c.at) };
  };
  expect(counted([{ notes: "e0:12", time: "3/4" }])).toEqual({ lead: 12, beats: [0, 4, 8] });
  expect(counted([{ notes: "e0:12", time: "6/8" }])).toEqual({ lead: 12, beats: [0, 6] });
  expect(counted([{ notes: "e0:8", time: "2/4" }])).toEqual({ lead: 8, beats: [0, 4] });
  // Into the second bar, in 3/4 after a bar of 4/4.
  expect(counted(["e0:16", { notes: "e0:12", time: "3/4" }], 16)).toEqual({ lead: 12, beats: [0, 4, 8] });
  // Off the beat in 6/8: it counts in to the next dotted quarter.
  expect(counted([{ notes: "e0:2 e0:4 e0:6", time: "6/8" }], 2)).toEqual({ lead: 8, beats: [0, 6] });
  // Before a pickup: a bar, then the beats before the pickup: 1 2 3 4 1 2 3, and the pickup on 4.
  const sevenBeats = [0, 4, 8, 12, 16, 20, 24];
  expect(counted([{ notes: "e0:4", pickup: true }, "e0:16"])).toEqual({ lead: 28, beats: sevenBeats });
  const sixEight = [
    { notes: "e0:6", pickup: true, time: "6/8" },
    { notes: "e0:12", time: "6/8" },
  ];
  expect(counted(sixEight)).toEqual({ lead: 18, beats: [0, 6, 12] });
  // Two eighths before a bar of 6/8: the count reaches the pickup partway through the second beat of its bar.
  const eighths = [
    { notes: "e0:2 e0:2", pickup: true, time: "6/8" },
    { notes: "e0:12", time: "6/8" },
  ];
  expect(counted(eighths)).toEqual({ lead: 20, beats: [0, 6, 12, 18] });
  // From inside a pickup, and from a pickup of a whole bar.
  expect(counted([{ notes: "e0:2 e0:6", pickup: true }, "e0:16"], 2)).toEqual({ lead: 26, beats: sevenBeats });
  expect(counted([{ notes: "e0:16", pickup: true }, "e0:16"])).toEqual({ lead: 16, beats: [0, 4, 8, 12] });
});

test("triplets must come in consecutive threes", () => {
  expect(() => loadSong(file(["e0:4/3*3 e0:4 e0:8"]))).not.toThrow();
  expect(() => loadSong(file(["e0:4/3 e0:4 e0:4/3 e0:4/3 e0:4 e0:4"]))).toThrow("has triplets not in threes");
  expect(() => loadSong(file(["e0:8/3*3 e0:8"]))).not.toThrow();
  expect(() => loadSong(file(["e0:8/3 e0:4/3*3 e0:4/3 e0:8"]))).toThrow("has triplets not in threes");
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
  expect(findSongs(CARDS, "rockschool").map((s) => s.slug)).toEqual([
    "born-to-be-wild",
    "camden-square",
    "getting-started",
    "good-4-u",
    "is-this-love",
    "knock-on-wood",
    "long-beach-skyline",
    "on-broadway",
    "restless",
  ]);
});

test("a half bend rises one fret and a release lets the same note back down", () => {
  const hits = songHits([{ chords: [], events: parseBar("B12u:4 B12r:8 G12:4") }], 0, 1);
  expect(hits[0]).toMatchObject({ midi: 71, bend: 1, length: 12, glides: [{ at: 4, midi: 71 }] });
  expect(hits).toHaveLength(2);
});

test("a tempo change stretches the notes, clicks and clock from its bar on", () => {
  const song = loadSong(file(["e0:16", "e0:16"], { bpm: 120, tempos: [{ bar: 2, bpm: 60 }] }));
  expect([warp(song, 16), warp(song, 32), unwarp(song, 48), unwarp(song, 8)]).toEqual([16, 48, 32, 8]);
  const { hits, clicks } = schedule(song, 0, 1, null);
  expect(hits.map((h) => [h.at, h.length])).toEqual([
    [0, 16],
    [16, 32],
  ]);
  expect(clicks.map((c) => c.at)).toEqual([0, 4, 8, 12, 16, 24, 32, 40]);
  expect(schedule(song, 16, 1, countIn(song, 16)).lead).toBe(32);
  expect(() => loadSong(file(["e0:16"], { tempos: [{ bar: 2, bpm: 60 }] }))).toThrow("rising bar numbers");
  expect([tempoRange(song), tempoRange(loadSong(file(["e0:16"])))]).toEqual(["60–120 bpm", "90 bpm"]);
});

test("an accent plays louder, and a roll strikes a chord's strings from low to high, ending together", () => {
  const hits = songHits([{ chords: [], events: parseBar("A0w+e0+D2a:16") }], 0, 2);
  expect(hits.map((h) => [h.midi, h.at, h.length, h.gain])).toEqual([
    [45, 0, 32, undefined],
    [64, 1, 31, undefined],
    [52, 0.5, 31.5, 1.4],
  ]);
});

test("a downstroke strums a chord low to high, an upstroke high to low and lighter", () => {
  const [down, up] = [parseBar("A0d+e0+D2:16"), parseBar("A0+e0U+D2:16")].map((events) =>
    songHits([{ chords: [], events }], 0, 2).map((h) => [h.midi, h.at, h.gain]),
  );
  expect(down).toEqual([
    [45, 0, undefined],
    [64, 0.024, undefined],
    [52, 0.012, undefined],
  ]);
  expect(up).toEqual([
    [45, 0.024, 0.85],
    [64, 0, 0.85],
    [52, 0.012, 0.85],
  ]);
});

test("a time signature holds from where it's set, and the metronome counts its beats", () => {
  const song = loadSong(file(["e0:12", "e0:6*2", { notes: "e0:6", time: "3/8" }, "e0:2*3"], { time: "6/8" }));
  expect(song.parts[0].bars.map((b) => b.time)).toEqual(["6/8", "6/8", "3/8", "3/8"]);
  const { clicks } = schedule(song, 0, 1, null);
  expect(clicks.map((c) => [c.at, c.accent])).toEqual([
    [0, true],
    [6, false],
    [12, true],
    [18, false],
    [24, true],
    [26, false],
    [28, false],
    [30, true],
    [32, false],
    [34, false],
  ]);
  expect(() => loadSong(file(["e0:16"], { time: "4/3" }))).toThrow("a time signature like 3/4 or 6/8");
});

test("hammer-ons and pull-offs change the ringing note's pitch at once, and are struck after a rest", () => {
  const hits = (notes: string) => songHits([{ chords: [], events: parseBar(notes) }], 0, 1);
  expect(hits("D7:4 D9h:4 D7h:8")).toEqual([
    {
      midi: 57,
      at: 0,
      length: 16,
      glides: [
        { at: 4, midi: 59, step: true },
        { at: 8, midi: 57, step: true },
      ],
    },
  ]);
  expect(hits("D7.:4 D9h:4 r:8").map((h) => [h.midi, h.at, h.gain])).toEqual([
    [57, 0, undefined],
    [59, 4, 0.6],
  ]);
});

test("quarter and pre-bends, repicked slides, taps, trills and artificial and pinched harmonics", () => {
  const hits = (notes: string) => songHits([{ chords: [], events: parseBar(notes) }], 0, 1);
  expect(hits("G7q:16")).toEqual([{ midi: 62, at: 0, length: 16, bend: 0.5 }]);
  // A pre-bend sounds bent from the start, and its release lets it down to the fretted note.
  expect(hits("G7p:8 G7r:8")).toEqual([{ midi: 64, at: 0, length: 16, glides: [{ at: 8, midi: 62 }] }]);
  expect(hits("G7pu:16")[0].midi).toBe(63);
  expect(hits("G2:8 G4S:8")).toEqual([
    { midi: 57, at: 0, length: 8 },
    { midi: 59, at: 8, length: 8, from: 57 },
  ]);
  expect(hits("B7t:8 B2h:8")).toEqual([{ midi: 66, at: 0, length: 16, glides: [{ at: 8, midi: 61, step: true }] }]);
  expect(hits("B9T:8").map((h) => h.gain)).toEqual([0.6]);
  expect(hits("G5:8 G9T:8")).toEqual([{ midi: 60, at: 0, length: 16, glides: [{ at: 8, midi: 64, step: true }] }]);
  expect(hits("G5-7:2")[0].glides).toEqual([
    { at: 0.5, midi: 62, step: true },
    { at: 1, midi: 60, step: true },
    { at: 1.5, midi: 62, step: true },
  ]);
  expect(hits("D4N:4 G5P:4").map((h) => [h.midi, h.harmonic])).toEqual([
    [66, true],
    [79, true],
  ]);
  // A touch fret says where the harmonic is caught: 7 frets up sounds 19 up, 12 sounds 12, 5 sounds 24.
  expect(hits("D4N11:4 G5P17:4 G5P10:4").map((h) => h.midi)).toEqual([73, 72, 84]);
  // It comes right after N or P, among the other marks in any order.
  expect(hits("D4N11v:4 G5~P17:4 G5P17l:4").map((h) => h.midi)).toEqual([73, 72, 72]);
  expect(() => parseBar("G5v17:4")).toThrow('Bad note "G5v17"');
  expect(() => parseBar("G5N12P17:4")).toThrow("more than one touch fret");
  expect(() => parseBar("G5P11:4")).toThrow("no harmonic 6 frets above the fret");
  expect(() => parseBar("G5-:4")).toThrow();
});

test("tremolo picking strikes every 32nd note, and a tie holds the last stroke", () => {
  const hits = (notes: string) => songHits([{ chords: [], events: parseBar(notes) }], 0, 1);
  expect(hits("G5z:2 G5~:2").map((h) => [h.midi, h.at, h.length])).toEqual([
    [60, 0, 0.5],
    [60, 0.5, 0.5],
    [60, 1, 0.5],
    [60, 1.5, 2.5],
  ]);
});

test("a bend or a slide off goes on across the strokes of a tremolo", () => {
  const hits = (notes: string) => songHits([{ chords: [], events: parseBar(notes) }], 0, 1);
  expect(hits("G5zb:2").map(({ at, bend, into }) => [at, bend, into])).toEqual([
    [0, 2, undefined],
    [0.5, 2, 0.5],
    [1, 2, 1],
    [1.5, 2, 1.5],
  ]);
  expect(hits("G5z>:1").map((h) => h.slideOff)).toEqual([undefined, "down"]);
  // Each stroke of a slide in starts where the slide has got to, not 4 frets down again.
  expect(hits("G5/z:1").map(({ from, into }) => [from, into])).toEqual([
    [56, undefined],
    [56, 0.5],
  ]);
  // A slide into a tied note counts from the start of the tremolo, not from its last stroke.
  expect(hits("G5z:2 G7s:2").at(-1)?.glides).toEqual([{ at: 2, midi: 62 }]);
});

test("schedule times the strokes of a tremolo from the start of the note", () => {
  const song = loadSong(file(["G5zb:2 r:2 r:4 r:8"]));
  expect(schedule(song, 0, 0.25, null).hits.map((h) => [h.at, h.into])).toEqual([
    [0, undefined],
    [0.125, 0.125],
    [0.25, 0.25],
    [0.375, 0.375],
  ]);
});

const bar = (extra = {}) => ({ chords: [], events: [], ...extra });

test("playOrder takes repeats once, chooses endings, and follows D.S. and D.C. jumps", () => {
  expect(playOrder([bar(), bar({ repeat: "start" }), bar({ repeat: "end" }), bar()])).toEqual([0, 1, 2, 1, 2, 3]);
  expect(playOrder([bar({ repeat: "both" }), bar({ repeat: "end" })])).toEqual([0, 0, 1, 1]);
  expect(playOrder([bar({ repeat: "start" }), bar({ ending: 1, repeat: "end" }), bar({ ending: 2 }), bar()])).toEqual([
    0, 1, 0, 2, 3,
  ]);
  expect(
    playOrder([bar(), bar({ ending: 1, repeat: "end" }), bar({ ending: 2, repeat: "end" }), bar({ ending: 3 })]),
  ).toEqual([0, 1, 0, 2, 0, 3]);
  // D.S. al Coda: back to the sign, repeats played once, then from "To Coda" to the coda.
  expect(
    playOrder([
      bar(),
      bar({ segno: true, repeat: "start" }),
      bar({ toCoda: true, repeat: "end" }),
      bar({ jump: "D.S. al Coda" }),
      bar({ coda: true }),
    ]),
  ).toEqual([0, 1, 2, 1, 2, 3, 1, 2, 4]);
  // D.C. al Fine: back to the start, then only the last ending, up to Fine.
  expect(
    playOrder([
      bar({ repeat: "start" }),
      bar({ ending: 1, repeat: "end" }),
      bar({ ending: 2, fine: true }),
      bar({ jump: "D.C. al Fine" }),
    ]),
  ).toEqual([0, 1, 0, 2, 3, 0, 2]);
  // A coda before its "To Coda" (or on the same bar) is never jumped back to: the order ends.
  const early = [bar({ segno: true }), bar({ coda: true }), bar({ toCoda: true }), bar({ jump: "D.S. al Coda" })];
  expect(playOrder(early)).toEqual([0, 1, 2, 3, 0, 1, 2]);
  expect(playOrder([bar({ toCoda: true, coda: true }), bar({ jump: "D.C. al Coda" })])).toEqual([0, 1, 0]);
});

test("a song plays its bars in playing order and checks its jumps", () => {
  const song = loadSong(
    file([
      { notes: "e0:16", repeat: "start" },
      { notes: "e1:16", ending: 1, repeat: "end" },
      { notes: "e3:16", ending: 2 },
    ]),
  );
  expect(song.parts[0].bars.map((b) => b.events[0].notes[0].fret)).toEqual([0, 1, 3]);
  expect(song.parts[0].played.map((b) => b.events[0].notes[0].fret)).toEqual([0, 1, 0, 3]);
  expect(schedule(song, 0, 1, null).hits.map((h) => h.at)).toEqual([0, 16, 32, 48]);
  expect(() => loadSong(file([{ notes: "e0:16", jump: "D.S. al Coda" }]))).toThrow(/no bar with .*segno/);
  expect(() =>
    loadSong(
      file([
        { notes: "e0:16", coda: true },
        { notes: "e0:16", toCoda: true, jump: "D.C. al Coda" },
      ]),
    ),
  ).toThrow(/coda.. bar before its ..toCoda/);
});

test("a section plays from where its first bar first plays to where its last bar next ends", () => {
  const [part] = loadSong(
    file([
      { notes: "e0:16", repeat: "start" },
      { notes: "e1:16", ending: 1, repeat: "end" },
      { notes: "e3:16", ending: 2 },
    ]),
  ).parts;
  // The bars play 1 2 1 3.
  expect(sectionSpan(part, { from: 0, to: 0 })).toEqual({ start: 0, end: 16 });
  expect(sectionSpan(part, { from: 0, to: 1 })).toEqual({ start: 0, end: 32 });
  // Bar 3 plays after the repeat: the section holds the repeat.
  expect(sectionSpan(part, { from: 1, to: 2 })).toEqual({ start: 16, end: 64 });
  expect(sectionSpan(part, { from: 1, to: 9 })).toBeNull();
});

test("schedule leaves out the notes and the clicks from `until` on", () => {
  const song = loadSong(file(["e0:8 e1:8", "e2:16", "e3:16"]));
  const { hits, clicks } = schedule(song, 8, 1, null, 32);
  expect(hits.map((h) => h.at)).toEqual([0, 8]);
  expect(clicks.map((c) => c.at)).toEqual([0, 4, 8, 12, 16, 20]);
});

test("a swung beat plays its two eighths as a triplet quarter and eighth, and leaves triplets as written", () => {
  expect([0, 2, 4, 6].map(swung)).toEqual([0, 8 / 3, 4, 4 + 8 / 3]);
  expect(swung(8 / 3)).toBe(8 / 3);
  const hits = songHits([{ chords: [], events: parseBar("e0:2*2 e0:12") }], 0, 1, swung);
  expect(hits.map((h) => h.at)).toEqual([0, 8 / 3, 4]);
  expect(hits[0].length).toBeCloseTo(8 / 3);
});

test("a slid grace note is one note that glides, and a slide up off a note rises", () => {
  const hits = (notes: string) => songHits([{ chords: [], events: parseBar(notes) }], 0, 1);
  expect(hits("G(4s)6:16")).toEqual([{ midi: 61, at: 0, length: 16, from: 59 }]);
  expect(hits("B5<:16")[0].slideOff).toBe("up");
});

test("a slash is silent and is not a rest", () => {
  const events = parseBar("/:4*3 /~:4");
  expect(events.map((e) => e.slash)).toEqual(["struck", "struck", "struck", "tied"]);
  expect(songHits([{ chords: [], events }], 0, 1)).toEqual([]);
});

test("a pickup is as short as its notes and takes no bar number", () => {
  const [{ bars }] = loadSong(file([{ notes: "r:4", pickup: true }, "e0:16"])).parts;
  expect(barStarts(bars)).toEqual([0, 4, 20]);
  expect([0, 1].map((i) => barNumber(bars, i))).toEqual([0, 1]);
  expect(() => loadSong(file([{ notes: "r:16 r:4", pickup: true }, "e0:16"]))).toThrow("more than one bar");
  // A swung song counts its eighths from its start: its pickup is whole quarter notes.
  expect(() => loadSong(file([{ notes: "r:2", pickup: true }, "e0:16"]))).not.toThrow();
  expect(() => loadSong(file([{ notes: "r:2", pickup: true }, "e0:16"], { swing: true }))).toThrow(
    "not whole quarter notes",
  );
  expect(() => loadSong(file(["e0:16", { notes: "r:4", pickup: true }]))).toThrow("only the first bar");
  // Two eighths before a bar of 6/8: the metronome counts the pickup's beats back from its end, none here.
  const sixEight = loadSong(
    file([
      { notes: "e0:2 e0:2", pickup: true, time: "6/8" },
      { notes: "e0:12", time: "6/8" },
    ]),
  );
  expect(schedule(sixEight, 0, 1, null).clicks.map((c) => [c.at, c.accent])).toEqual([
    [4, true],
    [10, false],
  ]);
  // The metronome accents the first full bar, not the pickup.
  const song = loadSong(file([{ notes: "r:4", pickup: true }, "e0:16"]));
  expect(schedule(song, 0, 1, null).clicks.map((c) => [c.at, c.accent])).toEqual([
    [0, false],
    [4, true],
    [8, false],
    [12, false],
    [16, false],
  ]);
});

test("a repeat plays as often as it says", () => {
  const bars = [{ notes: "e0:16", repeat: "both", times: 3 }, "e1:16"];
  expect(loadSong(file(bars)).parts[0].played).toHaveLength(4);
  expect(() => loadSong(file([{ notes: "e0:16", times: 3 }]))).toThrow("ends no repeat");
});

test("a one-bar repeat sign plays the bar before it again, and has no notes of its own", () => {
  const [, again] = loadSong(file(["e0:8 e1:8", { simile: true }])).parts[0].bars;
  expect(again.events.map((e) => e.notes[0].fret)).toEqual([0, 1]);
  expect(() => loadSong(file(["e0:16", { notes: "e0:16", simile: true }]))).toThrow("no notes of its own");
  expect(() => loadSong(file([{ simile: true }]))).toThrow("comes after another bar");
});

test("parts with pickups of different lengths do not load", () => {
  const parts = [
    { name: "A", bars: [{ notes: "r:4", pickup: true }, "e0:16"] },
    { name: "B", bars: [{ notes: "r:8", pickup: true }, "e0:16"] },
  ];
  expect(() => loadSong(file([], { parts }))).toThrow("same time signature and length");
});

test("a pickup is named as such, and the bars after it by their printed numbers", () => {
  const [{ bars }] = loadSong(file([{ notes: "r:4", pickup: true }, "e0:16", "e0:16"])).parts;
  expect([0, 1, 2].map((i) => barName(bars, i))).toEqual(["pickup", "bar 1", "bar 2"]);
  expect(barCount(bars)).toBe(2);
});

test("a swung song's events start where they sound", () => {
  const bars = [{ chords: [], events: parseBar("e0:2*8") }];
  expect(timeline(bars, swung).map((e) => e.start)).toEqual([0, 8 / 3, 4, 4 + 8 / 3, 8, 8 + 8 / 3, 12, 12 + 8 / 3]);
});

test("a bend on a tied note comes after the pick, and its release lets it down", () => {
  const [hit, ...rest] = songHits([{ chords: [], events: parseBar("B7:2 B7~u:2 B7r:4") }], 0, 1);
  expect(rest).toEqual([]);
  expect(hit).toMatchObject({
    midi: 66,
    length: 8,
    glides: [
      { at: 2, midi: 67 },
      { at: 4, midi: 66 },
    ],
  });
  expect(hit.bend).toBeUndefined();
});

test("only a tied note is printed again in brackets", () => {
  expect(parseBar("G6~=:16")[0].notes[0]).toMatchObject({ tie: true, shown: true });
  expect(() => loadSong(file(["G6:8 G6~=:8"]))).not.toThrow();
  expect(() => loadSong(file(["G6=:16"]))).toThrow("not tied");
});

test("vibrato that starts on a slid or tied note starts there", () => {
  const hits = (notes: string) => songHits([{ chords: [], events: parseBar(notes) }], 0, 1);
  expect(hits("D7:4 D9sv:12")).toEqual([
    { midi: 57, at: 0, length: 16, glides: [{ at: 4, midi: 59 }], vibratoFrom: 4 },
  ]);
  expect(hits("D7v:4 D7~v:12")[0].vibratoFrom).toBe(0);
});

describe("lyrics", () => {
  const base = { slug: "t", title: "T", artist: "A", bpm: 100, key: "C" };
  const sung = (words: string | undefined, places: string[], bars = ["e0:16", "e0:16"]) =>
    loadSong({ ...base, words, lyrics: places, parts: [{ name: "Guitar", bars }] });

  test("each word of lyrics.txt goes to its bar and place; a blank line is not a line", () => {
    const song = sung("Rain on\n\nthe roof\n", ["1:0 8", "1:12 2:4"]);
    const [one, two] = song.parts[0].bars;
    expect(one.lyrics).toEqual([
      [
        { text: "Rain", at: 0, joined: false },
        { text: "on", at: 8, joined: false },
        { text: "the", at: 12, joined: false },
      ],
    ]);
    expect(two.lyrics).toEqual([[{ text: "roof", at: 4, joined: false }]]);
  });

  test("a hyphen between letters splits a word into syllables, and one at the end joins the next line", () => {
    expect(lyricWords("Win-dow sill-")).toEqual([
      { text: "Win", joined: true },
      { text: "dow", joined: false },
      { text: "sill", joined: true },
    ]);
  });

  test("a word in the syllables of the song is sung in them, with its case and its stops kept", () => {
    expect(lyricWords("Rainy, rainy day", ["rain-y"])).toEqual([
      { text: "Rain", joined: true },
      { text: "y,", joined: false },
      { text: "rain", joined: true },
      { text: "y", joined: false },
      { text: "day", joined: false },
    ]);
  });

  test("Japanese is sung a kana or a kanji at a time, small kana and stops kept with it", () => {
    expect(lyricWords("「きょう」は天気ー! OK").map((s) => s.text)).toEqual([
      "「きょ",
      "う」",
      "は",
      "天",
      "気ー!",
      "OK",
    ]);
    expect(lyricWords("きょう").every((s) => !s.joined)).toBe(true);
  });

  test("no lyrics.txt, no lyrics: the places stay unused", () => {
    expect(sung(undefined, ["1:0"]).parts[0].bars[0].lyrics).toBeUndefined();
  });

  test("the words and the places have to agree", () => {
    expect(() => sung("Rain on", ["1:0"])).toThrow("line 1 of lyrics.txt sings 2 syllables, and has 1 places");
    expect(() => sung("Rain\nSnow", ["1:0"])).toThrow("lyrics.txt has 2 lines");
    expect(() => sung("Rain", ["3:0"])).toThrow("bar 3, which the song does not have");
    expect(() => sung("Rain", ["1:16"])).toThrow("outside bar 1");
  });
});
