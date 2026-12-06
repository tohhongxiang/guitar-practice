// The marks VexFlow does not draw itself: chord names, headings, signs over the staves, and the lines and letters laid
// over the tab of a row.
import type * as VexFlow from "vexflow/bravura";
import { pretty } from "@/lib/music";
import type { Bar } from "@/lib/songs";
import type { VF } from "./score-vexflow";

export type Context = VexFlow.RenderContext;
export type BarDrawing = {
  ctx: Context;
  bar: Bar;
  stave?: VexFlow.Stave;
  tab: VexFlow.TabStave;
  tabNotes: (VexFlow.TabNote | VexFlow.GhostNote)[];
};
// The clear space after a chord name.
export const NAME_GAP = 6;

let pen: CanvasRenderingContext2D | null | undefined;

/** Whether a bar has a section letter or words over it, in the band over the chord names. */
export const headed = (bar: Bar) => !!(bar.section || bar.text || bar.times);

/** Something laid over the tab: it spans x0..x1 and reaches `height` above its baseline and `depth` below. */
export type Overlay = { x0: number; x1: number; height: number; depth: number; draw: (y: number) => void };

/** Text as an overlay, measured in the font it's drawn in. */
export function textOverlay(
  ctx: Context,
  text: string,
  x: number,
  font: [string, number, string, string?],
  depth = 2,
): Overlay {
  ctx.save().setFont(...font);
  const width = ctx.measureText(text).width;
  ctx.restore();
  return {
    x0: x,
    x1: x + width,
    height: font[1] * 0.75,
    depth,
    draw: (y) => {
      ctx
        .save()
        .setFont(...font)
        .fillText(text, x, y);
      ctx.restore();
    },
  };
}

/** Runs of notes that one line goes over: a note extends the run before it, or (`goesOn` false) starts a new one. */
function spans() {
  const list: { x0: number; x1: number }[] = [];
  let open: (typeof list)[number] | null = null;
  return {
    list,
    extend(x0: number, x1: number, goesOn = true) {
      if (!open || !goesOn) list.push((open = { x0, x1 }));
      open.x1 = x1;
    },
    end() {
      open = null;
    },
  };
}

/** A dashed "P.M. - - -|" line over runs of notes, laid over the tab once the row knows what's under it. */
function markLine(ctx: Context, label: string, style = "") {
  const runs = spans();
  const font: [string, number, string, string] = ["sans-serif", 10, "bold", style];
  return {
    ...runs,
    overlays: (): Overlay[] =>
      runs.list.map(({ x0, x1 }) => {
        const text = textOverlay(ctx, label, x0, font);
        return {
          ...text,
          x1: Math.max(x1, text.x1) + 1,
          draw: (y) => {
            text.draw(y);
            const middle = y - 2.5;
            for (let x = text.x1 + 4; x < x1 - 2; x += 6) ctx.fillRect(x, middle - 0.5, 3, 1);
            // The end tick is centred on the dashes, as the books print it.
            ctx.fillRect(Math.max(x1, text.x1), middle - 2.5, 1, 5);
          },
        };
      }),
  };
}

/** A wavy line from x0 to x1. */
export function wave(ctx: Context, x0: number, x1: number, y: number) {
  ctx.save().setLineWidth(1.5).beginPath();
  ctx.moveTo(x0, y);
  for (let x = x0, up = true; x + 4 <= x1; x += 4, up = !up)
    ctx.quadraticCurveTo(x + 2, y + (up ? -3.5 : 3.5), x + 4, y);
  ctx.stroke();
  ctx.restore();
}

/** The lines and letters laid over the tab of a row: P.M., let ring, vibrato as long as its notes sound, and the H or
 * P of a hammer-on or pull-off. */
export function rowMarks(ctx: Context) {
  const palmMute = markLine(ctx, "P.M.");
  const letRing = markLine(ctx, "let ring", "italic");
  const vibrato = spans();
  const letters: Overlay[] = [];
  return {
    palmMute,
    letRing,
    vibrato,
    letters,
    end() {
      palmMute.end();
      letRing.end();
      vibrato.end();
    },
    overlays: (): Overlay[] => [
      ...vibrato.list.map(({ x0, x1 }) => ({ x0, x1, height: 4, depth: 4, draw: (y: number) => wave(ctx, x0, x1, y) })),
      ...letters,
      ...palmMute.overlays(),
      ...letRing.overlays(),
    ],
  };
}
type RowMarks = ReturnType<typeof rowMarks>;

/** Where each part of a group's drawing reaches: its x-range, top and bottom. */
export function ink(g: SVGGElement) {
  pen ??= document.createElement("canvas").getContext("2d");
  return [...g.querySelectorAll<SVGGraphicsElement>("path, rect, text")].flatMap((el) => {
    if (el instanceof SVGTextElement && pen) {
      // SVG boxes text by its font's full height, several times a music glyph's: measure the glyph itself.
      const style = getComputedStyle(el);
      pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const m = pen.measureText(el.textContent ?? "");
      const [x, y] = [Number(el.getAttribute("x")), Number(el.getAttribute("y"))];
      return [{ x0: x, x1: x + m.width, top: y - m.actualBoundingBoxAscent, bottom: y + m.actualBoundingBoxDescent }];
    }
    const box = el.getBBox();
    // VexFlow leaves some empty paths, boxed at 0,0
    return box.width || box.height
      ? [{ x0: box.x, x1: box.x + box.width, top: box.y, bottom: box.y + box.height }]
      : [];
  });
}

/** The x of a time in a bar (in sixteenths from its start): at its note, or between two notes. */
function timeX({ bar, tab, tabNotes }: BarDrawing, t: number) {
  const k = bar.events.findLastIndex((e) => e.at <= t + 1e-6);
  const x0 = tabNotes[k].getAbsoluteX();
  const x1 = k + 1 < tabNotes.length ? tabNotes[k + 1].getAbsoluteX() : tab.getNoteEndX();
  return x0 + ((t - bar.events[k].at) / bar.events[k].length) * (x1 - x0);
}

/** Where each chord name of a bar starts: a little before its note. */
export const nameXs = (drawing: BarDrawing) => drawing.bar.chords.map((c) => timeX(drawing, c.at) - 2);

/** Where each word of a bar is sung, line by line: the middle of the word is at the note, or between two notes. */
export const lyricXs = (drawing: BarDrawing) =>
  (drawing.bar.lyrics ?? []).map((line) => line.map((l) => ({ ...l, x: timeX(drawing, l.at) })));

/** Draws a word of the lyrics with its left at `x`. The design sets its font (score.css), as for a chord name. */
export function drawLyric(ctx: Context, text: string, x: number, y: number) {
  ctx.save();
  ctx.setFont("lyric", 14);
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Draws a chord name. The design sets its font (score.css), so its width is known only once it is drawn. */
export function drawName(ctx: Context, name: string, x: number, y: number) {
  ctx.save();
  ctx.setFont("sans-serif", 12, "bold");
  ctx.fillText(name, x, y);
  ctx.restore();
}

// The least size a name or an instruction is drawn at, in px: smaller is hard to read.
const LEAST_SIZE = 11;
/** Draws a text smaller, by `scale`, but not smaller than LEAST_SIZE. */
const shrink = (text: SVGTextElement, scale: number) =>
  (text.style.fontSize = `${Math.max(LEAST_SIZE, parseFloat(getComputedStyle(text).fontSize) * scale)}px`);

/** The last resort for the chord names of a row, in order: a name that would still run into the next name, or past
 * `right`, moves left off its note, and so do the names before it. Names that are longer together than the row, as
 * four long names over the one bar of a row on a phone, are drawn smaller until they fit, down to the least size. */
export function fitNames(names: SVGTextElement[], right: number) {
  const room = right - NAME_GAP * (names.length - 1);
  const total = names.reduce((sum, name) => sum + name.getComputedTextLength(), 0);
  if (total > room) for (const name of names) shrink(name, room / total);
  let limit = right;
  for (const name of names.toReversed()) {
    const x = Math.min(Number(name.getAttribute("x")), limit - name.getComputedTextLength());
    name.setAttribute("x", String(x));
    limit = x - NAME_GAP;
  }
  // A name that stays at its note leaves room after it: the names before it then move right again, from 0.
  let start = 0;
  for (const name of names) {
    const x = Math.max(Number(name.getAttribute("x")), start);
    name.setAttribute("x", String(x));
    start = x + name.getComputedTextLength() + NAME_GAP;
  }
}

/** Draws the bar's chord names, each at its note; returns its dynamics and capo or tempo changes, to lay over the tab. */
export function drawLabels(drawing: BarDrawing, startX: number, chordY: number, changes: string[]) {
  const { ctx, bar } = drawing;
  const xAt = (t: number) => timeX(drawing, t);
  nameXs(drawing).forEach((x, k) => drawName(ctx, pretty(bar.chords[k].name), x, chordY));
  return [
    ...(bar.dynamics ?? []).map((d) => textOverlay(ctx, d.name, xAt(d.at) - 4, ["serif", 15, "bold", "italic"], 4)),
    ...(bar.tabText ? [textOverlay(ctx, bar.tabText, startX, ["sans-serif", 11, "normal", "italic"])] : []),
    ...(changes.length ? [textOverlay(ctx, changes.join("  "), startX, ["sans-serif", 11, "normal", "italic"])] : []),
  ];
}

export function drawTabMarks({ ctx, bar, stave, tab, tabNotes }: BarDrawing, marks: RowMarks) {
  // A one-bar repeat sign stands for the notes: no line of the bar before goes on over it.
  if (bar.simile) return marks.end();
  bar.events.forEach((e, k) => {
    const shaken = e.notes.filter((n) => n.vibrato);
    if (shaken.length) {
      const end = k + 1 < tabNotes.length ? tabNotes[k + 1].getAbsoluteX() - 8 : tab.getNoteEndX() - 2;
      marks.vibrato.extend(
        tabNotes[k].getAbsoluteX() - 5,
        end,
        shaken.every((n) => n.tie),
      );
    } else marks.vibrato.end();
    // With the notation off, the tab is the only place for a slash.
    if (e.slash && !stave) {
      const [x, y] = [tabNotes[k].getAbsoluteX(), tab.getYForLine(2.5)];
      ctx.save().setLineWidth(3).beginPath();
      ctx.moveTo(x - 4, y + 9).lineTo(x + 4, y - 9);
      ctx.stroke();
      ctx.restore();
    }
    // A rest stops the strings, so a let ring line ends at it.
    if (!e.notes.length) return marks.letRing.end();
    const x = tabNotes[k].getAbsoluteX();
    const w = tabNotes[k].getWidth();
    // The tab has no stems, so its three tremolo slashes go above it (the only sign with notation off),
    // over whatever VexFlow already stacked there.
    if (e.notes.some((n) => n.tremolo)) {
      const y = tab.getYForTopText(tabNotes[k].getModifierContext()?.getState().topTextLine ?? 0) - 14;
      ctx.save().setLineWidth(2).beginPath();
      for (let i = 0; i < 3; i++) ctx.moveTo(x - 4, y + i * 4 + 2).lineTo(x + 4, y + i * 4 - 2);
      ctx.stroke();
      ctx.restore();
    }
    if (e.notes.some((n) => n.scrape)) {
      const y = tab.getYForLine(5);
      const end = (k + 1 < tabNotes.length ? tabNotes[k + 1].getAbsoluteX() : tab.getNoteEndX()) - 6;
      ctx.beginPath();
      ctx.moveTo(x + w / 2 + 3, y);
      for (let wx = x + w / 2 + 3, up = true; wx < end; wx += 3, up = !up) ctx.lineTo(wx + 3, y + (up ? -2.5 : 2.5));
      ctx.stroke();
    }
    // A pick-hand tap is circled, a fret-hand tap boxed, a pinched harmonic in a triangle.
    for (const n of e.notes.filter((n) => n.tap || n.fretTap || n.pinch)) {
      const y = tab.getYForLine(5 - n.string);
      ctx.beginPath();
      if (n.tap) ctx.arc(x, y, 7, 0, 2 * Math.PI, false);
      else if (n.fretTap) ctx.rect(x - 7, y - 7, 14, 14);
      else
        ctx
          .moveTo(x, y - 10)
          .lineTo(x + 10, y + 7)
          .lineTo(x - 10, y + 7)
          .closePath();
      ctx.stroke();
    }
    if (e.notes.some((n) => n.palmMute)) marks.palmMute.extend(x - w / 2, x + w / 2);
    else marks.palmMute.end();
    if (e.notes.some((n) => n.letRing)) marks.letRing.extend(x - w / 2, x + w / 2);
    else marks.letRing.end();
  });
}

/** Repeat barlines on both staves; endings, signs and jumps over the top one. */
export function drawNavigation(
  VF: VF,
  bar: Bar,
  before: Bar | undefined,
  after: Bar | undefined,
  stave: VexFlow.Stave | undefined,
  tab: VexFlow.TabStave,
) {
  const { DOUBLE, END } = VF.BarlineType;
  for (const s of [stave, tab]) {
    if (!after) s?.setEndBarType(END);
    else if (after.section || bar.barline === "double") s?.setEndBarType(DOUBLE);
    if (bar.repeat === "start" || bar.repeat === "both") s?.setBegBarType(VF.BarlineType.REPEAT_BEGIN);
    if (bar.repeat === "end" || bar.repeat === "both") s?.setEndBarType(VF.BarlineType.REPEAT_END);
  }
  const top = stave ?? tab;
  // Lift them into the band render leaves above the chord names.
  const lift = 2 - top.getYForTopText(top.getNumLines());
  if (bar.ending) {
    const [first, last] = [before?.ending !== bar.ending, after?.ending !== bar.ending];
    const { BEGIN, MID, END, BEGIN_END } = VF.VoltaType;
    top.setVoltaType(first ? (last ? BEGIN_END : BEGIN) : last ? END : MID, first ? `${bar.ending}.` : "", lift);
  }
  const R = VF.Repetition.type;
  const signs = [
    bar.segno && R.SEGNO_LEFT,
    bar.coda && R.CODA_LEFT,
    bar.toCoda && R.TO_CODA,
    bar.fine && R.FINE,
    bar.jump &&
      {
        "D.S. al Coda": R.DS_AL_CODA,
        "D.S. al Fine": R.DS_AL_FINE,
        "D.C. al Coda": R.DC_AL_CODA,
        "D.C. al Fine": R.DC_AL_FINE,
      }[bar.jump],
  ];
  for (const sign of signs)
    if (typeof sign === "number") top.setRepetitionType(sign, sign === R.SEGNO_LEFT ? lift : lift - 14);
}

/** The section letter and the instructions over a bar, in the band over the chord names. Instructions longer than the
 * room left in the row, up to `right`, are drawn smaller until they fit, or cut short at the least size. */
export function drawHeadings(ctx: Context, bar: Bar, x: number, width: number, right: number) {
  ctx.save();
  ctx.setFont("sans-serif", 11, "bold");
  let textX = x + 2;
  if (bar.section) {
    const w = Math.max(16, ctx.measureText(bar.section).width + 10);
    ctx.beginPath();
    ctx.rect(x + 1, 2, w, 16);
    ctx.stroke();
    ctx.fillText(bar.section, x + 1 + (w - ctx.measureText(bar.section).width) / 2, 14);
    textX = x + w + 8;
  }
  ctx.setFont("sans-serif", 11, "normal", "italic");
  const times = bar.times && `Play ${bar.times} times`;
  const timesX = times ? x + width - ctx.measureText(times).width - 4 : right;
  if (bar.text) {
    ctx.fillText(bar.text, textX, 14);
    // The score draws in SVG: the text is the last element drawn. Its font is the design's, measured as drawn.
    const text = (ctx as VexFlow.SVGContext).parent.lastElementChild as SVGTextElement;
    // It ends before "Play 3 times" on its bar, or at the end of the row.
    const room = Math.min(right, timesX - 8) - textX;
    if (text.getComputedTextLength() > room) shrink(text, room / text.getComputedTextLength());
    // Still too long at the least size: it ends with an ellipsis after its last whole word, and keeps all of it as
    // its title.
    if (text.getComputedTextLength() > room) {
      const words = bar.text.split(" ");
      while (words.length > 1 && text.getComputedTextLength() > room) {
        words.pop();
        text.textContent = `${words.join(" ")}…`;
      }
      const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
      title.textContent = bar.text;
      text.append(title);
    }
  }
  if (times) ctx.fillText(times, timesX, 14);
  ctx.restore();
}
