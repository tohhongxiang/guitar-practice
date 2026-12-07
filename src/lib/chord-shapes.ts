// Every chord of the chords database, with its shapes. On its own: the database is large, and only the chords page
// draws from it.
import guitar from "@tombatossals/chords-db/lib/guitar.json";
import { type Chord, classify, QUALITIES, ROOTS, suffixLabel } from "./music";

const rootOrder = (key: string) => ROOTS.findIndex((r) => r.key === key);

export const CHORDS: Chord[] = Object.values(guitar.chords)
  .flat()
  .map((c) => ({
    key: c.key,
    suffix: c.suffix,
    name: c.key + suffixLabel(c.suffix),
    ...classify(c.suffix),
    positions: c.positions,
  }))
  .sort((a, b) => rootOrder(a.key) - rootOrder(b.key) || QUALITIES.indexOf(a.quality) - QUALITIES.indexOf(b.quality));
