// Writes, for each line of a song's lyrics.txt, its words as the aligner reads them (letters only, lower case) and how
// many letters of each word each syllable takes, and the syllables' text. Prints only counts.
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
      .map((word) => {
        const sung = lyricWords(word, meta?.syllables);
        // Japanese has no letters to count: the aligner reads it as romaji, from the syllables' text.
        return {
          word: letters(word),
          syllables: sung.map((s) => letters(s.text).length),
          texts: sung.map((s) => s.text),
        };
      }),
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
