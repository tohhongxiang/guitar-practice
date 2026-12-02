import { barCount, bpmRange, type Song } from "./songs";
import { queryWords } from "./utils";

/** What the lists of songs show of a song, without its notes: a song page loads only its own notes. */
export type SongCard = Pick<Song, "slug" | "title" | "artist" | "source"> & {
  /** The slowest and the fastest tempo. */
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

/** The order of the songs index. */
export const byTitle = (a: SongCard, b: SongCard) => a.title.localeCompare(b.title);

/** Whether a word of the query is in the song's source. A narrow list shows the source only then. */
export const sourceMatches = (song: SongCard, query: string) =>
  queryWords(query).some((w) => song.source?.toLowerCase().includes(w));

/** The songs with every word of the query in their title, artist or source. */
export function findSongs(songs: SongCard[], query: string) {
  const words = queryWords(query);
  return songs.filter((s) => words.every((w) => `${s.title} ${s.artist} ${s.source ?? ""}`.toLowerCase().includes(w)));
}
