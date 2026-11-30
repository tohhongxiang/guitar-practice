"use client";

import { useEffect, useRef, useState } from "react";
import type * as VexFlow from "vexflow/bravura";
import { keyScale, pretty, TUNING, written } from "@/lib/music";
import { cn } from "@/lib/utils";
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

let pen: CanvasRenderingContext2D | null | undefined;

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
  barMin = BAR_MIN,
  tempo = true,
}: {
  song: Song;
  bars: Bar[];
  notation: boolean;
  active: number;
  follow: boolean;
  onSeek: (index: number) => void;
  /** The least width of a bar. A row holds as many bars as fit at this width. */
  barMin?: number;
  /** Shows the tempo and style above the first row. */
  tempo?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const drawn = useRef<Drawn[]>([]);
  const followed = useRef<HTMLElement>(null);
  const shown = useRef({ active: -1, follow: false });
  const [width, setWidth] = useState(0);
  const [version, setVersion] = useState(0);
  // Rows of the first drawing that are on the page already: the skeleton stands for the rest.
  const [rowsDrawn, setRowsDrawn] = useState(0);
  const drawnOnce = useRef(false);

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
      const rows = render(VF, target, song, bars, notation, width, barMin);
      // The first drawing goes a few rows a task, so the rows in view show at once and the page stays live. A redraw
      // (another part, the notation, a new width) goes in one task: the page never shows half a score in place of one.
      const progressive = !drawnOnce.current;
      const step = () => {
        if (cancelled) return;
        const end = performance.now() + 12;
        let next = rows.next();
        while (!next.done && (!progressive || performance.now() < end)) next = rows.next();
        if (!next.done) {
          setRowsDrawn(next.value);
          setTimeout(step);
          return;
        }
        drawn.current = next.value;
        drawnOnce.current = true;
        restoreTopRow(target, kept);
        setVersion((v) => v + 1);
      };
      step();
    });
    return () => {
      cancelled = true;
    };
  }, [song, bars, notation, width, barMin]);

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
      // Chrome ignores reduced motion for a smooth scroll: the jump is chosen here.
      d.row.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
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
    <div ref={wrap} data-slot="score" className="relative">
      {tempo && (
        <p data-slot="score-tempo" className="mb-1 ml-10 font-serif">
          {/* U+FE0E asks for the text glyph, not a colour emoji. */}
          ♩︎ = {song.bpm}
          {song.style && <i className="ml-2">{song.style}</i>}
        </p>
      )}
      <div
        ref={head}
        hidden
        data-slot="playhead"
        className="pointer-events-none absolute w-[22px] rounded-md bg-primary/15"
      />
      {/* VexFlow owns these children; it hard-codes black stems, so recolour them for dark mode. */}
      <div
        ref={host}
        onClick={seek}
        className="cursor-pointer [&_[data-row]+[data-row]]:mt-9 [&_svg]:overflow-visible [&_.vf-active_text]:fill-primary [&_.vf-stave]:opacity-50 [&_[fill=black]]:fill-current [&_[stroke=black]]:stroke-current"
      />
      {!version && width > 0 && (
        <ScoreSkeleton bars={bars} notation={notation} width={width} barMin={barMin} skip={rowsDrawn} />
      )}
    </div>
  );
}

// Where VexFlow puts the lines of a row (measured): the staff, the tab, and the height of the row.
const SKELETON = {
  notation: { staff: 71, tab: 178, height: 290 },
  tab: { staff: 0, tab: 67, height: 165 },
};

/** Grey staves with a mark for each note, where the score will put them, until VexFlow has drawn it. */
function ScoreSkeleton({
  bars,
  notation,
  width,
  barMin,
  skip,
}: {
  bars: Bar[];
  notation: boolean;
  width: number;
  barMin: number;
  /** Rows drawn already, above the skeleton. */
  skip: number;
}) {
  const lead = notation ? LEAD.notation : LEAD.tab;
  const at = notation ? SKELETON.notation : SKELETON.tab;
  // The same row layout as render(): as many even bars as fit.
  const perRow = Math.max(1, Math.min(bars.length, Math.floor((width - lead) / barMin)));
  const barW = (width - BAR_NUMBER_ROOM - lead - 1) / perRow;
  const rows = Array.from({ length: Math.ceil(bars.length / perRow) }, (_, r) =>
    bars.slice(r * perRow, (r + 1) * perRow),
  ).slice(skip);
  const lines = (top: number, count: number, gap: number) =>
    Array.from({ length: count }, (_, i) => (
      <line key={`${top}-${i}`} x1={BAR_NUMBER_ROOM} x2={width - 1} y1={top + i * gap} y2={top + i * gap} />
    ));
  return (
    <div
      data-slot="score-skeleton"
      aria-hidden
      className={cn(
        "animate-pulse text-muted-foreground/50 motion-reduce:animate-none [&>svg+svg]:mt-9",
        skip > 0 && "mt-9",
      )}
    >
      {rows.map((row, r) => (
        <svg key={r} width={width} height={at.height} className="block" stroke="currentColor" fill="currentColor">
          <g strokeWidth={1} opacity={0.5}>
            {notation && lines(at.staff, 5, 10)}
            {lines(at.tab, 6, 13)}
          </g>
          {row.map((bar, i) => {
            const x0 = BAR_NUMBER_ROOM + lead + i * barW;
            const end = bar.events.at(-1);
            const length = end ? end.at + end.length : 16;
            return (
              <g key={i}>
                <line
                  x1={x0 + barW}
                  x2={x0 + barW}
                  y1={notation ? at.staff : at.tab}
                  y2={at.tab + 65}
                  strokeWidth={1}
                  opacity={0.5}
                />
                {bar.events.flatMap((e, j) => {
                  const x = x0 + 20 + (e.at / length) * (barW - 40);
                  return e.notes
                    .filter((n) => n.fret !== null)
                    .map((n, k) => {
                      // Notation is written an octave over the sound; about 2.9px a semitone, the middle line is B4.
                      const pitch = noteMidi(n, e.notes, bar.capo) + 12;
                      const y = Math.min(at.staff + 70, Math.max(at.staff - 30, at.staff + 20 - (pitch - 71) * 2.9));
                      return (
                        <g key={`${j}-${k}`} stroke="none">
                          {notation && <ellipse cx={x} cy={y} rx={5} ry={4} />}
                          {/* String 0 is the low E: the bottom line of the tab. */}
                          <rect x={x - 4} y={at.tab + (5 - n.string) * 13 - 4} width={8} height={8} rx={2} />
                        </g>
                      );
                    });
                })}
              </g>
            );
          })}
        </svg>
      ))}
    </div>
  );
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

/** Draws the bar's chord names; returns its dynamics and capo or tempo changes, to lay over the tab. */
function drawLabels(
  { ctx, bar, tab, tabNotes }: BarDrawing,
  startX: number,
  chordY: number,
  changes: string[],
  right: number,
) {
  const xAt = (t: number) => {
    const k = bar.events.findLastIndex((e) => e.at <= t + 1e-6);
    const x0 = tabNotes[k].getAbsoluteX();
    const x1 = k + 1 < tabNotes.length ? tabNotes[k + 1].getAbsoluteX() : tab.getNoteEndX();
    return x0 + ((t - bar.events[k].at) / bar.events[k].length) * (x1 - x0);
  };
  ctx.save();
  ctx.setFont("sans-serif", 12, "bold");
  // The layout leaves room after the last bar for its names. Should a name still run past the edge, it and the
  // names before it move left until each fits before the edge or the name after it.
  const names = bar.chords.map((c) => pretty(c.name));
  const widths = names.map((n) => ctx.measureText(n).width * 1.3);
  const xs = bar.chords.map((c) => xAt(c.at) - 2);
  for (let i = xs.length - 1, limit = right; i >= 0; limit = xs[i] - 6, i--) xs[i] = Math.min(xs[i], limit - widths[i]);
  names.forEach((n, i) => ctx.fillText(n, xs[i], chordY));
  ctx.restore();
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

function* render(
  VF: VF,
  host: HTMLElement,
  song: Song,
  bars: Bar[],
  notation: boolean,
  width: number,
  barMin: number,
): Generator<number, Drawn[]> {
  host.replaceChildren();
  const lead = notation ? LEAD.notation : LEAD.tab;
  let currentKey = song.key;
  const tempos = new Map(song.tempos?.map((t) => [t.bar - 1, t.bpm]));
  const keys = bars.map((bar) => (currentKey = bar.key ?? currentKey));
  // Never more bars in a row than the piece has, so a short piece fills the width.
  const perRow = Math.max(1, Math.min(bars.length, Math.floor((width - lead) / barMin)));
  // A chord name starts at its note, so one late in a row's last bar runs past the staves. Leave room for the
  // longest such tail on every row, so the names stay over their notes and all the systems end together.
  const measure = new VF.Renderer(document.createElement("div"), VF.Renderer.Backends.SVG).getContext();
  measure.setFont("sans-serif", 12, "bold");
  const evenW = (width - BAR_NUMBER_ROOM - lead - 1) / perRow;
  const tail = (bar: Bar) => {
    const end = bar.events.at(-1);
    const length = end ? end.at + end.length : 1;
    // The slack covers theme fonts wider than this one; the 20px is the space a bar keeps before its first note and after its last.
    return Math.max(
      0,
      ...bar.chords.map((c) => measure.measureText(pretty(c.name)).width * 1.3 - (1 - c.at / length) * (evenW - 20)),
    );
  };
  const room = Math.max(0, ...bars.filter((_, b) => b % perRow === perRow - 1 || b === bars.length - 1).map(tail));
  // A row of one bar (a phone) has no width to spare: its notes would spill past the stave. There the names shift left instead.
  const barW = evenW - (perRow > 1 ? Math.min(room, width * 0.06) : 0) / perRow;
  const navigation = bars.some((b) => b.ending || b.segno || b.coda || b.toCoda || b.fine || b.jump);
  const chordY = navigation ? 32 : 14;
  const staveY = chordY + 16;
  const tabY = notation ? staveY + 95 : chordY;
  const height = new VF.TabStave(0, tabY, 100).getYForLine(5) + 34;
  const drawn: Drawn[] = [];
  const held: Held[] = [];
  // Tab numbers are centred on a note's x, noteheads start there: move the tab half a head right to line them up.
  const halfHead = notation ? new VF.StaveNote({ keys: ["b/4"], duration: "q" }).getGlyphWidth() / 2 : 0;

  // Rows drawn again with uneven bars, because an even share was too narrow for some bar's notes.
  const fitted = new Map<number, number[]>();
  for (let r = 0; r * perRow < bars.length; r++) {
    const heldBefore = [...held];
    const count = Math.min(perRow, bars.length - r * perRow);
    const shares = fitted.get(r) ?? Array<number>(count).fill(barW);
    const need: number[] = [];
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
    const palmMute = markLine(ctx, "P.M.");
    const tieLetters: Overlay[] = [];
    const letRing = markLine(ctx, "let ring", "italic");
    // The gap between the staves is laid out once the row is drawn: these record what went into it.
    const notationParts: SVGGElement[] = [];
    const labels: (() => Overlay[])[] = [];
    // Each bar's tab: drawn at the row's end, once the chord names are placed, then moved under what stacks over it.
    const tabs: { tab: VexFlow.TabStave; draw: () => SVGGElement[]; after: () => void }[] = [];

    bars.slice(r * perRow, (r + 1) * perRow).forEach((bar, i) => {
      const b = r * perRow + i;
      const barKey = keys[b];
      const scale = keyScale(barKey);
      const x = BAR_NUMBER_ROOM + (i === 0 ? 0 : lead + shares.slice(0, i).reduce((a, b) => a + b, 0));
      const w = (i === 0 ? lead : 0) + shares[i];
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
                tie?.setContext(ctx).draw();
                // The H or P goes over the tab with the other labels, so it stacks above a bend's "full" and never on it.
                if (n.hammer) {
                  const x1 = tn.getTieLeftX();
                  const x0 = t.firstNote ? t.firstNote.getTieRightX() : x1 - 20;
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
      // The share this bar needs: its notes at their narrowest, the space before them, and 8px to the barline.
      need.push(startX - x + formatter.getMinTotalWidth() + 14 + 8 - (i === 0 ? lead : 0));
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
        after: () =>
          bar.events.forEach((_, k) => {
            const tn = tabNotes[k];
            drawn.push({
              els: [notation && staveNotes[k].getSVGElement(), tn instanceof VF.TabNote && tn.getSVGElement()].filter(
                (el) => el instanceof SVGElement,
              ),
              x: tn.getAbsoluteX(),
              row,
            });
          }),
      });
      // A name may reach 12px into the page's side padding (16px or more in every design) before it shifts left.
      labels.push(() => drawLabels(drawing, startX, chordY, changes, width + 12));
    });
    palmMute.end();
    letRing.end();
    // A bar too narrow for its notes would push them onto the barline: draw the row again, with that bar wider.
    if (count > 1 && !fitted.has(r) && need.some((n, i) => n > shares[i])) {
      fitted.set(
        r,
        fitWidths(
          need,
          shares.reduce((a, b) => a + b, 0),
        ),
      );
      held.splice(0, held.length, ...heldBefore);
      row.remove();
      r--;
      continue;
    }

    // Over the tab, each line and label lands on whatever is already under it, from the first mark's height up.
    // Then the tab moves down until the stack clears the notation.
    const drafts = tabs.map((t) => t.draw());
    palmMute.end();
    letRing.end();
    const overlays = [
      ...tieLetters,
      ...palmMute.overlays(),
      ...letRing.overlays(),
      ...labels.flatMap((draw) => draw()),
    ];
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
    yield r + 1;
  }
  return drawn;
}
