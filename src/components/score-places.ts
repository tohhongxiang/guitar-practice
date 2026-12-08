import type { SongNote } from "@/lib/songs";

export type NoteMark = Exclude<keyof SongNote, "string" | "fret">;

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
  shown: "tab",
  bend: "tab",
  halfBend: "tab",
  quarterBend: "tab",
  preBend: "tab",
  release: "tab",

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
  touch: "both",
};
