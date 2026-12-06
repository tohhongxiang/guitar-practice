// Writes, for each line of a song's lyrics.txt, its words as the aligner reads them (letters only, lower case) and how
// many letters of each word each syllable takes. Prints only counts.
import { writeFileSync } from "node:fs";
import { filesOf } from "@/lib/library";
import { lyricWords } from "@/lib/songs";

const [slug, out] = process.argv.slice(2);
const f = filesOf(slug);
const meta = f?.metadata as { syllables?: string[] } | undefined;
if (!f?.words) throw new Error("no lyrics.txt");
const letters = (s: string) => s.toLowerCase().replace(/[^a-z']/g, "");
const lines = f.words
  .split("\n")
  .filter((l) => l.trim())
  .map((line) =>
    line
      .trim()
      .split(/\s+/)
      .map((word) => ({
        word: letters(word),
        syllables: lyricWords(word, meta?.syllables).map((s) => letters(s.text).length),
      })),
  );
writeFileSync(out, JSON.stringify(lines));
console.log(
  lines.length,
  "lines,",
  lines.flat().length,
  "words,",
  lines.flat().flatMap((w) => w.syllables).length,
  "syllables",
);
