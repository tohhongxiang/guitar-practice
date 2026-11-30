"use client";

import { useEffect, useRef, useState } from "react";
import { type Bar, noteMidi, type Song } from "@/lib/songs";
import { cn } from "@/lib/utils";
import { BAR_NUMBER_ROOM, type Drawn, loadVexFlow, render, rowLayout } from "./score-render";

const BAR_MIN = 240;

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

/** The first bar of the topmost row in view, and how far that row sits from the view's top. Nothing for a page at its
 * top: it stays there, with what is over the score in view. */
function topRow(host: HTMLElement) {
  const view = scroller(host);
  if (view.scrollTop === 0) return undefined;
  const top = view.getBoundingClientRect().top;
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
  // Bars of the first drawing that are on the page already: the skeleton stands for the rest.
  const [barsDrawn, setBarsDrawn] = useState(0);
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
          setBarsDrawn(next.value);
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
        <p data-slot="score-tempo" className="ml-10">
          {/* U+FE0E asks for the text glyph, not a colour emoji. */}
          ♩︎ = {song.bpm}
          {song.style && <i className="ml-2">{song.style}</i>}
        </p>
      )}
      <div ref={head} hidden data-slot="playhead" className="pointer-events-none absolute w-[22px]" />
      {/* VexFlow owns these children; it hard-codes black stems, so recolour them for dark mode. */}
      <div
        ref={host}
        onClick={seek}
        className="cursor-pointer [&_[data-row]+[data-row]]:mt-9 [&_svg]:overflow-visible [&_.vf-active_text]:fill-spot [&_[fill=black]]:fill-current [&_[stroke=black]]:stroke-current"
      />
      {!version && width > 0 && (
        <ScoreSkeleton bars={bars} notation={notation} width={width} barMin={barMin} skip={barsDrawn} />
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
  /** Bars drawn already, above the skeleton. */
  skip: number;
}) {
  const at = notation ? SKELETON.notation : SKELETON.tab;
  const { lead, perRow, evenW: barW } = rowLayout(width, notation, barMin, bars.length);
  const rest = bars.slice(skip);
  const rows = Array.from({ length: Math.ceil(rest.length / perRow) }, (_, r) =>
    rest.slice(r * perRow, (r + 1) * perRow),
  );
  const lines = (top: number, count: number, gap: number) =>
    Array.from({ length: count }, (_, i) => (
      <line key={`${top}-${i}`} x1={BAR_NUMBER_ROOM} x2={width - 1} y1={top + i * gap} y2={top + i * gap} />
    ));
  return (
    <div
      data-slot="score-skeleton"
      aria-hidden
      className={cn("animate-pulse text-ink-soft/50 motion-reduce:animate-none [&>svg+svg]:mt-9", skip > 0 && "mt-9")}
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
