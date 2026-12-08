import { expect, test } from "bun:test";
import { drawBars, drawnWidth, stubMeasurements } from "../../test/score";
import { SKELETON } from "./score";

stubMeasurements();

const NOTATION = "[data-row] .vf-notation";
const TAB_STAFF = "[data-row] .vf-tabstaff";
const TAB = "[data-row] .vf-tabmarks";
const OVER = "[data-row] svg";
const FRET_NUMBER = ".vf-tabnote > rect + text";
const PALM_MUTE_END = `${OVER} > rect[height="5"]`;

const all = (root: ParentNode, selector: string) => [...root.querySelectorAll(selector)];
const count = (root: ParentNode, selector: string) => root.querySelectorAll(selector).length;
const num = (el: Element, name: string) => Number(el.getAttribute(name));
const nums = (path: Element) => (path.getAttribute("d") ?? "").match(/-?[\d.]+/g)?.map(Number) ?? [];
const isStraightLine = (pathNumbers: number[]) => pathNumbers.length === 4;
const lines = (root: ParentNode, group: string) =>
  all(root, `${group} > path`)
    .map(nums)
    .filter(isStraightLine)
    .sort((a, b) => a[0] - b[0]);
const curves = (root: ParentNode, group: string) =>
  all(root, `${group} .vf-stavetie path`).map((path) => {
    const [x0, y0, , cy, x1, y1, , outerCy] = nums(path);
    return { x0, y0, cy, x1, y1, outerCy };
  });
const texts = (root: ParentNode, selector = "[data-row] text") => all(root, selector).map((el) => el.textContent);
const times = (list: unknown[], item: unknown) => list.filter((x) => x === item).length;
const heads = (root: ParentNode) =>
  all(root, `${NOTATION} .vf-notehead`).map((head) => {
    const glyph = head.querySelector(":scope > text") as Element;
    return {
      x: num(glyph, "x"),
      y: num(glyph, "y"),
      glyph: glyph.textContent,
      signs: count(head, ":scope > text") - 1,
    };
  });
const frets = (root: ParentNode) =>
  all(root, `${TAB} ${FRET_NUMBER}`).map((el) => ({
    x: num(el, "x"),
    right: num(el, "x") + drawnWidth(el),
    y: num(el, "y"),
    text: el.textContent,
  }));
const staffLines = (root: ParentNode, group: string) =>
  all(root, `${group} > .vf-stave > path`)
    .map((path) => nums(path)[1])
    .filter((y, i, ys) => ys.indexOf(y) === i)
    .sort((a, b) => a - b);

test("a tie is one curve on the notation and nothing on the tab", async () => {
  const score = await drawBars(["e5:8 e5~:8"]);
  expect(count(score, `${NOTATION} .vf-stavetie`)).toBe(1);
  expect(count(score, `${TAB} .vf-stavetie`)).toBe(0);
  expect(count(score, `${TAB} > path`)).toBe(0);
  expect(frets(score).map((f) => f.text)).toEqual(["5"]);
});

test("the ties of a chord part: the upper tie bends up and the lower tie bends down", async () => {
  const score = await drawBars(["e5+B5:8 e5~+B5~:8"]);
  const [upper, lower] = curves(score, NOTATION).sort((a, b) => a.y0 - b.y0);
  expect(curves(score, NOTATION)).toHaveLength(2);
  expect(upper.cy).toBeLessThan(upper.y0);
  expect(lower.cy).toBeGreaterThan(lower.y0);
});

test("a hammer-on is one curve on each staff, with one H over the tab", async () => {
  const score = await drawBars(["G5:8 G7h:8"]);
  expect(count(score, `${NOTATION} .vf-stavetie`)).toBe(1);
  const [curve] = curves(score, TAB);
  expect(curves(score, TAB)).toHaveLength(1);
  const letter = all(score, `${OVER} > text`).find((el) => el.textContent === "H") as Element;
  expect(times(texts(score), "H")).toBe(1);
  expect(num(letter, "x")).toBeGreaterThan(curve.x0);
  expect(num(letter, "x")).toBeLessThan(curve.x1);
});

test("the pull-offs of a chord have a curve each and one P", async () => {
  const score = await drawBars(["G7+B7:8 G5h+B5h:8"]);
  expect(curves(score, TAB)).toHaveLength(2);
  expect(times(texts(score), "P")).toBe(1);
  expect(times(texts(score), "H")).toBe(0);
});

test("a slide is a straight line between the two heads of the notation, with no curve", async () => {
  const score = await drawBars(["G5:8 G7s:8"]);
  const [from, to] = heads(score);
  expect(lines(score, NOTATION)).toHaveLength(1);
  const [[x0, y0, x1, y1]] = lines(score, NOTATION);
  expect(x0).toBeGreaterThan(from.x);
  expect(x1).toBeLessThan(to.x);
  expect([y0, y1]).toEqual([from.y, to.y]);
  expect(count(score, ".vf-stavetie")).toBe(0);
});

test("a slide on the tab goes from one number to the other, 2px clear of each", async () => {
  const score = await drawBars(["G5:8 G7s:8"], { notation: false });
  const [from, to] = frets(score);
  expect(lines(score, TAB)).toHaveLength(1);
  const [[x0, y0, x1, y1]] = lines(score, TAB);
  expect(x0).toBe(from.right + 2);
  expect(x1).toBe(to.x - 2);
  expect(y1).toBeLessThan(y0);
});

test("a chord that slides and is picked again has one RP", async () => {
  const score = await drawBars(["G5+B5:8 G7S+B7S:8"]);
  expect(times(texts(score), "RP")).toBe(1);
  expect(lines(score, TAB)).toHaveLength(2);
});

test("a slide in, a slide off and a slide up are short lines by the note on both staves", async () => {
  const score = await drawBars(["G7/:4 G7>:4 G7<:8"]);
  for (const [group, places] of [
    [NOTATION, heads(score)],
    [TAB, frets(score)],
  ] as const) {
    const [into, off, up] = lines(score, group);
    expect(lines(score, group)).toHaveLength(3);
    expect(into[2]).toBeLessThan(places[0].x);
    expect(into[3]).toBeLessThan(into[1]);
    expect(off[0]).toBeGreaterThan(places[1].x);
    expect(off[3]).toBeGreaterThan(off[1]);
    expect(up[0]).toBeGreaterThan(places[2].x);
    expect(up[3]).toBeLessThan(up[1]);
    for (const line of [into, off, up]) expect(line[2] - line[0]).toBeLessThan(20);
  }
});

test("a slide off a tied note is drawn on the tab, where the note has no number", async () => {
  const score = await drawBars(["B12:8 B12~>:8"]);
  const [, held] = heads(score);
  expect(frets(score).map((f) => f.text)).toEqual(["12"]);
  expect(lines(score, TAB)).toHaveLength(1);
  const [[x0, y0, , y1]] = lines(score, TAB);
  expect(x0).toBeGreaterThan(held.x);
  expect(y1).toBeGreaterThan(y0);
  expect(Math.abs((y0 + y1) / 2 - staffLines(score, TAB_STAFF)[1])).toBeLessThan(1);
});

test("one grace note has one slur, curved under the heads", async () => {
  const score = await drawBars(["B(5)7:16"]);
  const [slur] = curves(score, NOTATION);
  expect(curves(score, NOTATION)).toHaveLength(1);
  expect(slur.cy).toBeGreaterThan(Math.max(slur.y0, slur.y1));
  expect(Math.min(slur.y0, slur.y1)).toBeGreaterThan(Math.max(...heads(score).map((h) => h.y)));
  const [onTab] = curves(score, TAB);
  expect(curves(score, TAB)).toHaveLength(1);
  expect(onTab.cy).toBeLessThan(onTab.y0);
  expect(onTab.y0).toBeLessThan(Math.min(...frets(score).map((f) => f.y)));
  const bStringY = staffLines(score, TAB_STAFF)[1] - 0.5;
  expect(bStringY - onTab.y0).toBe(5);
  expect(onTab.y0 - onTab.outerCy).toBe(12);
});

test("a grace chord is one grace note with a head for each string, and one slur over its top head", async () => {
  const score = await drawBars(["e(4)5+G(5)6:16"]);
  expect(count(score, `${NOTATION} .vf-stavenote .vf-stavenote`)).toBe(1);
  const graceHeads = all(score, `${NOTATION} .vf-stavenote .vf-stavenote .vf-notehead`).map((head) =>
    num(head.querySelector("text") as Element, "y"),
  );
  expect(graceHeads).toHaveLength(2);
  const [slur] = curves(score, NOTATION);
  expect(curves(score, NOTATION)).toHaveLength(1);
  expect(slur.cy).toBeLessThan(Math.min(slur.y0, slur.y1));
  expect(slur.y0).toBeLessThan(Math.min(...graceHeads));
  const [onTab] = curves(score, TAB);
  expect(curves(score, TAB)).toHaveLength(1);
  expect(onTab.y0).toBeLessThan(Math.min(...frets(score).map((f) => f.y)));
});

test("a grace slur ends at the fret of a trill, not at the other fret printed after it", async () => {
  const slurEndFromNumberLeft = async (bar: string) => {
    const score = await drawBars([bar], { notation: false });
    const main = frets(score).find((f) => f.text?.startsWith("7"));
    const [slur] = curves(score, TAB);
    return Math.max(slur.x0, slur.x1) - (main?.x ?? NaN);
  };
  expect(await slurEndFromNumberLeft("G(5)7-9:16")).toBe(await slurEndFromNumberLeft("G(5)7:16"));
});

test("a grace note that slides has a straight line to its note on both staves, and no slur", async () => {
  const score = await drawBars(["G(4s)6:16"]);
  expect(count(score, ".vf-stavetie")).toBe(0);
  for (const [group, places] of [
    [NOTATION, heads(score).sort((a, b) => a.x - b.x)],
    [TAB, frets(score).sort((a, b) => a.x - b.x)],
  ] as const) {
    expect(lines(score, group)).toHaveLength(1);
    const [[x0, y0, x1, y1]] = lines(score, group);
    expect(x0).toBeGreaterThan(places[0].x);
    expect(x0).toBeLessThan(x1);
    expect(x1).toBeLessThan(places[1].x);
    expect(y1).toBeLessThan(y0);
  }
});

test("a slide and a tie from the row before start at the left of their note, in their own row", async () => {
  const score = await drawBars(Array<string>(9).fill("G5s+e3~:8 G7s+e3~:8"));
  const rows = all(score, "[data-row]");
  expect(rows.length).toBeGreaterThan(1);
  const row = rows[1];
  const [head] = heads(row);
  const [number] = frets(row);
  const [fromBefore, inRow] = lines(row, NOTATION);
  expect(fromBefore[2]).toBeLessThan(head.x);
  expect(fromBefore[2] - fromBefore[0]).toBe(20);
  expect(fromBefore[2] - fromBefore[0]).toBeLessThan(inRow[2] - inRow[0]);
  expect(lines(row, TAB)[0][2]).toBe(number.x - 2);
  const [tie, tieInRow] = curves(row, NOTATION).sort((a, b) => a.x0 - b.x0);
  expect(tie.x1).toBeLessThan(head.x + 1);
  expect(tie.x0).toBeLessThan(tie.x1);
  expect(tie.x1 - tie.x0).toBeLessThan(tieInRow.x1 - tieInRow.x0);
});

test("a bend has an arrow on the tab, with how far it goes", async () => {
  const score = await drawBars(["G7b:8 G7r:8"]);
  const arrow = all(score, `${TAB} .vf-tabnote > path`).map((path) => path.getAttribute("d") ?? "");
  expect(arrow.filter((d) => d.includes("Q"))).toHaveLength(2);
  expect(times(texts(score), "full")).toBe(1);
  expect(frets(score).map((f) => f.text)).toEqual(["7"]);
});

test("an artificial or pinched harmonic prints the fret it touches", async () => {
  const score = await drawBars(["D4N:4 D4N11:4 G5P:4 G5P17:4"]);
  expect(texts(score).filter((t) => /^[AP]H/.test(t ?? ""))).toEqual(["AH 16", "AH 11", "PH", "PH 17"]);
});

test("a bend in steps prints the frets it sounds at, and its notes on the notation", async () => {
  const score = await drawBars(["G9:4 G9~b:4 G9r:8"]);
  expect(frets(score).map((f) => f.text)).toEqual(["9", "(11)", "(9)"]);
  expect(times(texts(score), "BU")).toBe(1);
  expect(times(texts(score), "BD")).toBe(1);
  const [picked, bent, released] = heads(score);
  expect(heads(score)).toHaveLength(3);
  expect(bent.y).toBeLessThan(picked.y);
  expect(released.y).toBe(picked.y);
  expect([picked.signs, bent.signs, released.signs]).toEqual([0, 1, 0]);
});

test("a tied note that the tab prints again is in square brackets", async () => {
  const score = await drawBars(["G6:8 G6~=:8"]);
  expect(frets(score).map((f) => f.text)).toEqual(["6", "[6]"]);
});

test("vibrato is one wavy line as long as its notes, and one more over the notation, above the tie", async () => {
  const waves = (score: HTMLElement) =>
    all(score, `${OVER} > path`)
      .map(nums)
      .filter((d) => d.length > 4)
      .map((d) => ({ x0: d[0], x1: d[d.length - 2], y: d[1] }))
      .sort((a, b) => a.y - b.y);
  const score = await drawBars(["B12v:8 B12~v:8"]);
  const [first, tied] = heads(score);
  const [tie] = curves(score, NOTATION);
  expect(waves(score)).toHaveLength(2);
  const [overNotation, overTab] = waves(score);
  for (const wave of [overNotation, overTab]) {
    expect(wave.x0).toBeLessThan(first.x);
    expect(wave.x1).toBeGreaterThan(tied.x);
  }
  expect(overNotation.y).toBeLessThan(Math.min(tie.y0, first.y));
  expect(overTab.y).toBeGreaterThan(staffLines(score, NOTATION)[4]);
  expect(overTab.y).toBeLessThan(staffLines(score, TAB_STAFF)[0]);
  expect(waves(await drawBars(["B12v:8 B12~v:8"], { notation: false }))).toHaveLength(1);
});

test("staccato and accent are on the notation only, and on the tab when the notation is off", async () => {
  const marksOnTab = (score: HTMLElement) => all(score, `${TAB} .vf-tabnote`).map((note) => count(note, "text") - 1);
  const score = await drawBars(["e5.:8 e5a:8"]);
  expect(heads(score).map((h) => h.signs)).toEqual([1, 1]);
  expect(marksOnTab(score)).toEqual([0, 0]);
  expect(marksOnTab(await drawBars(["e5.:8 e5a:8"], { notation: false }))).toEqual([1, 1]);
});

test("a let ring line ends at a rest", async () => {
  const score = await drawBars(["B5l:8 r:8", "B5l:16"]);
  expect(times(texts(score), "let ring")).toBe(2);
});

test("a run of palm-muted notes has one P.M. line over all of it", async () => {
  const score = await drawBars(["E0m:2*8"]);
  const numbers = frets(score);
  expect(numbers).toHaveLength(8);
  expect(times(texts(score), "P.M.")).toBe(1);
  const ends = all(score, PALM_MUTE_END);
  expect(ends).toHaveLength(1);
  expect(num(ends[0], "x")).toBeGreaterThan(numbers[7].x);
  const dash = all(score, `${OVER} > rect[height="1"]`)[0];
  expect(num(ends[0], "y") + num(ends[0], "height") / 2).toBe(num(dash, "y") + num(dash, "height") / 2);
});

test("a rest that fills the bar is in the middle of the bar and hangs from the fourth line", async () => {
  const score = await drawBars(["r:16"]);
  const [rest] = heads(score);
  expect(heads(score)).toHaveLength(1);
  const width = num(score.querySelector(OVER) as Element, "width");
  expect(rest.x).toBeGreaterThan(width * 0.4);
  expect(rest.x).toBeLessThan(width * 0.6);
  expect(rest.y + 0.5).toBe(staffLines(score, NOTATION)[1]);
});

test("slashes have no stem, a long slash is a diamond, and a tied slash has a tie", async () => {
  const score = await drawBars(["/:4*4", "/:16", "/~:16", "D12n:16"]);
  const glyphs = heads(score).map((h) => h.glyph);
  expect(glyphs).toHaveLength(7);
  expect(count(score, `${NOTATION} .vf-stem[stroke=transparent]`)).toBe(4);
  expect(new Set(glyphs.slice(0, 4)).size).toBe(1);
  expect(glyphs.slice(4, 6)).toEqual([glyphs[6], glyphs[6]]);
  expect(glyphs[6]).not.toBe(glyphs[0]);
  const [tie] = curves(score, NOTATION);
  expect(curves(score, NOTATION)).toHaveLength(1);
  expect(tie.x0).toBeGreaterThan(heads(score)[4].x);
  expect(tie.x1).toBeLessThan(heads(score)[5].x + 1);
  expect(count(score, `${TAB} > path`)).toBe(0);
});

test("with the notation off, each slash is a stroke on the tab", async () => {
  const score = await drawBars(["/:4*4", "/:16", "/~:16"], { notation: false });
  expect(lines(score, TAB)).toHaveLength(6);
  expect(count(score, `${TAB} > path[stroke-width="3"]`)).toBe(6);
});

test("a one-bar repeat sign stands for the notes of its bar", async () => {
  const score = await drawBars(["e0:16", { simile: true }]);
  expect(times(texts(score), "\uE500")).toBe(1);
  expect(heads(score)).toHaveLength(1);
  expect(frets(score)).toHaveLength(1);
  expect(times(texts(await drawBars(["e0:16", { simile: true }], { notation: false })), "\uE500")).toBe(1);
});

test("chord names close together each start at their note: their bar takes the room they need", async () => {
  const names = ["Emadd11/G", "Esus4/G#"].flatMap((n) => [n, n]).flatMap((n) => [n, n]);
  const chords = names.map((n, i) => (i ? `${n}@${2 * i}` : n)).join(" ");
  const score = await drawBars(["e0:1*16", { chords, notes: "e0:2*8" }, "e0:1*16", "e0:1*16"], { notation: false });
  const starts = all(score, `${OVER} text`)
    .filter((el) => /^E[ms]/.test(el.textContent ?? ""))
    .map((el) => num(el, "x"));
  const eighths = frets(score).slice(16, 24);
  expect(starts.map((x, i) => Math.round(x - eighths[i].x))).toEqual(Array(8).fill(1));
});

test("a note that is not in the key is spelt as the chord has it", async () => {
  const plain = await drawBars(["G3:16"], { key: "E" });
  const overChord = await drawBars([{ chords: "C7", notes: "G3:16" }], { key: "E" });
  const [sharp] = heads(plain);
  const [flat] = heads(overChord);
  expect(flat.y + 0.5).toBe(staffLines(overChord, NOTATION)[2]);
  expect(flat.y).toBeLessThan(sharp.y);
  expect([sharp.signs, flat.signs]).toEqual([1, 1]);
  const sign = (score: HTMLElement) => texts(score, `${NOTATION} .vf-notehead > text`)[1];
  expect(sign(overChord)).not.toBe(sign(plain));
});

test("a bar has its section letter in a box, its text, and how many times it plays", async () => {
  const score = await drawBars([{ notes: "e0:16", section: "A", text: "Solo", repeat: "end", repeatTimes: 3 }]);
  const over = (text: string) => all(score, `${OVER} > text`).find((el) => el.textContent === text) as Element;
  for (const text of ["A", "Solo", "Play 3 times"]) expect(times(texts(score, `${OVER} > text`), text)).toBe(1);
  const [box] = all(score, `${OVER} > rect[fill=none]`);
  expect(num(over("A"), "x")).toBeGreaterThan(num(box, "x"));
  expect(num(over("A"), "x")).toBeLessThan(num(box, "x") + num(box, "width"));
  expect(num(over("Solo"), "x")).toBeGreaterThan(num(box, "x") + num(box, "width"));
  expect(num(over("Play 3 times"), "x")).toBeGreaterThan(num(over("Solo"), "x"));
});

test("a text for the tab is between the staves", async () => {
  const score = await drawBars([{ notes: "e0:16", tabText: "w/pick" }]);
  const text = all(score, `${OVER} > text`).find((el) => el.textContent === "w/pick") as Element;
  expect(num(text, "y")).toBeGreaterThan(staffLines(score, NOTATION)[4]);
  expect(num(text, "y")).toBeLessThan(staffLines(score, TAB_STAFF)[0]);
});

const LYRICS = "[data-row] .vf-lyrics";
const tabLine = (score: HTMLElement, line: number) =>
  staffLines(score, TAB_STAFF)[line] +
  Number(
    score
      .querySelector(TAB_STAFF)
      ?.getAttribute("transform")
      ?.match(/[\d.]+(?=\))/)?.[0] ?? 0,
  );
const words = (score: HTMLElement) =>
  all(score, `${LYRICS} > text`).map((el) => ({
    text: el.textContent,
    left: num(el, "x"),
    right: num(el, "x") + drawnWidth(el),
    y: num(el, "y"),
  }));

test("the lyrics are under the tab, each word centred on its note", async () => {
  const score = await drawBars(["e0:4*4"], { lyrics: { words: "Rain on the roof", places: ["1:0 4 8 12"] } });
  const sung = words(score);
  expect(sung.map((w) => w.text)).toEqual(["Rain", "on", "the", "roof"]);
  const notes = frets(score);
  sung.forEach((w, i) => {
    const middle = (w.left + w.right) / 2;
    const note = (notes[i].x + notes[i].right) / 2;
    expect(Math.abs(middle - note)).toBeLessThan(2);
    expect(w.y).toBeGreaterThan(tabLine(score, 5));
  });
});

test("a palm mute over the tab leaves the lyrics where they are, under it", async () => {
  const plain = await drawBars(["e0:4*4"], { lyrics: { words: "Rain", places: ["1:0"] } });
  const muted = await drawBars(["e0m:4*4"], { lyrics: { words: "Rain", places: ["1:0"] } });
  expect(words(muted)[0].y - tabLine(muted, 5)).toBe(words(plain)[0].y - tabLine(plain, 5));
});

test("words sung again in a bar are a line each, and the row is as tall as they need", async () => {
  const one = await drawBars(["e0:16"], { lyrics: { words: "Rain", places: ["1:0"] } });
  const four = await drawBars(["e0:16"], {
    lyrics: { words: "Rain\nSnow\nHail\nWind", places: ["1:0", "1:0", "1:0", "1:0"] },
  });
  const sung = words(four);
  sung.slice(1).forEach((w, i) => expect(w.y - sung[i].y).toBe(20));
  const height = (score: HTMLElement) => num(score.querySelector("[data-row] svg") as Element, "height");
  expect(height(four) - height(one)).toBe(60);
  expect(height(four)).toBeGreaterThan(sung[3].y);
});

test("a syllable that the next one finishes has a hyphen between the two, on the row's next line too", async () => {
  const score = await drawBars(["e0:8*2", "e0:8*2"], {
    lyrics: { words: "Win-dow\n\nsill-", places: ["1:0 8", "2:8"] },
  });
  const [win, dow] = words(score);
  const hyphens = lines(score, LYRICS);
  expect(hyphens).toHaveLength(2);
  const [x0, , x1] = hyphens[0];
  expect(x0).toBeGreaterThan(win.right);
  expect(x1).toBeLessThan(dow.left);
  expect(Math.abs((x0 + x1) / 2 - (win.right + dow.left) / 2)).toBeLessThan(0.5);
});

test("words too wide for their notes widen the bar", async () => {
  const notes = "e0:1*16";
  const lyrics = { words: Array(16).fill("Wonderful").join(" "), places: [`1:${[...Array(16).keys()].join(" ")}`] };
  const plain = await drawBars([notes, notes]);
  const sung = await drawBars([notes, notes], { lyrics });
  const gap = (score: HTMLElement) => frets(score)[1].x - frets(score)[0].x;
  expect(gap(sung)).toBeGreaterThan(gap(plain) * 1.2);
});

test("words crowded at the end of a bar move apart, in order, and stay in the row", async () => {
  const lyrics = { words: "Now extraordinary extraordinary extraordinary", places: ["1:8 13 14 15"] };
  const score = await drawBars(["e0:1*16"], { lyrics });
  const sung = words(score);
  const width = num(score.querySelector("[data-row] svg") as Element, "width");
  sung.slice(1).forEach((word, k) => expect(word.left).toBeGreaterThan(sung[k].right + 5));
  expect(sung.map((w) => w.text)).toEqual(["Now", "extraordinary", "extraordinary", "extraordinary"]);
  expect(sung[sung.length - 1].right).toBeLessThanOrEqual(width);
});

test("with the notation off, the lyrics are under the tab", async () => {
  const score = await drawBars(["e0:16"], { notation: false, lyrics: { words: "Rain", places: ["1:0"] } });
  expect(words(score)[0].y).toBeGreaterThan(tabLine(score, 5));
});

test("a double barline ends a marked bar and the bar before a section, and a final barline the piece", async () => {
  const score = await drawBars([
    "e0:16",
    { notes: "e0:16", barline: "double" },
    "e0:16",
    { notes: "e0:16", section: "B" },
  ]);
  for (const group of [NOTATION, TAB_STAFF]) {
    const ends = all(score, `${group} > .vf-stave`).map((staff) =>
      all(all(staff.parentElement as Element, ".vf-stavebarline").at(-1) as Element, "rect")
        .map((rect) => num(rect, "width"))
        .join("+"),
    );
    expect(ends).toEqual(["1", "1+1", "1+1", "1+3"]);
  }
});

test("a pickup bar has no number, and the bar after it is bar 1", async () => {
  const score = await drawBars([{ notes: "r:4", pickup: true }, "e0:16"]);
  expect(all(score, NOTATION).map((bar) => texts(bar, ":scope > text").join())).toEqual(["", "1"]);
});

test("a triplet has a 3 over its notes, with a bracket where no beam joins them", async () => {
  const score = await drawBars(["e0:4/3*3 e0:4 e0:8", "e0:8/3*3 e0:8"]);
  const [eighths, quarters] = all(score, `${NOTATION} .vf-tuplet`);
  expect(count(score, `${NOTATION} .vf-tuplet`)).toBe(2);
  for (const tuplet of [eighths, quarters]) {
    const three = tuplet.querySelector("text") as Element;
    expect(three.textContent).not.toBe("");
    expect(num(three, "y")).toBeLessThan(Math.min(...heads(score).map((h) => h.y)));
  }
  expect(count(eighths, "rect[x]")).toBe(0);
  expect(count(quarters, "rect[x]")).toBe(4);
});

test("a pickup is beamed in the groups of the bar it ends: a flag on the and of 3, a beam over beat 4", async () => {
  const flags = async (bars: unknown[]) => {
    const score = await drawBars(bars as never);
    const [pickup] = all(score, NOTATION);
    return all(pickup, ".vf-stavenote").map((n) => (n.querySelector(".vf-flag") ? "flag" : "beam"));
  };
  expect(await flags([{ notes: "e5:2 e7:2 e8:2", pickup: true }, "e5:16"])).toEqual(["flag", "beam", "beam"]);
  expect(
    await flags([
      { notes: "e5:2*4", pickup: true, time: "6/8" },
      { notes: "e5:12", time: "6/8" },
    ]),
  ).toEqual(["flag", "beam", "beam", "beam"]);
});

test("chord names longer together than their row are drawn smaller to fit it, down to 11px", async () => {
  const names = (score: HTMLElement) => all(score, `${OVER} .vf-chord-names text`);
  const size = (name: Element) => name.getAttribute("font-size");
  const chords = (name: string) => Array.from({ length: 16 }, (_, i) => `${name}@${i}`).join(" ");
  const crowded = await drawBars([{ chords: chords("Bbmaj9(#11)/Ab"), notes: "e0:1*16" }]);
  const svg = crowded.querySelector("[data-row] svg") as SVGSVGElement;
  const right = num(svg, "width") + 12;
  for (const name of names(crowded)) {
    expect(parseFloat(size(name) ?? "")).toBeGreaterThanOrEqual(11);
    expect(num(name, "x")).toBeGreaterThanOrEqual(-0.5);
    expect(num(name, "x") + drawnWidth(name)).toBeLessThanOrEqual(right + 0.5);
  }
  const least = await drawBars([{ chords: chords("Bbmaj9(#11)(b13)(add2)/Ab"), notes: "e0:1*16" }]);
  expect(new Set(names(least).map(size))).toEqual(new Set(["11px"]));
  expect(names(await drawBars([{ chords: "C G@8", notes: "e0:16" }])).map(size)).toEqual(["18px", "18px"]);
});

test("instructions too long for their row are drawn smaller, then cut short with the whole text as their title", async () => {
  const words = Array.from({ length: 60 }, (_, i) => `word${i}`).join(" ");
  const score = await drawBars([{ text: words, repeatTimes: 3, repeat: "end", notes: "e0:1*16" }]);
  const text = all(score, `${OVER} text`).find((t) => t.textContent?.startsWith("word0")) as SVGTextElement;
  const times = all(score, `${OVER} text`).find((t) => t.textContent === "Play 3 times") as SVGTextElement;
  expect(text.getAttribute("font-size")).toBe("11px");
  expect(text.querySelector("title")?.textContent).toBe(words);
  expect(text.firstChild?.textContent?.endsWith("…")).toBe(true);
  const drawn = ((text.firstChild?.textContent ?? "").length * 6 * 11) / 16;
  expect(num(text, "x") + drawn).toBeLessThanOrEqual(num(times, "x") - 8 + 0.5);
});

test("with the tab hidden, the row ends under the notation, and the lyrics are under it", async () => {
  const lyrics = { words: "Rain", places: ["1:0"] };
  const both = await drawBars(["e0m:16"], { lyrics });
  const score = await drawBars(["e0m:16"], { lyrics, tab: false });
  expect(count(score, TAB_STAFF)).toBe(0);
  expect(count(score, TAB)).toBe(0);
  expect(count(score, NOTATION)).toBe(1);
  const [word] = words(score);
  expect(word.y).toBeGreaterThan(staffLines(score, NOTATION)[4]);
  const height = (s: HTMLElement) => num(s.querySelector("[data-row] svg") as Element, "height");
  expect(height(score)).toBeLessThan(height(both));
  expect(height(score)).toBeGreaterThan(word.y);
});

test("the skeleton of a loading score has the staves and the height of a drawn row", async () => {
  for (const notation of [true, false]) {
    const score = await drawBars(["e0:16"], { notation });
    const drawn = {
      staff: notation ? staffLines(score, NOTATION)[0] : 0,
      tab: tabLine(score, 0),
      height: num(score.querySelector("[data-row] svg") as Element, "height"),
    };
    expect(drawn).toEqual(notation ? SKELETON.notation : SKELETON.tab);
  }
});

test("with the lyrics hidden, none are drawn and the row is as tall as with none", async () => {
  const plain = await drawBars(["e0:16"]);
  const hidden = await drawBars(["e0:16"], { lyrics: { words: "Rain", places: ["1:0"] }, showLyrics: false });
  expect(count(hidden, LYRICS)).toBe(0);
  const height = (s: HTMLElement) => num(s.querySelector("[data-row] svg") as Element, "height");
  expect(height(hidden)).toBe(height(plain));
});
