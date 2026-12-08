import type * as VexFlow from "vexflow/core";
import { pretty } from "@/lib/music";
import type { Bar } from "@/lib/songs";
import { type RowContext, SvgNode } from "./score-svg";
import type { VF } from "./score-vexflow";

export type Context = RowContext;
export type BarDrawing = {
  ctx: Context;
  bar: Bar;
  stave?: VexFlow.Stave;
  tab: VexFlow.TabStave;
  tabNotes: (VexFlow.TabNote | VexFlow.GhostNote)[];
};
export const NAME_GAP = 6;

export type Overlay = { x0: number; x1: number; height: number; depth: number; draw: (y: number) => void };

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
            ctx.fillRect(Math.max(x1, text.x1), middle - 2.5, 1, 5);
          },
        };
      }),
  };
}

export function wave(ctx: Context, x0: number, x1: number, y: number) {
  ctx.save().setLineWidth(1.5).beginPath();
  ctx.moveTo(x0, y);
  for (let x = x0, up = true; x + 4 <= x1; x += 4, up = !up)
    ctx.quadraticCurveTo(x + 2, y + (up ? -3.5 : 3.5), x + 4, y);
  ctx.stroke();
  ctx.restore();
}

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

function timeX({ bar, tab, tabNotes }: BarDrawing, t: number) {
  const k = bar.events.findLastIndex((e) => e.at <= t + 1e-6);
  const x0 = tabNotes[k].getAbsoluteX();
  const x1 = k + 1 < tabNotes.length ? tabNotes[k + 1].getAbsoluteX() : tab.getNoteEndX();
  return x0 + ((t - bar.events[k].at) / bar.events[k].length) * (x1 - x0);
}

export const nameXs = (drawing: BarDrawing) => drawing.bar.chords.map((c) => timeX(drawing, c.at) - 2);

export const lyricXs = (drawing: BarDrawing) =>
  (drawing.bar.lyrics ?? []).map((line) => line.map((l) => ({ ...l, x: timeX(drawing, l.at) })));

export function drawLyric(ctx: Context, text: string, x: number, y: number) {
  ctx.save();
  ctx.setFont("lyric", 14);
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawName(ctx: Context, name: string, x: number, y: number) {
  ctx.save();
  ctx.setFont("sans-serif", 12, "bold");
  ctx.fillText(name, x, y);
  ctx.restore();
}

const LEAST_SIZE = 11;
const shrink = (ctx: Context, text: SvgNode, scale: number) =>
  text.setAttribute("font-size", `${Math.max(LEAST_SIZE, ctx.sizeOf(text) * scale)}px`);

export function fitNames(ctx: Context, names: SvgNode[], right: number) {
  const room = right - NAME_GAP * (names.length - 1);
  const total = names.reduce((sum, name) => sum + ctx.widthOf(name), 0);
  if (total > room) for (const name of names) shrink(ctx, name, room / total);
  let limit = right;
  for (const name of names.toReversed()) {
    const x = Math.min(Number(name.getAttribute("x")), limit - ctx.widthOf(name));
    name.setAttribute("x", String(x));
    limit = x - NAME_GAP;
  }
  let start = 0;
  for (const name of names) {
    const x = Math.max(Number(name.getAttribute("x")), start);
    name.setAttribute("x", String(x));
    start = x + ctx.widthOf(name) + NAME_GAP;
  }
}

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
  if (bar.simile) return marks.end();
  bar.events.forEach((e, k) => {
    const x = tabNotes[k].getAbsoluteX();
    const shaken = e.notes.filter((n) => n.vibrato);
    if (shaken.length) {
      const end = k + 1 < tabNotes.length ? tabNotes[k + 1].getAbsoluteX() - 8 : tab.getNoteEndX() - 2;
      marks.vibrato.extend(
        x - 5,
        end,
        shaken.every((n) => n.tie),
      );
    } else marks.vibrato.end();
    if (e.slash && !stave) {
      const y = tab.getYForLine(2.5);
      ctx.save().setLineWidth(3).beginPath();
      ctx.moveTo(x - 4, y + 9).lineTo(x + 4, y - 9);
      ctx.stroke();
      ctx.restore();
    }
    if (!e.notes.length) return marks.letRing.end();
    const w = tabNotes[k].getWidth();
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
  const times = bar.repeatTimes && `Play ${bar.repeatTimes} times`;
  const timesX = times ? x + width - ctx.measureText(times).width - 4 : right;
  if (bar.text) {
    ctx.fillText(bar.text, textX, 14);
    const text = ctx.lastText();
    const room = Math.min(right, timesX - 8) - textX;
    if (ctx.widthOf(text) > room) shrink(ctx, text, room / ctx.widthOf(text));
    if (ctx.widthOf(text) > room) {
      const words = bar.text.split(" ");
      while (words.length > 1 && ctx.widthOf(text) > room) {
        words.pop();
        text.textContent = `${words.join(" ")}…`;
      }
      const title = new SvgNode("title");
      title.textContent = bar.text;
      text.appendChild(title);
    }
  }
  if (times) ctx.fillText(times, timesX, 14);
  ctx.restore();
}
