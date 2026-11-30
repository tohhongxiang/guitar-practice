// The fonts of the "paper" design, loaded with next/font. Each font sets a CSS variable that tokens.css reads.
// The root layout puts this class string on <html>.
import { Courier_Prime } from "next/font/google";
import localFont from "next/font/local";

// The hand of the sheet: Excalifont (SIL Open Font License 1.1). Two files: Latin and Latin-1, then Latin Extended-A.
// A glyph that the first file does not have comes from the second, because tokens.css names both in one stack.
// The three hand fonts are variable, weight 300 to 700. 400 is the original drawing. variable-hand.py made the other weights.
const hand = localFont({
  src: "./excalifont-latin.woff2",
  weight: "300 700",
  style: "normal",
  variable: "--font-paper-hand",
  display: "swap",
});

const handExt = localFont({
  src: "./excalifont-latin-ext.woff2",
  weight: "300 700",
  style: "normal",
  variable: "--font-paper-hand-ext",
  display: "swap",
  preload: false,
});

// Excalifont has no sharp or flat. This font has the two, drawn from its "#" and "b" (same licence, another name),
// so that they sit on the baseline of the hand and have the weight of its pen.
const accidentals = localFont({
  src: "./accidentals.woff2",
  weight: "300 700",
  style: "normal",
  variable: "--font-paper-accidentals",
  display: "swap",
});

// The typed notes under the hand: labels, controls, sentences and numbers. A typewriter face, clear at small sizes, with even figures.
const typed = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-paper-typed",
  display: "swap",
});

export const fonts = `${hand.variable} ${handExt.variable} ${accidentals.variable} ${typed.variable}`;
