// The fonts of the "book" design, loaded with next/font. Each font sets a CSS variable that theme.css reads.
// The root layout puts this class string on <html>.
import { Literata } from "next/font/google";

// The one face of the book: Literata (SIL Open Font License 1.1), a serif drawn for reading on screens.
// A variable font: every weight from one file, with optical sizes for titles and small print.
const serif = Literata({
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
  axes: ["opsz"],
  variable: "--font-book-serif",
  display: "swap",
});

export const fonts = serif.variable;
