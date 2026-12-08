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
