// Draws a score with VexFlow: notation and tab, row by row. The marks VexFlow does not draw are in score-marks.ts.
import type * as VexFlow from "vexflow/bravura";
import { chordTones, keyScale, pretty, TUNING, written } from "@/lib/music";
import {
  type Bar,
  barNumber,
  bendAmount,
  NOTE_VALUES,
  noteMidi,
  type Song,
  type SongNote,
  stepBend,
  TRIPLETS,
} from "@/lib/songs";
import {
  type BarDrawing,
  drawHeadings,
  drawLabels,
  drawLink,
  drawName,
  drawNavigation,
  drawTabMarks,
  fitNames,
  fretEdges,
  headed,
  ink,
  NAME_GAP,
  nameXs,
  type Overlay,
  rowMarks,
  textOverlay,
  wave,
} from "./score-marks";
import type { VF } from "./score-vexflow";

export { loadVexFlow } from "./score-vexflow";
export type Drawn = { els: SVGElement[]; x: number; row: HTMLElement };
/** Where a bar is drawn: its row, and its place in the row. */
export type BarBox = { row: HTMLElement; x: number; width: number };
type Anchor<N> = { note: N; index: number; row: HTMLElement };
/** What a string sounds: where it was last drawn, its fret, and whether it is bent in steps (`bent`: see tabText). */
type Held = { stave?: Anchor<VexFlow.StaveNote>; tab?: Anchor<VexFlow.TabNote>; fret: number | null; bent?: boolean };
/** What goes on from one bar to the next: each string's sound, and the last slash, which a tied slash joins. */
type Carry = { strings: Held[]; slash?: Anchor<VexFlow.StemmableNote> };
// Bravura's one-bar repeat sign.
const SIMILE = "\uE500";

const LEAD = { notation: 100, tab: 40 };
const BEND_TEXT: Record<number, string> = { 2: "full", 1: "½", 0.5: "¼" };
const HOLLOW: Record<string, number> = { w: 0, h: 1 };

/** The notehead: a diamond for a natural or artificial harmonic, a triangle for a pinched one. */
const head = (n: SongNote, dur: string) =>
  n.harmonic || n.artificial ? "/h" : n.pinch ? `/t${HOLLOW[dur.replace("d", "")] ?? 2}` : "";

/** What the tab prints for a note, or nothing for one the string holds: a natural harmonic in angle brackets, a
 * trill's other fret after it, a tied note printed again in square brackets. A bend in steps prints the fret it
 * sounds at in round brackets, and so does its release (`bent`: the string sounds bent). */
function tabText(n: SongNote, bent: boolean) {
  if (n.fret === null) return "X";
  if (stepBend(n)) return `(${n.fret + bendAmount(n)})`;
  if (n.release && bent) return `(${n.fret})`;
  if (n.shown) return `[${n.fret}]`;
  if (n.tie || n.release) return null;
  if (n.harmonic) return `<${n.fret}>`;
  return n.trill === undefined ? String(n.fret) : `${n.fret}(${n.trill})`;
}
export const BAR_NUMBER_ROOM = 8;
// The width of one character of a fret number as the design types it (score.css), and the clear space after a number.
const TAB_DIGIT = 8;
const TAB_GAP = 4;
// The clear space between two fret numbers that a slide or a curve joins: room for the line.
const LINK_ROOM = 10;
// How far a chord name may reach into the side padding of the page (16px or more).
const NAME_EDGE = 12;
// How much further left a roll line sits than VexFlow puts it, to clear the tab numbers.
const ROLL_ROOM = 6;
// The room a slide from a grace note needs between that note and the next, for its line.
const GRACE_SLIDE_ROOM = 10;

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
  // The chord that sounds where each bar starts: the last one named before it.
  let currentChord: string | undefined;
  const chordsAtStart = bars.map((bar) => {
    const atStart = bar.chords[0]?.at === 0 ? bar.chords[0].name : currentChord;
    currentChord = bar.chords.at(-1)?.name ?? currentChord;
    return atStart;
  });
  const navigation = bars.some((b) => b.ending || b.segno || b.coda || b.toCoda || b.fine || b.jump);
  const headings = bars.some(headed);
  const chordY = navigation || headings ? 32 : 14;
  const staveY = chordY + 16;
  const tabY = notation ? staveY + 95 : chordY;
  const height = new VF.TabStave(0, tabY, 100).getYForLine(5) + 34;
  const drawn: Drawn[] = [];
  const boxes: BarBox[] = [];
  let carry: Carry = { strings: [] };
  // Tab numbers are centred on a note's x, noteheads start there: move the tab half a head right to line them up.
  const halfHead = notation ? new VF.StaveNote({ keys: ["b/4"], duration: "q" }).getGlyphWidth() / 2 : 0;

  // The widths of chord names as the design draws them.
  const nameWidths = new Map<string, number>();
  // A row holds `perRow` bars of one width. Where the notes or the chord names of a row need more room than that, the
  // row is drawn again: with one bar less while the bars do not fit the row, then with the crowded bars wider.
  let count = 0;
  let shares: number[] | undefined;
  for (let first = 0; first < bars.length; ) {
    const carried = { strings: [...carry.strings], slash: carry.slash };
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
    const overTab = rowMarks(ctx);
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
      (stave ?? tab).setMeasure(barNumber(bars, b));
      drawNavigation(VF, bar, bars[b - 1], bars[b + 1], stave, tab);
      const startX = Math.max(stave?.getNoteStartX() ?? 0, tab.getNoteStartX());
      stave?.setNoteStartX(startX);
      tab.setNoteStartX(startX + halfHead);

      const staveNotes: VexFlow.StemmableNote[] = [];
      // A one-bar repeat sign stands for the notes: nothing ties across it.
      if (bar.simile) carry = { strings: [] };
      const held = carry.strings;
      const tabNotes: (VexFlow.TabNote | VexFlow.GhostNote)[] = [];
      const staveLinks: (() => void)[] = [];
      const tabLinks: (() => void)[] = [];
      const rolls: [VexFlow.Stroke, number][] = [];
      const articulations: (() => void)[] = [];
      // Of each event: the width of its widest fret number as the design types it (none: 0), and the clear space
      // that number needs before it.
      const wide: number[] = [];
      const clear: number[] = [];

      for (const [k, e] of bar.events.entries()) {
        const dur = NOTE_VALUES[e.length];
        if (bar.simile) {
          staveNotes.push(new VF.GhostNote(dur));
          tabNotes.push(new VF.GhostNote(dur));
          wide.push(0);
          clear.push(TAB_GAP);
          continue;
        }
        const notes = e.notes.map((n) => ({ n, midi: noteMidi(n, e.notes, bar.capo) })).sort((p, q) => p.midi - q.midi);
        // A note that is not in the key is spelt as the chord that sounds has it: B♭ in C7, not A♯.
        const tones = chordTones(bar.chords.findLast((c) => c.at <= e.at + 1e-6)?.name ?? chordsAtStart[b]);
        // A rest that fills the bar hangs from the fourth line, in the middle of the bar.
        const barRest = !notes.length && !e.slash && bar.events.length === 1;
        // A slash of a half note or longer is a diamond: strike the chord once and let it sound.
        const diamond = e.slash && e.length >= 8;
        const sn = new VF.StaveNote({
          keys: notes.length
            ? notes.map(({ n, midi }) => written(midi, scale, n.fret === null, tones).key + head(n, dur))
            : e.slash
              ? // On the middle line, spelt as the key has it, so a slash takes no accidental.
                [`${(scale.find((n) => n.startsWith("B")) ?? "B").toLowerCase()}/4${diamond ? "/h" : ""}`]
              : [barRest && dur === "w" ? "d/5" : "b/4"],
          duration: notes.length || e.slash ? dur : `${dur}r`,
          ...(e.slash && !diamond && { type: "s" }),
          alignCenter: barRest,
          autoStem: true,
        });
        // A beat slash has no stem.
        if (e.slash && e.length <= 4) sn.setStemStyle({ strokeStyle: "transparent", fillStyle: "transparent" });
        if (dur.endsWith("d")) VF.Dot.buildAndAttach([sn], { all: true });
        const played = notes.flatMap(({ n }) => {
          const text = tabText(n, !!held[n.string]?.bent);
          return text === null ? [] : [{ n, text }];
        });
        wide.push(Math.max(0, ...played.map(({ text }) => text.length)) * TAB_DIGIT);
        clear.push(played.some(({ n }) => n.hammer || n.slide) ? LINK_ROOM : TAB_GAP);
        const tn = played.length
          ? new VF.TabNote({
              positions: played.map(({ n, text }) => ({ str: 6 - n.string, fret: text })),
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
          // The side of the head: known only once the beams have set the stems.
          articulations.push(() => {
            const up = sn.getStemDirection() === VF.Stem.UP;
            sn.addModifier(
              new VF.Articulation(code).setPosition(up ? VF.ModifierPosition.BELOW : VF.ModifierPosition.ABOVE),
              up ? 0 : notes.length - 1,
            );
          });
          // With the notation off the tab shows it, stacked with its other marks. Books print it on the notes only.
          if (!notation && tn instanceof VF.TabNote)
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

        if (e.slash) {
          const prev = carry.slash;
          if (e.slash === "tied" && prev)
            staveLinks.push(() =>
              new VF.StaveTie({
                firstNote: prev.row === row ? prev.note : null,
                lastNote: sn,
                firstIndexes: [0],
                lastIndexes: [0],
              })
                .setContext(ctx)
                .draw(),
            );
          carry.slash = notation ? { note: sn, index: 0, row } : undefined;
        }

        const graced = notes
          .flatMap(({ n }, si) =>
            n.grace === undefined
              ? []
              : [{ n, si, ti: played.findIndex((p) => p.n === n), fret: n.grace, midi: TUNING[n.string] + n.grace }],
          )
          .sort((a, b) => a.midi - b.midi);
        if (graced.length) {
          const slides = graced.some((g) => g.n.graceSlide);
          const attach = (parent: VexFlow.Note, index: number, note: VexFlow.StemmableNote) => {
            const group = new VF.GraceNoteGroup([note]);
            if (slides) {
              // Wider than its notes: it then stands further left, with room for the line.
              const width = group.getWidth.bind(group);
              group.getWidth = () => width() + GRACE_SLIDE_ROOM;
            }
            parent.addModifier(group, index);
          };
          const line = (x0: number, y0: number, x1: number, y1: number) => {
            ctx.beginPath().moveTo(x0, y0).lineTo(x1, y1);
            ctx.stroke();
          };
          // VexFlow's own grace slur always lands on the chord's lowest note, so it is drawn here instead. A chord
          // has one slur, or a line from each note that slides.
          const small = new VF.GraceNote({
            keys: graced.map((g) => written(g.midi + (bar.capo ?? 0), scale, false, tones).key),
            duration: "8",
            slash: true,
          });
          attach(sn, graced[0].si, small);
          staveLinks.push(() => {
            if (!stave) return;
            if (slides) {
              for (const [i, g] of graced.entries())
                if (g.n.graceSlide)
                  line(small.getNoteHeadEndX() + 1, small.getYs()[i], sn.getNoteHeadBeginX() - 1, sn.getYs()[g.si]);
              return;
            }
            // One grace note is slurred under the heads, away from its stem; a grace chord over its top note.
            const top = graced.length - 1;
            const tie = new VF.StaveTie({
              firstNote: small,
              lastNote: sn,
              firstIndexes: [top],
              lastIndexes: [graced[top].si],
            });
            Object.assign(tie.renderOptions, { cp2: 12, yShift: 7 });
            tie.setDirection(top ? -small.getStemDirection() : small.getStemDirection());
            const middle = (note: VexFlow.StaveNote) => (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
            drawLink(ctx, tie, middle(small), middle(sn));
          });
          const frets = graced.filter((g) => g.ti >= 0);
          if (tn instanceof VF.TabNote && frets.length) {
            const onTab = new VF.GraceTabNote({
              positions: frets.map((g) => ({ str: 6 - g.n.string, fret: g.fret })),
              duration: "8",
            });
            attach(tn, frets[0].ti, onTab);
            // A trill prints its other fret after the fret: that part is not under the curve.
            const edges = (g: (typeof frets)[number]) =>
              fretEdges(tn, g.ti, g.n.trill === undefined ? undefined : String(g.n.fret).length);
            tabLinks.push(() => {
              if (slides) {
                for (const [i, g] of frets.entries()) {
                  if (!g.n.graceSlide) continue;
                  const y = tab.getYForLine(5 - g.n.string);
                  const rise = (g.n.fret ?? 0) > g.fret ? 4 : -4;
                  line(fretEdges(onTab, i)[1] + 1, y + rise, edges(g)[0] - 1, y - rise);
                }
                return;
              }
              // The one slur of a chord goes over its highest string, from the middle of one number to the other.
              const i = frets.reduce((best, g, i) => (g.n.string > frets[best].n.string ? i : best), 0);
              const tie = new VF.TabTie({
                firstNote: tn,
                lastNote: onTab,
                firstIndexes: [frets[i].ti],
                lastIndexes: [i],
              });
              Object.assign(tie.renderOptions, { cp2: 12, yShift: 5 });
              const [from, to] = [edges(frets[i]), fretEdges(onTab, i)];
              drawLink(ctx, tie, (from[0] + from[1]) / 2, (to[0] + to[1]) / 2);
            });
          }
        }

        // A chord has one H or P, and one RP.
        const lettered = { done: false };
        const repicked = played.find(({ n }) => n.repick)?.n;
        notes.forEach(({ n }, si) => {
          const ti = played.findIndex((p) => p.n === n);
          const prev = held[n.string];
          const bend = stepBend(n) ? 0 : bendAmount(n);
          if (ti >= 0 && bend) {
            // A pre-bend's arrow goes straight up: the string is bent before it is struck.
            const up = { type: VF.Bend.UP, text: BEND_TEXT[bend], ...(n.preBend && { width: 0 }) };
            // Only the next thing this string does, past any held ties, can release this bend.
            const released = bar.events
              .slice(k + 1)
              .flatMap((x) => x.notes)
              .find((m) => m.string === n.string && !m.tie)?.release;
            tn.addModifier(new VF.Bend(released ? [up, { type: VF.Bend.DOWN, text: "" }] : [up]), ti);
          }
          if (n.scrape) tn.addModifier(new VF.Annotation("P.S."), ti);
          if (n.trill !== undefined) sn.addModifier(new VF.Ornament("tr"), si);
          const label = [
            n.artificial && `AH ${(n.fret ?? 0) + 12}`,
            n.pinch && "PH",
            n.trill !== undefined && "tr",
            stepBend(n) && "BU",
            n.release && prev?.bent && "BD",
          ];
          if (ti >= 0) for (const text of label.filter(Boolean)) tn.addModifier(new VF.Annotation(String(text)), ti);
          if (n === repicked)
            tn.addModifier(new VF.Annotation("RP").setVerticalJustification(VF.Annotation.VerticalJustify.BOTTOM), ti);

          if (n.slideIn || n.slideOut || n.slideUp)
            staveLinks.push(() => {
              const y = sn.getYs()[si];
              const [left, right] = [sn.getNoteHeadBeginX(), sn.getNoteHeadEndX()];
              ctx.beginPath();
              if (n.slideIn) ctx.moveTo(left - 14, y + 6).lineTo(left - 3, y);
              if (n.slideOut) ctx.moveTo(right + 3, y).lineTo(right + 14, y + 6);
              if (n.slideUp) ctx.moveTo(right + 3, y).lineTo(right + 14, y - 6);
              ctx.stroke();
            });
          // A note the string sounds without a new stroke is joined to the one before: a tie, a slur, a slide.
          if (prev && (n.tie || n.hammer || n.slide || (n.release && prev.bent))) {
            const span = <N extends VexFlow.Note>(from: Anchor<N>, lastNote: VexFlow.Note, lastIndex: number) => ({
              firstNote: from.row === row ? from.note : null,
              lastNote,
              firstIndexes: [from.index],
              lastIndexes: [lastIndex],
            });
            const onStave = prev.stave;
            if (onStave)
              staveLinks.push(() => {
                if (!n.slide) {
                  const tie = new VF.StaveTie(span(onStave, sn, si));
                  // The ties of a chord part: the upper notes' curve up, the lower notes' down.
                  const middle = (notes.length - 1) / 2;
                  if (si !== middle) tie.setDirection(si < middle ? 1 : -1);
                  tie.setContext(ctx).draw();
                  return;
                }
                const [x1, y1] = [sn.getNoteHeadBeginX() - 2, sn.getYs()[si]];
                const from = onStave.row === row ? onStave.note : null;
                const x0 = from ? from.getNoteHeadEndX() + 2 : x1 - 20;
                const y0 = from ? from.getYs()[onStave.index] : y1 + ((n.fret ?? 0) > (prev.fret ?? 0) ? 4 : -4);
                ctx.beginPath().moveTo(x0, y0).lineTo(x1, y1);
                ctx.stroke();
              });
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
                if (n.hammer && !lettered.done) {
                  lettered.done = true;
                  const letter = up ? "H" : "P";
                  ctx.save().setFont("Academico", 10);
                  const half = ctx.measureText(letter).width / 2;
                  ctx.restore();
                  overTab.letters.push(textOverlay(ctx, letter, (x0 + x1) / 2 - half, ["Academico", 10, "normal"]));
                }
              });
            }
          }
          const stavePart = notation ? { note: sn, index: si, row } : undefined;
          held[n.string] =
            (n.tie || n.release) && prev
              ? {
                  ...prev,
                  stave: stavePart,
                  // What follows leaves from a number printed in brackets.
                  ...(ti >= 0 && tn instanceof VF.TabNote && { tab: { note: tn, index: ti, row } }),
                  bent: stepBend(n),
                }
              : {
                  stave: stavePart,
                  tab: tn instanceof VF.TabNote ? { note: tn, index: ti, row } : undefined,
                  fret: n.fret,
                };
        });
      }

      const triplets: VexFlow.Tuplet[] = [];
      for (let k = 0; k < bar.events.length && !bar.simile; k++) {
        if (!TRIPLETS.includes(bar.events[k].length)) continue;
        triplets.push(new VF.Tuplet(staveNotes.slice(k, k + 3)));
        // Built only for its side effect: it sets the tab notes' triplet timing.
        new VF.Tuplet(tabNotes.slice(k, k + 3));
        k += 2;
      }

      const [numBeats, beatValue] = time.split("/").map(Number);
      const tv = new VF.Voice({ numBeats, beatValue }).setMode(VF.Voice.Mode.SOFT).addTickables(tabNotes);
      const sv = new VF.Voice({ numBeats, beatValue }).setMode(VF.Voice.Mode.SOFT).addTickables(staveNotes);
      const beams =
        notation && !bar.simile
          ? VF.Beam.generateBeams(staveNotes, { groups: VF.Beam.getDefaultBeamGroups(time) })
          : [];
      // Over the notes, as printed: beaming moves a bracket to the stem's side.
      for (const t of triplets) t.setTupletLocation(VF.Tuplet.LOCATION_TOP);
      for (const add of articulations) add();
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
        notationParts.push(ctx.openGroup("notation"));
        stave.setContext(ctx).draw();
        sv.draw(ctx, stave);
        for (const beam of beams) beam.setContext(ctx).draw();
        for (const t of triplets) t.setContext(ctx).draw();
        for (const draw of staveLinks) draw();
        ctx.closeGroup();
      }
      drawHeadings(ctx, bar, x, w);
      /** The one-bar repeat sign, in the middle of the notes' room. */
      const drawSimile = (y: number) => {
        ctx.save().setFont("Bravura", 30);
        ctx.fillText(SIMILE, (startX + tab.getNoteEndX() - ctx.measureText(SIMILE).width) / 2, y);
        ctx.restore();
      };
      if (bar.simile && stave) drawSimile(stave.getYForLine(2));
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
          const staff = ctx.openGroup("tabstaff");
          tab.setContext(ctx).draw();
          ctx.closeGroup();
          const marks = ctx.openGroup("tabmarks");
          tv.draw(ctx, tab);
          for (const draw of tabLinks) draw();
          drawTabMarks(drawing, overTab);
          if (bar.simile && !stave) drawSimile(tab.getYForLine(2.5));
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
      carry = carried;
      row.remove();
      continue;
    }

    // Over the tab, each line and label lands on whatever is already under it, from the first mark's height up.
    // Then the tab moves down until the stack clears the notation.
    const drafts = tabs.map((t) => t.draw());
    overTab.end();
    const names = ctx.openGroup();
    const labelOverlays = labels.flatMap((draw) => draw());
    ctx.closeGroup();
    fitNames([...names.querySelectorAll("text")], width + NAME_EDGE);
    const notationInk = notationParts.flatMap(ink);
    // Vibrato shows over both staves, as printed: on the notation, over its notes and their ties.
    for (const { x0, x1 } of notation ? overTab.vibrato.list : []) {
      const top = Math.min(...notationInk.filter((p) => p.x1 > x0 && p.x0 < x1).map((p) => p.top));
      wave(ctx, x0, x1, Math.max(chordY + 8, top - 6));
    }
    const overlays = [...overTab.overlays(), ...labelOverlays];
    const sky = drafts.flatMap(([, marks]) => ink(marks));
    const floor = Math.min(...tabs.map(({ tab }) => tab.getYForLine(0))) - 4;
    const placed = overlays.map((o) => {
      const under = sky.filter((s) => s.x1 > o.x0 - 3 && s.x0 < o.x1 + 3);
      const y = Math.min(floor, ...under.map((s) => s.top)) - 4 - o.depth;
      sky.push({ x0: o.x0, x1: o.x1, top: y - o.height, bottom: y + o.depth });
      return { o, y };
    });
    const clear = notation ? Math.max(...notationInk.map((p) => p.bottom)) + 4 : chordY + 6;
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
