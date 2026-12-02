import type { SongNote } from "@/lib/songs";

/** A mark on a note: a technique, a grace note, a trill or a pick scrape. */
export type NoteMark = Exclude<keyof SongNote, "string" | "fret">;

/** The staves that show each mark, as guitar books print them:
 * - "notation": how short or how hard a note is played. The tab has no rhythm. With the notation off, the tab shows it.
 * - "tab": what the hands do: pick strokes, muting, letting ring, tapping, picking a note again, bending. The
 *   notation shows the pitch, except the pitch of a bend: only its arrow on the tab shows that.
 * - "both": a line or a sign along a note or to the next note (ties, slurs, slides, vibrato, rolls, tremolo, trills),
 *   a note more (grace notes), or a head of its own (harmonics).
 * score-places.test.tsx draws each mark and fails where the drawing does not agree. */
export const PLACES: Record<NoteMark, "notation" | "tab" | "both"> = {
  staccato: "notation",
  accent: "notation",

  palmMute: "tab",
  letRing: "tab",
  down: "tab",
  up: "tab",
  tap: "tab",
  fretTap: "tab",
  scrape: "tab",
  repick: "tab",
  // The tied number printed again.
  shown: "tab",
  // A bend changes the pitch but has only its arrow on the tab. A bend in steps (`~b`) adds notes to the notation.
  bend: "tab",
  halfBend: "tab",
  quarterBend: "tab",
  preBend: "tab",
  release: "tab",

  // The curve on the notation. The tab leaves out the tied number.
  tie: "both",
  hammer: "both",
  slide: "both",
  slideIn: "both",
  slideOut: "both",
  slideUp: "both",
  vibrato: "both",
  trill: "both",
  tremolo: "both",
  roll: "both",
  grace: "both",
  graceSlide: "both",
  harmonic: "both",
  artificial: "both",
  pinch: "both",
  // The fret a harmonic touches: printed on the tab, and it moves the head of the notation.
  touch: "both",
};
