// Where the score is in a song's video, and the other way round. A song's sync points say when some bars start in
// the video; between two points the video keeps the tempo map of the song, stretched to fit them. A cover drifts from
// the written tempo, so the more points, the closer the playhead stays.
import { type Song, secondsPerSixteenth, unwarp, warp } from "./songs";

/** The sync points as straight runs: `w` the time of a point in written sixteenths (warp), `s` its seconds. */
function runs(song: Song) {
  const points = (song.video?.sync ?? []).map(({ pos, seconds }) => ({ w: warp(song, pos), s: seconds }));
  if (!points.length) throw new Error(`${song.slug} has no sync points`);
  return points;
}

/** The rate of the run around `i`, in seconds per written sixteenth: before the first point and after the last one,
 * that of the run next to it, or the written tempo with only one point. */
function rate(points: { w: number; s: number }[], i: number, song: Song) {
  if (points.length < 2) return secondsPerSixteenth(song.bpm, 1);
  const k = Math.min(Math.max(i, 0), points.length - 2);
  const [a, b] = [points[k], points[k + 1]];
  return (b.s - a.s) / (b.w - a.w);
}

/** The seconds into the video where a position of the song (in sixteenths, in playing order) plays. */
export function videoTime(song: Song, pos: number) {
  const points = runs(song);
  const w = warp(song, pos);
  const i = points.findLastIndex((p) => p.w <= w);
  const from = points[Math.max(i, 0)];
  return from.s + (w - from.w) * rate(points, i, song);
}

/** The position of the song that plays at a time in the video. */
export function songPos(song: Song, seconds: number) {
  const points = runs(song);
  const i = points.findLastIndex((p) => p.s <= seconds);
  const from = points[Math.max(i, 0)];
  return unwarp(song, from.w + (seconds - from.s) / rate(points, i, song));
}
