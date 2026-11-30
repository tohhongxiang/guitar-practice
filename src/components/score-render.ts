// Draws a score with VexFlow: notation and tab, row by row, with the marks VexFlow does not draw itself.
import type * as VexFlow from "vexflow/bravura";
import { keyScale, pretty, TUNING, written } from "@/lib/music";
import { type Bar, bendAmount, NOTE_VALUES, noteMidi, type Song, type SongNote, TRIPLET } from "@/lib/songs";

type VF = typeof VexFlow;
type Context = VexFlow.RenderContext;
export type Drawn = { els: SVGElement[]; x: number; row: HTMLElement };
/** Where a bar is drawn: its row, and its place in the row. */
export type BarBox = { row: HTMLElement; x: number; width: number };
type Anchor<N> = { note: N; index: number; row: HTMLElement };
type Held = { stave?: Anchor<VexFlow.StaveNote>; tab?: Anchor<VexFlow.TabNote>; fret: number | null };
type BarDrawing = {
  ctx: Context;
  bar: Bar;
  stave?: VexFlow.Stave;
  tab: VexFlow.TabStave;
  tabNotes: (VexFlow.TabNote | VexFlow.GhostNote)[];
};

const LEAD = { notation: 100, tab: 40 };
const BEND_TEXT: Record<number, string> = { 2: "full", 1: "½", 0.5: "¼" };
const HOLLOW: Record<string, number> = { w: 0, h: 1 };

/** The notehead: a diamond for a natural or artificial harmonic, a triangle for a pinched one. */
const head = (n: SongNote, dur: string) =>
  n.harmonic || n.artificial ? "/h" : n.pinch ? `/t${HOLLOW[dur.replace("d", "")] ?? 2}` : "";

/** The fret as the tab prints it: a natural harmonic in angle brackets, a trill's other fret after it. */
const tabFret = (n: SongNote) =>
  n.fret === null ? "X" : n.harmonic ? `<${n.fret}>` : n.trill !== undefined ? `${n.fret}(${n.trill})` : n.fret;
export const BAR_NUMBER_ROOM = 8;
// The width of one character of a fret number as the design types it (score.css), and the clear space after a number.
const TAB_DIGIT = 8;
const TAB_GAP = 4;
// The clear space between two fret numbers that a slide or a curve joins: room for the line.
const LINK_ROOM = 10;
// The clear space after a chord name, and how far a name may reach into the side padding of the page (16px or more).
const NAME_GAP = 6;
const NAME_EDGE = 12;
// How much further left a roll line sits than VexFlow puts it, to clear the tab numbers.
const ROLL_ROOM = 6;

let pen: CanvasRenderingContext2D | null | undefined;

let vexflow: Promise<VF> | undefined;
export const loadVexFlow = () =>
  (vexflow ??= (async () => {
    const VF = await import("vexflow/bravura");
    Object.assign(VF.MetricsDefaults.TabNote.text, { fontSize: 10.5, fontWeight: "bold" });
    // Plain text in Academico alone: with VexFlow's "Bravura,Academico", Firefox sizes it by Bravura and cuts
    // the bottom off some of it. The dead-note X is a Bravura glyph and keeps the default.
    for (const text of [
      VF.MetricsDefaults.TabNote.text,
      VF.MetricsDefaults.Annotation,
      VF.MetricsDefaults.Bend,
      VF.MetricsDefaults.TabTie,
    ])
      Object.assign(text, { fontFamily: "Academico" });
    VF.Metrics.clear();
    // VexFlow draws a dead note's "X" fret as a double sharp; use the X notehead the notation shows instead.
    const toElement = VF.TabNote.tabToElement;
    VF.TabNote.tabToElement = (fret: string) => {
      const el = toElement(fret);
      if (fret === "X") el.setText("\uE0A9");
      return el;
    };
    // The fonts of the page too: the chord names are measured in the font of the design.
    await Promise.all([document.fonts.load("30px Bravura"), document.fonts.ready]);
    return VF;
  })());

/** As many even bars to a row as fit, never more than the piece has, so a short piece fills the width. */
export function rowLayout(width: number, notation: boolean, barMin: number, barCount: number) {
  const lead = notation ? LEAD.notation : LEAD.tab;
  const perRow = Math.max(1, Math.min(barCount, Math.floor((width - lead) / barMin)));
  return { lead, perRow, evenW: (width - BAR_NUMBER_ROOM - lead - 1) / perRow };
}

/** Widths for bars that share `total`: each bar gets at least what it needs, and the bars stay as even as they can. */
export function fitWidths(need: number[], total: number) {
  let rest = total;
  let n = need.length;
  // The bars that need more than an even share of what is left get their need. The others share the rest evenly.
  for (const x of [...need].sort((a, b) => b - a)) {
    if (x <= rest / n) break;
    rest -= x;
    n--;
  }
  if (n === 0) {
    const sum = need.reduce((a, b) => a + b, 0);
    return need.map((x) => (x * total) / sum);
  }
  return need.map((x) => Math.max(x, rest / n));
}

/** Something laid over the tab: it spans x0..x1 and reaches `height` above its baseline and `depth` below. */
type Overlay = { x0: number; x1: number; height: number; depth: number; draw: (y: number) => void };

/** Text as an overlay, measured in the font it's drawn in. */
function textOverlay(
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

/** A dashed "P.M. - - -|" line over runs of notes, laid over the tab once the row knows what's under it. */
function markLine(ctx: Context, label: string, style = "") {
  const runs: { x0: number; x1: number }[] = [];
  let run: { x0: number; x1: number } | null = null;
  const font: [string, number, string, string] = ["sans-serif", 10, "bold", style];
  return {
    extend(x0: number, x1: number) {
      if (!run) runs.push((run = { x0, x1 }));
      run.x1 = x1;
    },
    end() {
      run = null;
    },
    overlays: (): Overlay[] =>
      runs.map(({ x0, x1 }) => {
        const text = textOverlay(ctx, label, x0, font);
        return {
          ...text,
          x1: Math.max(x1, text.x1) + 1,
          draw: (y) => {
            text.draw(y);
            for (let x = text.x1 + 4; x < x1 - 2; x += 6) ctx.fillRect(x, y - 3, 3, 1);
            ctx.fillRect(Math.max(x1, text.x1), y - 3, 1, 5);
          },
        };
      }),
  };
}

/** Where each part of a group's drawing reaches: its x-range, top and bottom. */
function ink(g: SVGGElement) {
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
const nameXs = (drawing: BarDrawing) => drawing.bar.chords.map((c) => timeX(drawing, c.at) - 2);

/** Draws a chord name. The design sets its font (score.css), so its width is known only once it is drawn. */
function drawName(ctx: Context, name: string, x: number, y: number) {
  ctx.save();
  ctx.setFont("sans-serif", 12, "bold");
  ctx.fillText(name, x, y);
  ctx.restore();
}

/** The left and the right edge of a fret number as the page draws it. `chars`: of that many of its first characters.
 * VexFlow measures a tab note by the widest number of its chord, in a face the design replaces (score.css), so the
 * ends it gives a curve or a slide are not at the number. */
function fretEdges(note: VexFlow.Note, index: number, chars?: number): [number, number] {
  const text = note.getSVGElement()?.querySelectorAll<SVGTextElement>(":scope > text")[index];
  if (!text) return [note.getTieLeftX() + 2, note.getTieRightX() - 2];
  const left = Number(text.getAttribute("x"));
  return [left, left + (chars ? text.getSubStringLength(0, chars) : text.getComputedTextLength())];
}

/** Draws a curve or a slide of the tab between two places, or the places VexFlow gives it. */
function drawLink(ctx: Context, tie: VexFlow.StaveTie, firstX?: number, lastX?: number) {
  tie.setContext(ctx);
  tie.synchronizeIndexes();
  tie.renderTie({
    firstX: firstX ?? tie.getFirstX(),
    lastX: lastX ?? tie.getLastX(),
    firstYs: tie.getFirstYs(),
    lastYs: tie.getLastYs(),
    direction: tie.getDirection(),
  });
}

/** The last resort for the chord names of a row, in order: a name that would still run into the next name, or past
 * `right`, moves left off its note, and so do the names before it. */
function fitNames(names: SVGTextElement[], right: number) {
  let limit = right;
  for (const name of names.reverse()) {
    const x = Math.min(Number(name.getAttribute("x")), limit - name.getComputedTextLength());
    name.setAttribute("x", String(x));
    limit = x - NAME_GAP;
  }
}

/** Draws the bar's chord names, each at its note; returns its dynamics and capo or tempo changes, to lay over the tab. */
function drawLabels(drawing: BarDrawing, startX: number, chordY: number, changes: string[]) {
  const { ctx, bar } = drawing;
  const xAt = (t: number) => timeX(drawing, t);
  nameXs(drawing).forEach((x, k) => drawName(ctx, pretty(bar.chords[k].name), x, chordY));
  return [
    ...(bar.dynamics ?? []).map((d) => textOverlay(ctx, d.name, xAt(d.at) - 4, ["serif", 15, "bold", "italic"], 4)),
    ...(changes.length ? [textOverlay(ctx, changes.join("  "), startX, ["sans-serif", 11, "normal", "italic"])] : []),
  ];
}

function drawTabMarks(
  { ctx, bar, tab, tabNotes }: BarDrawing,
  palmMute: ReturnType<typeof markLine>,
  letRing: ReturnType<typeof markLine>,
) {
  bar.events.forEach((e, k) => {
    if (!e.notes.length) return;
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
    for (const n of e.notes.filter((n) => n.slideIn || n.slideOut)) {
      const y = tab.getYForLine(5 - n.string);
      ctx.save().setLineWidth(1.75).beginPath();
      if (n.slideIn) ctx.moveTo(x - w / 2 - 15, y + 5).lineTo(x - w / 2 - 3, y - 5);
      if (n.slideOut) ctx.moveTo(x + w / 2 + 3, y - 5).lineTo(x + w / 2 + 15, y + 5);
      ctx.stroke();
      ctx.restore();
    }
    if (e.notes.some((n) => n.palmMute)) palmMute.extend(x - w / 2, x + w / 2);
    else palmMute.end();
    if (e.notes.some((n) => n.letRing)) letRing.extend(x - w / 2, x + w / 2);
    else letRing.end();
  });
}

/** Repeat barlines on both staves; endings, signs and jumps over the top one. */
function drawNavigation(
  VF: VF,
  bar: Bar,
  before: Bar | undefined,
  after: Bar | undefined,
  stave: VexFlow.Stave | undefined,
  tab: VexFlow.TabStave,
) {
  for (const s of [stave, tab]) {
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

export function* render(
  VF: VF,
  host: HTMLElement,
  song: Song,
  bars: Bar[],
  notation: boolean,
  width: number,
  barMin: number,
): Generator<number, { notes: Drawn[]; bars: BarBox[] }> {
  host.replaceChildren();
  const { lead, perRow, evenW } = rowLayout(width, notation, barMin, bars.length);
  /** The width that the bars of a full row share. */
  const rowW = evenW * perRow;
  let currentKey = song.key;
  const tempos = new Map(song.tempos?.map((t) => [t.bar - 1, t.bpm]));
  const keys = bars.map((bar) => (currentKey = bar.key ?? currentKey));
  const navigation = bars.some((b) => b.ending || b.segno || b.coda || b.toCoda || b.fine || b.jump);
  const chordY = navigation ? 32 : 14;
  const staveY = chordY + 16;
  const tabY = notation ? staveY + 95 : chordY;
  const height = new VF.TabStave(0, tabY, 100).getYForLine(5) + 34;
  const drawn: Drawn[] = [];
  const boxes: BarBox[] = [];
  const held: Held[] = [];
  // Tab numbers are centred on a note's x, noteheads start there: move the tab half a head right to line them up.
  const halfHead = notation ? new VF.StaveNote({ keys: ["b/4"], duration: "q" }).getGlyphWidth() / 2 : 0;

  // The widths of chord names as the design draws them.
  const nameWidths = new Map<string, number>();
  // A row holds `perRow` bars of one width. Where the notes or the chord names of a row need more room than that, the
  // row is drawn again: with one bar less while the bars do not fit the row, then with the crowded bars wider.
  let count = 0;
  let shares: number[] | undefined;
  for (let first = 0; first < bars.length; ) {
    const heldBefore = [...held];
    const whole = Math.min(perRow, bars.length - first);
    count ||= whole;
    // The bars of the last row of a piece keep the width of the rows over it. A row that lost a bar fills the width.
    const even = rowW / (count === whole ? perRow : count);
    const widths = shares ?? Array<number>(count).fill(even);
    const need: number[] = [];
    const anchors: { names: string[]; xs: number[]; startX: number; endX: number }[] = [];
    const row = document.createElement("div");
    row.dataset.row = "";
    row.dataset.bar = String(first);
    row.style.scrollMarginTop = "12px";
    host.append(row);
    const renderer = new VF.Renderer(row, VF.Renderer.Backends.SVG);
    renderer.resize(width, height);
    const ctx = renderer.getContext();
    ctx.setFillStyle("currentColor");
    ctx.setStrokeStyle("currentColor");
    ctx.setBackgroundFillStyle("var(--paper)");
    const palmMute = markLine(ctx, "P.M.");
    const tieLetters: Overlay[] = [];
    const letRing = markLine(ctx, "let ring", "italic");
    // The gap between the staves is laid out once the row is drawn: these record what went into it.
    const notationParts: SVGGElement[] = [];
    const labels: (() => Overlay[])[] = [];
    // Each bar's tab: drawn at the row's end, once the chord names are placed, then moved under what stacks over it.
    const tabs: { tab: VexFlow.TabStave; draw: () => SVGGElement[]; after: () => void }[] = [];

    bars.slice(first, first + count).forEach((bar, i) => {
      const b = first + i;
      const barKey = keys[b];
      const scale = keyScale(barKey);
      const x = BAR_NUMBER_ROOM + (i === 0 ? 0 : lead + widths.slice(0, i).reduce((a, b) => a + b, 0));
      const w = (i === 0 ? lead : 0) + widths[i];
      const time = bar.time ?? "4/4";
      const stave = notation ? new VF.Stave(x, staveY, w) : undefined;
      const tab = new VF.TabStave(x, tabY, w);
      if (i === 0) {
        stave?.addClef("treble").addKeySignature(barKey);
        tab.addClef("tab");
      } else if (barKey !== keys[b - 1]) {
        stave?.addKeySignature(barKey, keys[b - 1]);
      }
      if (b === 0) stave?.addTimeSignature(time);
      else if (time !== (bars[b - 1].time ?? "4/4")) (stave ?? tab).addTimeSignature(time);
      (stave ?? tab).setMeasure(b + 1);
      drawNavigation(VF, bar, bars[b - 1], bars[b + 1], stave, tab);
      const startX = Math.max(stave?.getNoteStartX() ?? 0, tab.getNoteStartX());
      stave?.setNoteStartX(startX);
      tab.setNoteStartX(startX + halfHead);

      const staveNotes: VexFlow.StaveNote[] = [];
      const tabNotes: (VexFlow.TabNote | VexFlow.GhostNote)[] = [];
      const staveLinks: (() => void)[] = [];
      const tabLinks: (() => void)[] = [];
      const rolls: [VexFlow.Stroke, number][] = [];
      // Of each event: the width of its widest fret number as the design types it (none: 0), and the clear space
      // that number needs before it.
      const wide: number[] = [];
      const clear: number[] = [];

      for (const [k, e] of bar.events.entries()) {
        const dur = NOTE_VALUES[e.length];
        const notes = e.notes.map((n) => ({ n, midi: noteMidi(n, e.notes, bar.capo) })).sort((p, q) => p.midi - q.midi);
        const sn = new VF.StaveNote({
          keys: notes.length
            ? notes.map(({ n, midi }) => written(midi, scale, n.fret === null).key + head(n, dur))
            : ["b/4"],
          duration: notes.length ? dur : `${dur}r`,
          autoStem: true,
        });
        if (dur.endsWith("d")) VF.Dot.buildAndAttach([sn], { all: true });
        const played = notes.filter(({ n }) => !n.tie && !n.release);
        wide.push(Math.max(0, ...played.map(({ n }) => String(tabFret(n)).length)) * TAB_DIGIT);
        clear.push(played.some(({ n }) => n.hammer || n.slide) ? LINK_ROOM : TAB_GAP);
        const tn = played.length
          ? new VF.TabNote({
              positions: played.map(({ n }) => ({ str: 6 - n.string, fret: tabFret(n) })),
              duration: dur,
            })
          : new VF.GhostNote(dur);
        const centre = notation && tn instanceof VF.TabNote ? sn.getGlyphWidth() / 2 - halfHead : 0;
        if (centre) {
          // halfHead centres tab numbers under quarter-note heads; wider heads (whole notes) need the rest.
          // VexFlow draws tab numbers, ties and strokes from getAbsoluteX and ignores xShift, so move that.
          const at = tn.getAbsoluteX.bind(tn);
          tn.getAbsoluteX = () => at() + centre;
        }
        // Pick strokes go on the tab only, nearest it, as tab videos print them.
        for (const [mark, code] of [
          ["down", "am"],
          ["up", "a|"],
        ] as const)
          if (tn instanceof VF.TabNote && e.notes.some((n) => n[mark]))
            tn.addModifier(new VF.Articulation(code).setPosition(VF.ModifierPosition.ABOVE), 0);
        for (const [mark, code] of [
          ["staccato", "a."],
          ["accent", "a>"],
        ] as const) {
          if (!e.notes.some((n) => n[mark])) continue;
          const up = sn.getStemDirection() === VF.Stem.UP;
          sn.addModifier(
            new VF.Articulation(code).setPosition(up ? VF.ModifierPosition.BELOW : VF.ModifierPosition.ABOVE),
            up ? 0 : notes.length - 1,
          );
          // The tab shows it too (the only sign with notation off), stacked with the tab's other marks.
          if (tn instanceof VF.TabNote)
            tn.addModifier(new VF.Articulation(code).setPosition(VF.ModifierPosition.ABOVE), 0);
        }
        if (e.notes.some((n) => n.tremolo)) sn.addModifier(new VF.Tremolo(3), 0);
        if (e.notes.some((n) => n.roll)) {
          const onStave = new VF.Stroke(VF.Stroke.Type.ROLL_DOWN);
          const onTab = new VF.Stroke(VF.Stroke.Type.ROLL_DOWN);
          sn.addStroke(0, onStave);
          if (tn instanceof VF.TabNote) tn.addStroke(0, onTab);
          // The tab sits halfHead (plus centre) right of the notes, so its line moves that much further to line up.
          rolls.push([onStave, ROLL_ROOM - halfHead], [onTab, ROLL_ROOM + centre]);
        }
        staveNotes.push(sn);
        tabNotes.push(tn);

        notes.forEach(({ n }, si) => {
          const ti = played.findIndex((p) => p.n === n);
          if (n.grace !== undefined) {
            const grace = written(TUNING[n.string] + (bar.capo ?? 0) + n.grace, scale);
            // VexFlow's own grace slur always lands on the chord's lowest note, so it is drawn here instead.
            const addGrace = (
              parent: VexFlow.Note,
              index: number,
              note: VexFlow.StemmableNote,
              Tie: typeof VF.StaveTie,
            ) => {
              parent.addModifier(new VF.GraceNoteGroup([note]), index);
              (Tie === VF.StaveTie ? staveLinks : tabLinks).push(() => {
                if (Tie === VF.StaveTie && !stave) return;
                const tie = new Tie({ firstNote: parent, lastNote: note, firstIndexes: [index], lastIndexes: [0] });
                Object.assign(tie.renderOptions, { cp2: 12, yShift: Tie === VF.StaveTie ? 7 : 5 });
                if (Tie === VF.StaveTie) {
                  tie.setContext(ctx).draw();
                  return;
                }
                // On the tab the curve goes from the middle of the fret to the middle of its grace number. A trill
                // prints its other fret after the fret: that part is not under the curve.
                const from = fretEdges(parent, index, n.trill === undefined ? undefined : String(n.fret).length);
                const to = fretEdges(note, 0);
                drawLink(ctx, tie, (from[0] + from[1]) / 2, (to[0] + to[1]) / 2);
              });
            };
            addGrace(sn, si, new VF.GraceNote({ keys: [grace.key], duration: "8", slash: true }), VF.StaveTie);
            const onTab = { positions: [{ str: 6 - n.string, fret: n.grace }], duration: "8" };
            if (ti >= 0) addGrace(tn, ti, new VF.GraceTabNote(onTab), VF.TabTie);
          }
          if (ti >= 0 && bendAmount(n)) {
            // A pre-bend's arrow goes straight up: the string is bent before it is struck.
            const up = { type: VF.Bend.UP, text: BEND_TEXT[bendAmount(n)], ...(n.preBend && { width: 0 }) };
            // Only the next thing this string does, past any held ties, can release this bend.
            const released = bar.events
              .slice(k + 1)
              .flatMap((x) => x.notes)
              .find((m) => m.string === n.string && !m.tie)?.release;
            tn.addModifier(new VF.Bend(released ? [up, { type: VF.Bend.DOWN, text: "" }] : [up]), ti);
          }
          if (ti >= 0 && n.vibrato) tn.addModifier(new VF.Vibrato(), ti);
          if (n.scrape) tn.addModifier(new VF.Annotation("P.S."), ti);
          if (n.trill !== undefined) sn.addModifier(new VF.Ornament("tr"), si);
          const label = [n.artificial && `AH ${(n.fret ?? 0) + 12}`, n.pinch && "PH", n.trill !== undefined && "tr"];
          if (ti >= 0) for (const text of label.filter(Boolean)) tn.addModifier(new VF.Annotation(String(text)), ti);
          if (ti >= 0 && n.repick)
            tn.addModifier(new VF.Annotation("RP").setVerticalJustification(VF.Annotation.VerticalJustify.BOTTOM), ti);

          const prev = held[n.string];
          if (prev && (n.tie || n.hammer || n.slide)) {
            const span = <N extends VexFlow.Note>(from: Anchor<N>, lastNote: VexFlow.Note, lastIndex: number) => ({
              firstNote: from.row === row ? from.note : null,
              lastNote,
              firstIndexes: [from.index],
              lastIndexes: [lastIndex],
            });
            const onStave = prev.stave;
            if (onStave) staveLinks.push(() => new VF.StaveTie(span(onStave, sn, si)).setContext(ctx).draw());
            const onTab = prev.tab;
            if (onTab && ti >= 0 && tn instanceof VF.TabNote) {
              tabLinks.push(() => {
                const t = span(onTab, tn, ti);
                const up = (n.fret ?? 0) > (prev.fret ?? 0);
                // Printed tabs show only the line on a slide, so drop the "sl." VexFlow hard-codes on it.
                const tie = n.slide
                  ? Object.assign(new VF.TabSlide(t, up ? VF.TabSlide.SLIDE_UP : VF.TabSlide.SLIDE_DOWN), { text: "" })
                  : n.hammer
                    ? new VF.TabTie(t, "")
                    : undefined;
                // A slide or a curve goes from the one number to the other, 2px clear of each.
                const x1 = fretEdges(tn, ti)[0] - 2;
                const x0 = t.firstNote ? fretEdges(t.firstNote, onTab.index)[1] + 2 : x1 - 20;
                if (tie) drawLink(ctx, tie, t.firstNote ? x0 : undefined, x1);
                // The H or P goes over the tab with the other labels, so it stacks above a bend's "full" and never on it.
                if (n.hammer) {
                  const letter = up ? "H" : "P";
                  ctx.save().setFont("Academico", 10);
                  const half = ctx.measureText(letter).width / 2;
                  ctx.restore();
                  tieLetters.push(textOverlay(ctx, letter, (x0 + x1) / 2 - half, ["Academico", 10, "normal"]));
                }
              });
            }
          }
          const stavePart = notation ? { note: sn, index: si, row } : undefined;
          held[n.string] =
            (n.tie || n.release) && prev
              ? { ...prev, stave: stavePart }
              : {
                  stave: stavePart,
                  tab: tn instanceof VF.TabNote ? { note: tn, index: ti, row } : undefined,
                  fret: n.fret,
                };
        });
      }

      const triplets: VexFlow.Tuplet[] = [];
      for (let k = 0; k < bar.events.length; k++) {
        if (bar.events[k].length !== TRIPLET) continue;
        triplets.push(new VF.Tuplet(staveNotes.slice(k, k + 3)));
        // Built only for its side effect: it sets the tab notes' triplet timing.
        new VF.Tuplet(tabNotes.slice(k, k + 3));
        k += 2;
      }

      const [numBeats, beatValue] = time.split("/").map(Number);
      const tv = new VF.Voice({ numBeats, beatValue }).setMode(VF.Voice.Mode.SOFT).addTickables(tabNotes);
      const sv = new VF.Voice({ numBeats, beatValue }).setMode(VF.Voice.Mode.SOFT).addTickables(staveNotes);
      const beams = notation ? VF.Beam.generateBeams(staveNotes, { groups: VF.Beam.getDefaultBeamGroups(time) }) : [];
      if (notation) VF.Accidental.applyAccidentals([sv], barKey);
      const formatter = new VF.Formatter();
      if (notation) formatter.joinVoices([sv]);
      formatter.joinVoices([tv]).format(notation ? [sv, tv] : [tv], tab.getNoteEndX() - startX - 14);
      // From here the notes of the tab know their stave, so the place of a note is its place in the row.
      tab.setContext(ctx);
      for (const note of tabNotes) note.setStave(tab);
      // VexFlow's narrowest bar lets the fret numbers of fast notes touch. So measure each two numbers in a row: how
      // many times wider the notes must stand for the tightest two to have their clear space.
      let spread = 1;
      for (let k = 1; k < tabNotes.length; k++) {
        if (!wide[k - 1] || !wide[k]) continue;
        const room = tabNotes[k].getAbsoluteX() - tabNotes[k - 1].getAbsoluteX();
        spread = Math.max(spread, ((wide[k - 1] + wide[k]) / 2 + clear[k]) / room);
      }
      const notesW = Math.max(
        formatter.getMinTotalWidth(),
        spread > 1 ? (tab.getNoteEndX() - startX - 14) * spread : 0,
      );
      // The share this bar needs: its notes at their narrowest, the space before them, and 8px to the barline.
      need.push(startX - x + notesW + 14 + 8 - (i === 0 ? lead : 0));
      // Formatting sets each roll line's offset, so move them left only after it.
      for (const [stroke, room] of rolls) stroke.setXShift(room - stroke.getXShift());

      if (stave) {
        notationParts.push(ctx.openGroup());
        stave.setContext(ctx).draw();
        sv.draw(ctx, stave);
        for (const beam of beams) beam.setContext(ctx).draw();
        for (const t of triplets) t.setContext(ctx).draw();
        for (const draw of staveLinks) draw();
        ctx.closeGroup();
      }
      const drawing: BarDrawing = { ctx, bar, stave, tab, tabNotes };
      const tempo = tempos.get(b);
      const capo = bar.capo ?? 0;
      const changes = [
        tempo && `♩︎ = ${tempo}`,
        capo !== (bars[b - 1]?.capo ?? 0) && (capo ? `Capo ${capo}` : "No capo"),
      ].filter((t): t is string => !!t);
      tabs.push({
        tab,
        // The staff isn't measured: in tab-only rows it carries the endings.
        draw: () => {
          const staff = ctx.openGroup();
          tab.setContext(ctx).draw();
          ctx.closeGroup();
          const marks = ctx.openGroup();
          tv.draw(ctx, tab);
          for (const draw of tabLinks) draw();
          drawTabMarks(drawing, palmMute, letRing);
          ctx.closeGroup();
          return [staff, marks];
        },
        after: () => {
          boxes.push({ row, x, width: w });
          bar.events.forEach((_, k) => {
            const tn = tabNotes[k];
            drawn.push({
              els: [notation && staveNotes[k].getSVGElement(), tn instanceof VF.TabNote && tn.getSVGElement()].filter(
                (el) => el instanceof SVGElement,
              ),
              x: tn.getAbsoluteX(),
              row,
            });
          });
        },
      });
      labels.push(() => drawLabels(drawing, startX, chordY, changes));
      anchors.push({
        names: bar.chords.map((c) => pretty(c.name)),
        xs: nameXs(drawing),
        startX,
        endX: tab.getNoteEndX(),
      });
    });
    const nameWidth = (name: string) => {
      if (!nameWidths.has(name)) {
        const probe = ctx.openGroup();
        drawName(ctx, name, 0, chordY);
        ctx.closeGroup();
        nameWidths.set(name, probe.querySelector("text")?.getComputedTextLength() ?? 0);
        probe.remove();
      }
      return nameWidths.get(name) ?? 0;
    };
    // A chord name starts at its note. Where the next name, or the edge of the row, comes too soon after it, its bar
    // needs more room: the notes of the bar then spread, and the name has its room over them.
    anchors.forEach(({ names, xs, startX, endX }, i) => {
      let grow = 0;
      xs.forEach((x, k) => {
        const next = xs[k + 1] ?? (i + 1 < count ? (anchors[i + 1].xs[0] ?? Infinity) : width + NAME_EDGE);
        const short = nameWidth(names[k]) + NAME_GAP - (next - x);
        // Only the part of the gap that is in this bar grows with the bar.
        if (short > 0) grow = Math.max(grow, (short * (endX - startX)) / Math.max(1, Math.min(next, endX) - x));
      });
      // shortcut: names widen a bar by half at most. Past that the names move left off their notes (fitNames).
      if (grow > 0) need[i] = Math.max(need[i], widths[i] + Math.min(grow, widths[i] / 2));
    });
    if (count > 1 && !shares && need.some((n, i) => n > widths[i])) {
      const total = need.reduce((a, b) => a + b, 0);
      if (total > rowW) count--;
      else shares = fitWidths(need, Math.max(total, count * even));
      held.splice(0, held.length, ...heldBefore);
      row.remove();
      continue;
    }

    // Over the tab, each line and label lands on whatever is already under it, from the first mark's height up.
    // Then the tab moves down until the stack clears the notation.
    const drafts = tabs.map((t) => t.draw());
    palmMute.end();
    letRing.end();
    const names = ctx.openGroup();
    const labelOverlays = labels.flatMap((draw) => draw());
    ctx.closeGroup();
    fitNames([...names.querySelectorAll("text")], width + NAME_EDGE);
    const overlays = [...tieLetters, ...palmMute.overlays(), ...letRing.overlays(), ...labelOverlays];
    const sky = drafts.flatMap(([, marks]) => ink(marks));
    const floor = Math.min(...tabs.map(({ tab }) => tab.getYForLine(0))) - 4;
    const placed = overlays.map((o) => {
      const under = sky.filter((s) => s.x1 > o.x0 - 3 && s.x0 < o.x1 + 3);
      const y = Math.min(floor, ...under.map((s) => s.top)) - 4 - o.depth;
      sky.push({ x0: o.x0, x1: o.x1, top: y - o.height, bottom: y + o.depth });
      return { o, y };
    });
    const clear = notation ? Math.max(...notationParts.flatMap(ink).map((p) => p.bottom)) + 4 : chordY + 6;
    const shift = Math.max(0, clear + 2 - Math.min(floor, ...sky.map((s) => s.top)));
    for (const g of drafts.flat()) g.setAttribute("transform", `translate(0 ${shift})`);
    for (const { o, y } of placed) o.draw(y + shift);
    for (const { after } of tabs) after();
    renderer.resize(width, height + shift);
    first += anchors.length;
    count = 0;
    shares = undefined;
    yield first;
  }
  return { notes: drawn, bars: boxes };
}
