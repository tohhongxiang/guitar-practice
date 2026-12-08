import type * as VexFlow from "vexflow/core";
import { chordTones, keyScale, pretty, TUNING, written } from "@/lib/music";
import {
  type Bar,
  barNumber,
  bendAmount,
  headed,
  NOTE_VALUES,
  noteMidi,
  type Song,
  type SongNote,
  stepBend,
  TRIPLETS,
} from "@/lib/songs";
import { drawStaveLink, drawTabLink, type End, type StaveLink, type TabLink } from "./score-links";
import {
  type BarDrawing,
  drawHeadings,
  drawLabels,
  drawLyric,
  drawName,
  drawNavigation,
  drawTabMarks,
  fitNames,
  lyricXs,
  NAME_GAP,
  nameXs,
  type Overlay,
  rowMarks,
  wave,
} from "./score-marks";
import { BAR_NUMBER_ROOM, rowLayout, TEXT_PRESENTATION } from "./score-layout";
import { type Fonts, type Measure, rowContext, type SvgNode } from "./score-svg";
import type { VF } from "./score-vexflow";

export type RowDrawing = {
  bar: number;
  svg: string;
  height: number;
  bars: { x: number; width: number }[];
  notes: { x: number; ids: string[] }[];
};
export type ScoreInput = {
  song: Pick<Song, "key" | "tempos">;
  bars: Bar[];
  notation: boolean;
  tab: boolean;
  lyrics: boolean;
  width: number;
  barMin: number;
};
type Held = { fret: number | null; printed: boolean; bent?: boolean };
type Carry = { strings: (Held | undefined)[]; slash: boolean };
const SIMILE = "\uE500";
const LEDGER_LINE = { strokeStyle: "var(--ledger)" };

function beamsOf(VF: VF, notes: VexFlow.StemmableNote[], bar: Bar, time: string) {
  const groups = VF.Beam.getDefaultBeamGroups(time);
  const [count, unit] = time.split("/").map(Number);
  const full = (count * 16) / unit;
  const offset = full - bar.events.reduce((sum, e) => sum + e.length, 0);
  if (!bar.pickup || offset < 1e-6) return VF.Beam.generateBeams(notes, { groups });
  const starts = [0];
  for (let i = 0, at = 0; at < full; i++) {
    const { numerator, denominator } = groups[i % groups.length];
    starts.push((at += (16 * numerator) / denominator));
  }
  const runs = new Map<number, VexFlow.StemmableNote[]>();
  bar.events.forEach((e, k) => {
    const group = starts.findLastIndex((g) => g <= offset + e.at + 1e-6);
    runs.set(group, [...(runs.get(group) ?? []), notes[k]]);
  });
  return [...runs.values()].flatMap((run) => VF.Beam.generateBeams(run, { groups: [new VF.Fraction(full, 16)] }));
}
const BEND_TEXT: Record<number, string> = { 2: "full", 1: "½", 0.5: "¼" };
const HOLLOW: Record<string, number> = { w: 0, h: 1 };

const head = (n: SongNote, dur: string) =>
  n.harmonic || n.artificial ? "/h" : n.pinch ? `/t${HOLLOW[dur.replace("d", "")] ?? 2}` : "";

function tabText(n: SongNote, bent: boolean) {
  if (n.fret === null) return "X";
  if (stepBend(n)) return `(${n.fret + bendAmount(n)})`;
  if (n.release && bent) return `(${n.fret})`;
  if (n.shown) return `[${n.fret}]`;
  if (n.tie || n.release) return null;
  if (n.harmonic) return `<${n.fret}>`;
  return n.trill === undefined ? String(n.fret) : `${n.fret}(${n.trill})`;
}
const hold = (n: SongNote, prev: Held | undefined, printed: boolean, inTab: boolean): Held =>
  (n.tie || n.release) && prev
    ? { ...prev, printed: printed || prev.printed, bent: stepBend(n) }
    : { fret: n.fret, printed: inTab };

function carryInto(bars: Bar[], notation: boolean, end: number) {
  let carry: Carry = { strings: [], slash: false };
  for (const bar of bars.slice(0, end)) {
    if (bar.simile) carry = { strings: [], slash: false };
    else
      for (const e of bar.events) {
        const printed = e.notes.map((n) => tabText(n, !!carry.strings[n.string]?.bent) !== null);
        e.notes.forEach((n, i) => {
          carry.strings[n.string] = hold(n, carry.strings[n.string], printed[i], printed.includes(true));
        });
        if (e.slash) carry.slash = notation;
      }
  }
  return carry;
}

const TAB_DIGIT = 8;
const TAB_GAP = 4;
const LINK_ROOM = 10;
const NAME_EDGE = 12;
const WIDEN_TRIES = 4;
const ROLL_ROOM = 6;
const GRACE_SLIDE_ROOM = 10;
const LYRIC_LINE = 20;
const LYRIC_ASCENT = 14;
const LYRIC_GAP = 6;
const HYPHEN_ROOM = 14;
const HYPHEN = 5;

export function fitWidths(need: number[], total: number) {
  let rest = total;
  let n = need.length;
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
  measure: Measure,
  fonts: Fonts,
  { song, bars, notation, tab: showTab, lyrics: showLyrics, width, barMin }: ScoreInput,
  view: () => number = () => 0,
): Generator<RowDrawing, void> {
  const { lead, perRow, evenW } = rowLayout(width, notation, barMin, bars.length);
  const rowW = evenW * perRow;
  let currentKey = song.key;
  const tempos = new Map(song.tempos?.map((t) => [t.bar - 1, t.bpm]));
  const keys = bars.map((bar) => (currentKey = bar.key ?? currentKey));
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
  const todo = perRow === 1 ? bars.map(() => true) : undefined;
  const start = Math.max(0, todo?.indexOf(true, view()) ?? 0);
  let carry = carryInto(bars, notation, start);
  const halfHead = notation ? new VF.StaveNote({ keys: ["b/4"], duration: "q" }).getGlyphWidth() / 2 : 0;

  const nameWidths = new Map<string, number>();
  let count = 0;
  let shares: number[] | undefined;
  let tries = 0;
  let kept: number[] = [];
  for (let first = start; first < bars.length; ) {
    const carried = { strings: [...carry.strings], slash: carry.slash };
    const whole = Math.min(perRow, bars.length - first);
    count ||= whole;
    const even = rowW / (count === whole ? perRow : count);
    const widths = shares ?? Array<number>(count).fill(even);
    const need: number[] = [];
    const anchors: {
      names: string[];
      xs: number[];
      lyrics: ReturnType<typeof lyricXs>;
      startX: number;
      endX: number;
    }[] = [];
    const ctx = rowContext(VF, measure, fonts);
    const drawing: RowDrawing = { bar: first, svg: "", height: 0, bars: [], notes: [] };
    ctx.resize(width, height);
    ctx.setFillStyle("currentColor");
    ctx.setStrokeStyle("currentColor");
    ctx.setBackgroundFillStyle("var(--paper)");
    const overTab = rowMarks(ctx);
    const on: { stave: End<VexFlow.StaveNote>[]; tab: End<VexFlow.TabNote>[]; slash?: End<VexFlow.StaveNote> } = {
      stave: [],
      tab: [],
    };
    const notationParts: SvgNode[] = [];
    const labels: (() => Overlay[])[] = [];
    const tabs: { tab: VexFlow.TabStave; draw: () => SvgNode[]; after: () => void }[] = [];

    bars.slice(first, first + count).forEach((bar, i) => {
      const b = first + i;
      const barKey = keys[b];
      const scale = keyScale(barKey);
      const x = BAR_NUMBER_ROOM + (i === 0 ? 0 : lead + widths.slice(0, i).reduce((a, b) => a + b, 0));
      const w = (i === 0 ? lead : 0) + widths[i];
      const time = bar.time ?? "4/4";
      const stave = notation ? new VF.Stave(x, staveY, w) : undefined;
      stave?.setDefaultLedgerLineStyle(LEDGER_LINE);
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
      if (bar.simile) carry = { strings: [], slash: false };
      const held = carry.strings;
      const tabNotes: (VexFlow.TabNote | VexFlow.GhostNote)[] = [];
      const staveLinks: StaveLink[] = [];
      const tabLinks: TabLink[] = [];
      const rolls: [VexFlow.Stroke, number][] = [];
      const articulations: (() => void)[] = [];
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
        const tones = chordTones(bar.chords.findLast((c) => c.at <= e.at + 1e-6)?.name ?? chordsAtStart[b]);
        const barRest = !notes.length && !e.slash && bar.events.length === 1;
        const diamond = e.slash && e.length >= 8;
        const sn = new VF.StaveNote({
          keys: notes.length
            ? notes.map(({ n, midi }) => written(midi, scale, n.fret === null, tones).key + head(n, dur))
            : e.slash
              ? [`${(scale.find((n) => n.startsWith("B")) ?? "B").toLowerCase()}/4${diamond ? "/h" : ""}`]
              : [barRest && dur === "w" ? "d/5" : "b/4"],
          duration: notes.length || e.slash ? dur : `${dur}r`,
          ...(e.slash && !diamond && { type: "s" }),
          alignCenter: barRest,
          autoStem: true,
        });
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
          const at = tn.getAbsoluteX.bind(tn);
          tn.getAbsoluteX = () => at() + centre;
        }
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
          articulations.push(() => {
            const up = sn.getStemDirection() === VF.Stem.UP;
            sn.addModifier(
              new VF.Articulation(code).setPosition(up ? VF.ModifierPosition.BELOW : VF.ModifierPosition.ABOVE),
              up ? 0 : notes.length - 1,
            );
          });
          if (!notation && tn instanceof VF.TabNote)
            tn.addModifier(new VF.Articulation(code).setPosition(VF.ModifierPosition.ABOVE), 0);
        }
        if (e.notes.some((n) => n.tremolo)) sn.addModifier(new VF.Tremolo(3), 0);
        if (e.notes.some((n) => n.roll)) {
          const onStave = new VF.Stroke(VF.Stroke.Type.ROLL_DOWN);
          const onTab = new VF.Stroke(VF.Stroke.Type.ROLL_DOWN);
          sn.addStroke(0, onStave);
          if (tn instanceof VF.TabNote) tn.addStroke(0, onTab);
          rolls.push([onStave, ROLL_ROOM - halfHead], [onTab, ROLL_ROOM + centre]);
        }
        staveNotes.push(sn);
        tabNotes.push(tn);

        if (e.slash) {
          if (e.slash === "tied" && carry.slash)
            staveLinks.push({ kind: "curve", from: on.slash ?? null, to: { note: sn, index: 0 } });
          carry.slash = notation;
          on.slash = { note: sn, index: 0 };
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
              const width = group.getWidth.bind(group);
              group.getWidth = () => width() + GRACE_SLIDE_ROOM;
            }
            parent.addModifier(group, index);
          };
          const small = new VF.GraceNote({
            keys: graced.map((g) => written(g.midi + (bar.capo ?? 0), scale, false, tones).key),
            duration: "8",
            slash: true,
          });
          attach(sn, graced[0].si, small);
          const top = graced.length - 1;
          if (!slides)
            staveLinks.push({
              kind: "grace-curve",
              from: { note: small, index: top },
              to: { note: sn, index: graced[top].si },
            });
          for (const [i, g] of graced.entries())
            if (g.n.graceSlide)
              staveLinks.push({ kind: "grace-slide", from: { note: small, index: i }, to: { note: sn, index: g.si } });
          const frets = graced.filter((g) => g.ti >= 0);
          if (tn instanceof VF.TabNote && frets.length) {
            const onTab = new VF.GraceTabNote({
              positions: frets.map((g) => ({ str: 6 - g.n.string, fret: g.fret })),
              duration: "8",
            });
            attach(tn, frets[0].ti, onTab);
            const onHighestString = frets.reduce((best, g, i) => (g.n.string > frets[best].n.string ? i : best), 0);
            const { n, ti } = frets[onHighestString];
            if (!slides)
              tabLinks.push({
                kind: "grace-curve",
                from: { note: onTab, index: onHighestString },
                to: { note: tn, index: ti },
                fretChars: n.trill === undefined ? undefined : String(n.fret).length,
              });
            for (const [i, g] of frets.entries())
              if (g.n.graceSlide)
                tabLinks.push({
                  kind: "grace-slide",
                  toHigherFret: (g.n.fret ?? 0) > g.fret,
                  from: { note: onTab, index: i },
                  to: { note: tn, index: g.ti },
                });
          }
        }

        let chordHasLetter = false;
        const repicked = played.find(({ n }) => n.repick)?.n;
        notes.forEach(({ n }, si) => {
          const ti = played.findIndex((p) => p.n === n);
          const prev = held[n.string];
          const bend = stepBend(n) ? 0 : bendAmount(n);
          if (ti >= 0 && bend) {
            const up = { type: VF.Bend.UP, text: BEND_TEXT[bend], ...(n.preBend && { width: 0 }) };
            const released = bar.events
              .slice(k + 1)
              .flatMap((x) => x.notes)
              .find((m) => m.string === n.string && !m.tie)?.release;
            tn.addModifier(new VF.Bend(released ? [up, { type: VF.Bend.DOWN, text: "" }] : [up]), ti);
          }
          if (n.scrape) tn.addModifier(new VF.Annotation("P.S."), ti);
          if (n.trill !== undefined) sn.addModifier(new VF.Ornament("tr"), si);
          const label = [
            n.artificial && `AH ${n.touch ?? (n.fret ?? 0) + 12}`,
            n.pinch && (n.touch === undefined ? "PH" : `PH ${n.touch}`),
            n.trill !== undefined && "tr",
            stepBend(n) && "BU",
            n.release && prev?.bent && "BD",
          ];
          if (ti >= 0) for (const text of label.filter(Boolean)) tn.addModifier(new VF.Annotation(String(text)), ti);
          if (n === repicked)
            tn.addModifier(new VF.Annotation("RP").setVerticalJustification(VF.Annotation.VerticalJustify.BOTTOM), ti);

          if (n.slideIn || n.slideOut || n.slideUp) {
            staveLinks.push({ kind: "free-slides", at: { note: sn, index: si }, slides: n });
            tabLinks.push({ kind: "free-slides", note: tn, stringY: tab.getYForLine(5 - n.string), slides: n });
          }
          if (prev && (n.tie || n.hammer || n.slide || (n.release && prev.bent))) {
            const toHigherFret = (n.fret ?? 0) > (prev.fret ?? 0);
            if (notation) {
              const between = { from: on.stave[n.string] ?? null, to: { note: sn, index: si } };
              const middleOfChord = (notes.length - 1) / 2;
              const side = si < middleOfChord ? "below" : si > middleOfChord ? "above" : undefined;
              staveLinks.push(
                n.slide ? { kind: "slide", toHigherFret, ...between } : { kind: "curve", side, ...between },
              );
            }
            if (prev.printed && ti >= 0 && tn instanceof VF.TabNote && (n.slide || n.hammer)) {
              const between = { from: on.tab[n.string] ?? null, to: { note: tn, index: ti } };
              if (n.slide) tabLinks.push({ kind: "slide", toHigherFret, ...between });
              else {
                const letter = chordHasLetter ? undefined : toHigherFret ? "H" : "P";
                tabLinks.push({ kind: "curve", letter, ...between });
                chordHasLetter = true;
              }
            }
          }
          const goesOn = (n.tie || n.release) && prev;
          held[n.string] = hold(n, prev, ti >= 0, tn instanceof VF.TabNote);
          on.stave[n.string] = { note: sn, index: si };
          if (tn instanceof VF.TabNote && (ti >= 0 || !goesOn)) on.tab[n.string] = { note: tn, index: ti };
          else if (!goesOn) delete on.tab[n.string];
        });
      }

      const triplets: VexFlow.Tuplet[] = [];
      const timeAsTriplet = (notes: VexFlow.Note[]) => void new VF.Tuplet(notes);
      for (let k = 0; k < bar.events.length && !bar.simile; k++) {
        if (!TRIPLETS.includes(bar.events[k].length)) continue;
        triplets.push(new VF.Tuplet(staveNotes.slice(k, k + 3)));
        timeAsTriplet(tabNotes.slice(k, k + 3));
        k += 2;
      }

      const [numBeats, beatValue] = time.split("/").map(Number);
      const tv = new VF.Voice({ numBeats, beatValue }).setMode(VF.Voice.Mode.SOFT).addTickables(tabNotes);
      const sv = new VF.Voice({ numBeats, beatValue }).setMode(VF.Voice.Mode.SOFT).addTickables(staveNotes);
      const beams = notation && !bar.simile ? beamsOf(VF, staveNotes, bar, time) : [];
      for (const t of triplets) t.setTupletLocation(VF.Tuplet.LOCATION_TOP);
      for (const add of articulations) add();
      if (notation) VF.Accidental.applyAccidentals([sv], barKey);
      const formatter = new VF.Formatter();
      if (notation) formatter.joinVoices([sv]);
      formatter.joinVoices([tv]).format(notation ? [sv, tv] : [tv], tab.getNoteEndX() - startX - 14);
      tab.setContext(ctx);
      for (const note of tabNotes) note.setStave(tab);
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
      need.push(startX - x + notesW + 14 + 8 - (i === 0 ? lead : 0));
      for (const [stroke, room] of rolls) stroke.setXShift(room - stroke.getXShift());

      if (stave) {
        notationParts.push(ctx.open("notation"));
        stave.setContext(ctx).draw();
        sv.draw(ctx, stave);
        for (const beam of beams) beam.setContext(ctx).draw();
        for (const t of triplets) t.setContext(ctx).draw();
        for (const link of staveLinks) drawStaveLink(VF, ctx, link);
        ctx.closeGroup();
      }
      drawHeadings(ctx, bar, x, w, width);
      const drawSimile = (y: number) => {
        ctx.save().setFont("Bravura", 30);
        ctx.fillText(SIMILE, (startX + tab.getNoteEndX() - ctx.measureText(SIMILE).width) / 2, y);
        ctx.restore();
      };
      if (bar.simile && stave) drawSimile(stave.getYForLine(2));
      const barDrawing: BarDrawing = { ctx, bar, stave, tab, tabNotes };
      const tempo = tempos.get(b);
      const capo = bar.capo ?? 0;
      const changes = [
        tempo && `♩${TEXT_PRESENTATION} = ${tempo}`,
        capo !== (bars[b - 1]?.capo ?? 0) && (capo ? `Capo ${capo}` : "No capo"),
      ].filter((t): t is string => !!t);
      tabs.push({
        tab,
        draw: () => {
          const staff = ctx.open("tabstaff");
          tab.setContext(ctx).draw();
          ctx.closeGroup();
          const marks = ctx.open("tabmarks");
          tv.draw(ctx, tab);
          for (const link of tabLinks) drawTabLink(VF, ctx, link, overTab.letters);
          drawTabMarks(barDrawing, overTab);
          if (bar.simile && !stave) drawSimile(tab.getYForLine(2.5));
          ctx.closeGroup();
          return [staff, marks];
        },
        after: () => {
          drawing.bars.push({ x, width: w });
          bar.events.forEach((_, k) => {
            const ids = [staveNotes[k], tabNotes[k]].flatMap((note) => ctx.groupOf(note)?.getAttribute("id") ?? []);
            drawing.notes.push({ ids, x: tabNotes[k].getAbsoluteX() });
          });
        },
      });
      labels.push(() => drawLabels(barDrawing, startX, chordY, changes));
      anchors.push({
        names: bar.chords.map((c) => pretty(c.name)),
        xs: nameXs(barDrawing),
        lyrics: showLyrics ? lyricXs(barDrawing) : [],
        startX,
        endX: tab.getNoteEndX(),
      });
    });
    const textWidth = (key: string, draw: () => void, group?: string) => {
      if (!nameWidths.has(key)) {
        const probe = ctx.open(group);
        draw();
        ctx.closeGroup();
        nameWidths.set(key, ctx.widthOf(probe.all("text")[0]));
        probe.remove();
      }
      return nameWidths.get(key) ?? 0;
    };
    const nameWidth = (name: string) => textWidth(name, () => drawName(ctx, name, 0, chordY));
    const lyricWidth = (text: string) => textWidth(`lyric:${text}`, () => drawLyric(ctx, text, 0, chordY), "lyrics");
    const drawVerse = (line: ReturnType<typeof lyricXs>[number], y: number) => {
      const wide = line.map(({ text }) => lyricWidth(text));
      const room = (k: number) => (line[k].joined ? HYPHEN_ROOM : LYRIC_GAP);
      const lefts = line.map(({ x }, k) => x - wide[k] / 2);
      for (let k = 1; k < line.length; k++) lefts[k] = Math.max(lefts[k], lefts[k - 1] + wide[k - 1] + room(k - 1));
      for (let k = line.length - 1; k >= 0; k--) {
        const end = k + 1 < line.length ? lefts[k + 1] - room(k) : width - (line[k].joined ? 3 + HYPHEN : 0);
        lefts[k] = Math.min(lefts[k], end - wide[k]);
      }
      line.forEach(({ text, joined }, k) => {
        drawLyric(ctx, text, lefts[k], y);
        if (!joined) return;
        const right = lefts[k] + lyricWidth(text);
        const mid = k + 1 < line.length ? (right + lefts[k + 1]) / 2 : right + 3 + HYPHEN / 2;
        ctx.save().setLineWidth(1.2).beginPath();
        ctx.moveTo(mid - HYPHEN / 2, y - 4).lineTo(mid + HYPHEN / 2, y - 4);
        ctx.stroke();
        ctx.restore();
      });
    };
    anchors.forEach(({ names, xs, lyrics, startX, endX }, i) => {
      let grow = 0;
      xs.forEach((x, k) => {
        const next = xs[k + 1] ?? (i + 1 < count ? (anchors[i + 1].xs[0] ?? Infinity) : width + NAME_EDGE);
        const short = nameWidth(names[k]) + NAME_GAP - (next - x);
        if (short > 0) grow = Math.max(grow, (short * (endX - startX)) / Math.max(1, Math.min(next, endX) - x));
      });
      for (const line of lyrics)
        line.slice(1).forEach((next, k) => {
          const word = line[k];
          const room = word.joined ? HYPHEN_ROOM : LYRIC_GAP;
          const short = (lyricWidth(word.text) + lyricWidth(next.text)) / 2 + room - (next.x - word.x);
          if (short > 0) grow = Math.max(grow, (short * (endX - startX)) / Math.max(1, next.x - word.x));
        });
      if (grow > 0) need[i] = Math.max(need[i], widths[i] + Math.min(grow, widths[i] / 2));
    });
    need.forEach((n, i) => (need[i] = Math.max(n, kept[i] ?? 0)));
    kept = need;
    if (count > 1 && tries < WIDEN_TRIES && need.some((n, i) => n > widths[i] + 0.5)) {
      const total = need.reduce((a, b) => a + b, 0);
      if (total > rowW) {
        count--;
        shares = undefined;
        kept = [];
        tries = 0;
      } else {
        shares = fitWidths(need, Math.max(total, count * even));
        tries++;
      }
      carry = carried;
      continue;
    }

    const drafts = showTab ? tabs.map((t) => t.draw()) : [];
    overTab.end();
    const names = ctx.open("chord-names");
    const labelOverlays = labels.flatMap((draw) => draw());
    ctx.closeGroup();
    fitNames(ctx, names.all("text"), width + NAME_EDGE);
    const notationInk = notationParts.flatMap((part) => ctx.ink(part));
    for (const { x0, x1 } of notation ? overTab.vibrato.list : []) {
      const top = Math.min(...notationInk.filter((p) => p.x1 > x0 && p.x0 < x1).map((p) => p.top));
      wave(ctx, x0, x1, Math.max(chordY + 8, top - 6));
    }
    const overlays = [...(showTab ? overTab.overlays() : []), ...labelOverlays];
    const sky = drafts.flatMap(([, marks]) => ctx.ink(marks));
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
    const above = Math.max(clear, ...placed.map(({ o, y }) => y + shift + o.depth));
    let bottom = showTab ? height + shift : above + 10;
    const verses = Math.max(0, ...anchors.map((a) => a.lyrics.length));
    if (verses) {
      const tabBottom = Math.max(
        ...tabs.map(({ tab }) => tab.getYForLine(tab.getNumLines() - 1)),
        ...drafts
          .flat()
          .flatMap((part) => ctx.ink(part))
          .map((p) => p.bottom),
      );
      const top = showTab ? tabBottom + shift + 6 : above + 6;
      ctx.open("lyrics");
      for (let v = 0; v < verses; v++)
        drawVerse(
          anchors.flatMap((a) => a.lyrics[v] ?? []),
          top + LYRIC_ASCENT + v * LYRIC_LINE,
        );
      ctx.closeGroup();
      bottom = Math.max(bottom, top + verses * LYRIC_LINE + 8);
    }
    ctx.resize(width, bottom);
    first += anchors.length;
    count = 0;
    shares = undefined;
    tries = 0;
    kept = [];
    drawing.svg = ctx.markup();
    drawing.height = bottom;
    yield drawing;
    if (!todo) continue;
    todo[drawing.bar] = false;
    let next = todo.indexOf(true, view());
    if (next < 0) next = todo.indexOf(true);
    if (next < 0) return;
    if (next !== first) carry = carryInto(bars, notation, (first = next));
  }
}

export async function drawInSlices(
  rows: Generator<RowDrawing, void>,
  ms: number,
  pause: () => Promise<void>,
  post: (rows: RowDrawing[], done: boolean) => void,
  stopped: () => boolean,
) {
  for (let done = false; !done && !stopped(); ) {
    const batch: RowDrawing[] = [];
    const end = performance.now() + ms;
    do {
      const next = rows.next();
      if (next.done) done = true;
      else batch.push(next.value);
    } while (!done && performance.now() < end);
    post(batch, done);
    if (!done) await pause();
  }
}
