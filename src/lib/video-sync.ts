import { type Song, secondsPerSixteenth, unwarp, warp } from "./songs";

function runs(song: Song) {
  const points = (song.video?.sync ?? []).map(({ pos, seconds }) => ({ warped: warp(song, pos), seconds }));
  if (!points.length) throw new Error(`${song.slug} has no sync points`);
  return points;
}

function rate(points: { warped: number; seconds: number }[], i: number, song: Song) {
  if (points.length < 2) return secondsPerSixteenth(song.bpm, 1);
  const k = Math.min(Math.max(i, 0), points.length - 2);
  const [a, b] = [points[k], points[k + 1]];
  return (b.seconds - a.seconds) / (b.warped - a.warped);
}

export function videoTime(song: Song, pos: number) {
  const points = runs(song);
  const warped = warp(song, pos);
  const i = points.findLastIndex((p) => p.warped <= warped);
  const from = points[Math.max(i, 0)];
  return from.seconds + (warped - from.warped) * rate(points, i, song);
}

export function songPos(song: Song, seconds: number) {
  const points = runs(song);
  const i = points.findLastIndex((p) => p.seconds <= seconds);
  const from = points[Math.max(i, 0)];
  return unwarp(song, from.warped + (seconds - from.seconds) / rate(points, i, song));
}
