"use client";

import { useEffect, useRef, useState } from "react";
import type * as VexFlow from "vexflow/bravura";
import { keyScale, pretty, TUNING, written } from "@/lib/music";
import { type Bar, bendAmount, NOTE_VALUES, noteMidi, type Song, type SongNote, TRIPLET } from "@/lib/songs";

type VF = typeof VexFlow;
type Context = VexFlow.RenderContext;
type Drawn = { els: SVGElement[]; x: number; row: HTMLElement };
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
const BAR_MIN = 240;
const BAR_NUMBER_ROOM = 8;
// How much further left a roll line sits than VexFlow puts it, to clear the tab numbers.
const ROLL_ROOM = 6;

let vexflow: Promise<VF> | undefined;
const loadVexFlow = () =>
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
    await document.fonts.load("30px Bravura");
    return VF;
  })());

function scroller(el: HTMLElement) {
  let p = el.parentElement;
  while (p && !/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
  return p ?? document.documentElement;
}

function inView(el: HTMLElement) {
  const view = scroller(el).getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return r.top >= view.top && r.bottom <= view.bottom;
}

const rows = (host: HTMLElement) => [...host.querySelectorAll<HTMLElement>("[data-row]")];

/** The first bar of the topmost row in view, and how far that row sits from the view's top. */
function topRow(host: HTMLElement) {
  const top = scroller(host).getBoundingClientRect().top;
  const row = rows(host).find((r) => r.getBoundingClientRect().bottom > top);
  return row && { bar: Number(row.dataset.bar), offset: row.getBoundingClientRect().top - top };
}

/** Scrolls the row holding `bar` back to where it was, after a redraw (another part, notation, width). */
function restoreTopRow(host: HTMLElement, kept: ReturnType<typeof topRow>) {
  const row = kept && rows(host).findLast((r) => Number(r.dataset.bar) <= kept.bar);
  if (!kept || !row) return;
  const view = scroller(host);
  view.scrollTop += row.getBoundingClientRect().top - view.getBoundingClientRect().top - kept.offset;
}

export function Score({
  song,
  bars,
  notation,
  active,
  follow,
  onSeek,
}: {
  song: Song;
  bars: Bar[];
  notation: boolean;
  active: number;
  follow: boolean;
  onSeek: (index: number) => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const drawn = useRef<Drawn[]>([]);
  const followed = useRef<HTMLElement>(null);
  const shown = useRef({ active: -1, follow: false });
  const [width, setWidth] = useState(0);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!wrap.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const target = host.current;
    if (!width || !target) return;
    let cancelled = false;
    loadVexFlow().then((VF) => {
      if (cancelled) return;
      const kept = topRow(target);
      drawn.current = render(VF, target, song, bars, notation, width);
      restoreTopRow(target, kept);
      setVersion((v) => v + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [song, bars, notation, width]);

  useEffect(() => {
    const playhead = head.current;
    if (!host.current || !playhead) return;
    // A redraw alone (another part) keeps the page where it is; only a moving playhead scrolls it.
    const moved = shown.current.active !== active || shown.current.follow !== follow;
    shown.current = { active, follow };
    for (const el of host.current.querySelectorAll(".vf-active")) el.classList.remove("vf-active");
    const d = drawn.current[active];
    if (!d) {
      playhead.hidden = true;
      return;
    }
    for (const el of d.els) el.classList.add("vf-active");
    Object.assign(playhead.style, {
      left: `${d.x - 11}px`,
      top: `${d.row.offsetTop}px`,
      height: `${d.row.offsetHeight}px`,
    });
    playhead.hidden = false;
    if (moved && (follow ? d.row !== followed.current : !inView(d.row)))
      d.row.scrollIntoView({ block: "start", behavior: "smooth" });
    followed.current = follow ? d.row : null;
  }, [active, version, follow]);

  const seek = (e: React.MouseEvent) => {
    if (!(e.target instanceof Element)) return;
    const row = e.target.closest<HTMLElement>("[data-row]");
    if (!row) return;
    const x = e.clientX - row.getBoundingClientRect().left;
    let best = -1;
    drawn.current.forEach((d, i) => {
      if (d.row === row && (best < 0 || Math.abs(d.x - x) < Math.abs(drawn.current[best].x - x))) best = i;
    });
    if (best >= 0) onSeek(best);
  };

  return (
    <div ref={wrap} className="relative">
      <p className="mb-1 ml-10 font-serif">
        ♩ = {song.bpm}
        {song.style && <i className="ml-2">{song.style}</i>}
      </p>
      <div ref={head} hidden className="pointer-events-none absolute w-[22px] rounded-md bg-primary/15" />
      {/* VexFlow owns these children; it hard-codes black stems, so recolour them for dark mode. */}
      <div
        ref={host}
        onClick={seek}
        className="cursor-pointer [&_.vf-active_text]:fill-primary [&_.vf-stave]:opacity-50 [&_[fill=black]]:fill-current [&_[stroke=black]]:stroke-current"
      />
    </div>
  );
}

function markLine(ctx: Context, y: number, label: string, style = "") {
  let run: { x0: number; x1: number } | null = null;
  return {
    extend(x0: number, x1: number) {
      run ??= { x0, x1 };
      run.x1 = x1;
    },
    end() {
      if (!run) return;
      ctx.save();
      ctx.setFont("sans-serif", 10, "bold", style);
      ctx.fillText(label, run.x0, y);
      for (let x = run.x0 + ctx.measureText(label).width + 4; x < run.x1 - 2; x += 6) ctx.fillRect(x, y - 3, 3, 1);
      ctx.fillRect(run.x1, y - 3, 1, 5);
      ctx.restore();
      run = null;
    },
  };
}

function drawLabels(
  { ctx, bar, stave, tab, tabNotes }: BarDrawing,
  startX: number,
  chordY: number,
  capoY: number,
  previousCapo: number,
  tempo: number | undefined,
) {
  const xAt = (t: number) => {
    const k = bar.events.findLastIndex((e) => e.at <= t + 1e-6);
    const x0 = tabNotes[k].getAbsoluteX();
    const x1 = k + 1 < tabNotes.length ? tabNotes[k + 1].getAbsoluteX() : tab.getNoteEndX();
    return x0 + ((t - bar.events[k].at) / bar.events[k].length) * (x1 - x0);
  };
  ctx.save();
  ctx.setFont("sans-serif", 12, "bold");
  for (const c of bar.chords) ctx.fillText(pretty(c.name), xAt(c.at) - 2, chordY);
  ctx.setFont("serif", 15, "bold", "italic");
  const dynamicsY = stave ? (stave.getYForLine(4) + tab.getYForLine(0)) / 2 + 8 : tab.getYForLine(5) + 24;
  for (const d of bar.dynamics ?? []) ctx.fillText(d.name, xAt(d.at) - 4, dynamicsY);
  const capo = bar.capo ?? 0;
  const changes = [tempo && `♩ = ${tempo}`, capo !== previousCapo && (capo ? `Capo ${capo}` : "No capo")].filter(
    Boolean,
  );
  if (changes.length) {
    ctx.setFont("sans-serif", 11, "normal", "italic");
    ctx.fillText(changes.join("  "), startX, capoY);
  }
  ctx.restore();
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
    if (e.notes.some((n) => n.staccato)) {
      ctx.beginPath();
      ctx.arc(x, tab.getYForLine(0) - 6, 1.8, 0, 2 * Math.PI, false);
      ctx.fill();
    }
    if (e.notes.some((n) => n.accent)) {
      // The notation's own accent glyph, at the notation's size, so both staves show the same mark.
      ctx.save().setFont("Bravura", 30);
      ctx.fillText("\uE4A0", x - ctx.measureText("\uE4A0").width / 2, tab.getYForLine(0) - 14);
      ctx.restore();
    }
    // The tab has no stems, so its three tremolo slashes go above it (the only sign with notation off).
    if (e.notes.some((n) => n.tremolo)) {
      const y = tab.getYForLine(0) - 14;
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

function render(VF: VF, host: HTMLElement, song: Song, bars: Bar[], notation: boolean, width: number): Drawn[] {
  host.replaceChildren();
  const lead = notation ? LEAD.notation : LEAD.tab;
  let currentKey = song.key;
  const tempos = new Map(song.tempos?.map((t) => [t.bar - 1, t.bpm]));
  const keys = bars.map((bar) => (currentKey = bar.key ?? currentKey));
  const perRow = Math.max(1, Math.floor((width - lead) / BAR_MIN));
  const barW = (width - BAR_NUMBER_ROOM - lead - 1) / perRow;
  const navigation = bars.some((b) => b.ending || b.segno || b.coda || b.toCoda || b.fine || b.jump);
  const chordY = navigation ? 32 : 14;
  const staveY = chordY + 16;
  const tabY = notation ? staveY + 95 : chordY;
  const height = new VF.TabStave(0, tabY, 100).getYForLine(5) + 34;
  const drawn: Drawn[] = [];
  const held: Held[] = [];
  const palmMuteY = new VF.TabStave(0, tabY, 100).getYForLine(0) - 7;
  // Tab numbers are centred on a note's x, noteheads start there: move the tab half a head right to line them up.
  const halfHead = notation ? new VF.StaveNote({ keys: ["b/4"], duration: "q" }).getGlyphWidth() / 2 : 0;

  for (let r = 0; r * perRow < bars.length; r++) {
    const row = document.createElement("div");
    row.dataset.row = "";
    row.dataset.bar = String(r * perRow);
    row.style.scrollMarginTop = "12px";
    host.append(row);
    const renderer = new VF.Renderer(row, VF.Renderer.Backends.SVG);
    renderer.resize(width, height);
    const ctx = renderer.getContext();
    ctx.setFillStyle("currentColor");
    ctx.setStrokeStyle("currentColor");
    ctx.setBackgroundFillStyle("var(--background)");
    // shortcut: both lines share one height, offset them if a song ever has both on the same notes
    const palmMute = markLine(ctx, palmMuteY, "P.M.");
    const letRing = markLine(ctx, palmMuteY, "let ring", "italic");

    bars.slice(r * perRow, (r + 1) * perRow).forEach((bar, i) => {
      const b = r * perRow + i;
      const barKey = keys[b];
      const scale = keyScale(barKey);
      const x = BAR_NUMBER_ROOM + (i === 0 ? 0 : lead + i * barW);
      const w = i === 0 ? lead + barW : barW;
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
      const links: (() => void)[] = [];
      const rolls: [VexFlow.Stroke, number][] = [];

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
              links.push(() => {
                if (Tie === VF.StaveTie && !stave) return;
                const tie = new Tie({ firstNote: parent, lastNote: note, firstIndexes: [index], lastIndexes: [0] });
                Object.assign(tie.renderOptions, { cp2: 12, yShift: Tie === VF.StaveTie ? 7 : 5 });
                tie.setContext(ctx).draw();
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
            links.push(() => {
              const span = <N extends VexFlow.Note>(from: Anchor<N>, lastNote: VexFlow.Note, lastIndex: number) => ({
                firstNote: from.row === row ? from.note : null,
                lastNote,
                firstIndexes: [from.index],
                lastIndexes: [lastIndex],
              });
              if (prev.stave) new VF.StaveTie(span(prev.stave, sn, si)).setContext(ctx).draw();
              if (prev.tab && ti >= 0 && tn instanceof VF.TabNote) {
                const t = span(prev.tab, tn, ti);
                const up = (n.fret ?? 0) > (prev.fret ?? 0);
                // Printed tabs show only the line on a slide, so drop the "sl." VexFlow hard-codes on it.
                const tie = n.slide
                  ? Object.assign(new VF.TabSlide(t, up ? VF.TabSlide.SLIDE_UP : VF.TabSlide.SLIDE_DOWN), { text: "" })
                  : n.hammer
                    ? new VF.TabTie(t, up ? "H" : "P")
                    : undefined;
                tie?.setContext(ctx).draw();
              }
            });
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
      // Formatting sets each roll line's offset, so move them left only after it.
      for (const [stroke, room] of rolls) stroke.setXShift(room - stroke.getXShift());

      stave?.setContext(ctx).draw();
      tab.setContext(ctx).draw();
      if (stave) {
        sv.draw(ctx, stave);
        for (const beam of beams) beam.setContext(ctx).draw();
        for (const t of triplets) t.setContext(ctx).draw();
      }
      tv.draw(ctx, tab);
      const drawing: BarDrawing = { ctx, bar, stave, tab, tabNotes };
      drawLabels(drawing, startX, chordY, palmMuteY - 6, bars[b - 1]?.capo ?? 0, tempos.get(b));
      for (const draw of links) draw();
      drawTabMarks(drawing, palmMute, letRing);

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
    });
    palmMute.end();
    letRing.end();
  }
  return drawn;
}
