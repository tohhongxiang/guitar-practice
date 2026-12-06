import { expect, test } from "bun:test";
import { loadSong } from "./songs";
import { songPos, videoTime } from "./video-sync";

// 120 bpm: a sixteenth is 0.125 s, a bar of 4/4 2 s.
const song = (sync: { bar: number; seconds: number }[], extra = {}) =>
  loadSong({
    slug: "t",
    title: "T",
    artist: "A",
    bpm: 120,
    key: "C",
    url: "https://www.youtube.com/watch?v=abcdefghijk",
    sync,
    ...extra,
    parts: [{ name: "Guitar", bars: ["e0:16", "e0:16", "e0:16", "e0:16", "e0:16"] }],
  });

test("one sync point: the video keeps the written tempo from it, both ways", () => {
  const s = song([{ bar: 2, seconds: 10 }]);
  expect(videoTime(s, 16)).toBe(10);
  expect(videoTime(s, 0)).toBe(8);
  expect(videoTime(s, 40)).toBe(13);
  expect(songPos(s, 13)).toBe(40);
});

test("between two points the video is stretched to fit them, and goes on at that rate past them", () => {
  // Bars 1 to 3 take 5 s in the video, not 4: a slower cover.
  const s = song([
    { bar: 1, seconds: 3 },
    { bar: 3, seconds: 8 },
  ]);
  expect(videoTime(s, 16)).toBe(5.5);
  expect(videoTime(s, 48)).toBe(10.5);
  expect(videoTime(s, -16)).toBe(0.5);
  for (const pos of [-8, 0, 7, 16, 33, 60]) expect(songPos(s, videoTime(s, pos))).toBeCloseTo(pos, 9);
});

test("a tempo change of the song shows in the video between two points", () => {
  // Bar 3 on is at 60 bpm: each of its bars takes twice as long.
  const s = song(
    [
      { bar: 1, seconds: 0 },
      { bar: 6, seconds: 16 },
    ],
    { tempos: [{ bar: 3, bpm: 60 }] },
  );
  expect(videoTime(s, 32)).toBe(4);
  expect(videoTime(s, 48)).toBe(8);
  expect(songPos(s, 10)).toBe(56);
});

test("sync points need a YouTube video and rising bars and seconds inside the song", () => {
  expect(() => song([{ bar: 1, seconds: 3 }], { url: undefined })).toThrow("YouTube");
  expect(() =>
    song([
      { bar: 2, seconds: 3 },
      { bar: 2, seconds: 5 },
    ]),
  ).toThrow("rising");
  expect(() => song([{ bar: 7, seconds: 3 }])).toThrow("plays 5 bars");
  expect(song([{ bar: 6, seconds: 3 }]).video?.id).toBe("abcdefghijk");
});
