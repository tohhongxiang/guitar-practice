import { barCount, bpmRange, type Song } from "./songs";
import { queryWords } from "./utils";

export type SongCard = Pick<Song, "slug" | "title" | "artist" | "source"> & {
  tempo: readonly [number, number];
  parts: number;
  bars: number;
};

export const cardOf = (song: Song): SongCard => ({
  slug: song.slug,
  title: song.title,
  artist: song.artist,
  ...(song.source && { source: song.source }),
  tempo: bpmRange(song),
  parts: song.parts.length,
  bars: barCount(song.parts[0].bars),
});

export const byTitle = (a: SongCard, b: SongCard) => a.title.localeCompare(b.title);

export const sourceMatches = (song: SongCard, query: string) =>
  queryWords(query).some((w) => song.source?.toLowerCase().includes(w));

export function findSongs(songs: SongCard[], query: string) {
  const words = queryWords(query);
  return songs.filter((s) => words.every((w) => `${s.title} ${s.artist} ${s.source ?? ""}`.toLowerCase().includes(w)));
}
