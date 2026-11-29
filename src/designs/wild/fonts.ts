// The fonts of the "wild" design, loaded with next/font. Each font sets a CSS variable that theme.css reads.
// The root layout puts this class string on <html>.
import { League_Gothic, Libre_Franklin } from "next/font/google";

// Poster lettering: titles, chord names, numerals, nav. One weight, always 20px or more.
const display = League_Gothic({
  subsets: ["latin"],
  variable: "--font-wild-display",
  display: "swap",
});

// The small print of the poster: body text, values, controls.
const text = Libre_Franklin({
  subsets: ["latin"],
  variable: "--font-wild-text",
  display: "swap",
});

export const fonts = `${display.variable} ${text.variable}`;
