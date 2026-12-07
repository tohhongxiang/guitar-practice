import { expect, test } from "bun:test";
import { SONGS } from "@/lib/library";
import type { Bar, Song } from "@/lib/songs";
import { render } from "./score-render";
import { measurer, measureWith, type Pen } from "./score-svg";
import { loadVexFlow } from "./score-vexflow";
import { stubMeasurements } from "../../test/score";

stubMeasurements();

const fonts = { typed: "monospace", pencil: "cursive" };

/** The rows of a score on a phone, where a row holds one bar, in the order that they are drawn. */
async function phoneRows(song: Song, bars: Bar[], view?: () => number) {
  const VF = await loadVexFlow();
  const measure = measurer(document.createElement("canvas").getContext("2d") as Pen);
  measureWith(VF, measure);
  const input = { song, bars, notation: true, tab: true, lyrics: true, width: 358, barMin: 240 };
  return [...render(VF, measure, fonts, input, view)];
}

/** The drawing of a row without its ids: VexFlow counts them up over all the rows that it draws. */
const plain = (svg: string) => svg.replace(/auto\d+/g, "");

test("a score of one bar a row draws its rows from the bar in view on, then the rows over it", async () => {
  const song = SONGS.find((s) => s.slug === "on-broadway") ?? SONGS[0];
  const bars = song.parts[0].bars.slice(0, 12);
  const drawn = await phoneRows(song, bars, () => 5);
  expect(drawn.map((row) => row.bar)).toEqual([5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3, 4]);
});

test("a row drawn alone is the row of the whole score: its ties, slides and bends come from the bars before", async () => {
  for (const song of SONGS) {
    const bars = song.parts[0].bars;
    const inOrder = await phoneRows(song, bars);
    // Each row from another place than the row before: the last bar first.
    let at = bars.length;
    const alone = await phoneRows(song, bars, () => --at);
    expect(alone.map((row) => row.bar)).toEqual([...bars.keys()].reverse());
    for (const row of alone) {
      const whole = inOrder[row.bar];
      // A boolean: a failed check that prints two drawings is no help.
      expect([song.slug, row.bar, plain(row.svg) === plain(whole.svg)]).toEqual([song.slug, row.bar, true]);
      expect({ ...row, svg: "", notes: row.notes.map((note) => note.x) }).toEqual({
        ...whole,
        svg: "",
        notes: whole.notes.map((note) => note.x),
      });
    }
  }
}, 120_000);
