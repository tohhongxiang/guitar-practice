import { type Song, secondsPerSixteenth, unwarp, warp } from "./songs";

function runs(song: Song) {
  const points = (song.video?.sync ?? []).map(({ pos, seconds }) => ({ w: warp(song, pos), s: seconds }));
  if (!points.length) throw new Error(`${song.slug} has no sync points`);
  return points;
}

function rate(points: { w: number; s: number }[], i: number, song: Song) {
  if (points.length < 2) return secondsPerSixteenth(song.bpm, 1);
  const k = Math.min(Math.max(i, 0), points.length - 2);
  const [a, b] = [points[k], points[k + 1]];
  return (b.s - a.s) / (b.w - a.w);
}

export function videoTime(song: Song, pos: number) {
  const points = runs(song);
  const w = warp(song, pos);
  const i = points.findLastIndex((p) => p.w <= w);
  const from = points[Math.max(i, 0)];
  return from.s + (w - from.w) * rate(points, i, song);
}

export function songPos(song: Song, seconds: number) {
  const points = runs(song);
  const i = points.findLastIndex((p) => p.s <= seconds);
  const from = points[Math.max(i, 0)];
  return unwarp(song, from.w + (seconds - from.s) / rate(points, i, song));
}
