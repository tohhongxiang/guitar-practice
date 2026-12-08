"use client";

import { CloudOffIcon, XIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { EmptyState } from "@/components/empty-state";
import { Button, IconButton } from "@/components/ui/button";
import { WRITTEN_OCTAVE_UP } from "@/lib/music";
import { type Bar, headed, noteMidi, type Section, type Song } from "@/lib/songs";
import { cn, scroller } from "@/lib/utils";
import { drawScore, scoreFonts } from "./score-engine";
import { BAR_NUMBER_ROOM, rowLayout, TEXT_PRESENTATION } from "./score-layout";
import type { RowDrawing } from "./score-render";
import { type BarBox, type Drawn, useBarPress } from "./use-bar-press";
import { type Playhead, usePosition } from "./use-transport";

const BAR_MIN = 240;

function inView(el: HTMLElement) {
  const view = scroller(el).getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return r.top >= view.top && r.bottom <= view.bottom;
}

const ROW_MARGIN = 12;
const GLIDE_MIN_STEP_PX = 24;

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const rowsAboveMayGrow = (row: HTMLElement) => row.closest("[data-estimated]") !== null;

const reveal = (row: HTMLElement) =>
  row.scrollIntoView({ block: "start", behavior: reduced() || rowsAboveMayGrow(row) ? "auto" : "smooth" });

const before = (row: HTMLElement) => (row.previousElementSibling as HTMLElement | null) ?? row;

function glides(row: HTMLElement) {
  const height = row.getBoundingClientRect().bottom - before(row).getBoundingClientRect().top;
  return !reduced() && height + ROW_MARGIN <= scroller(row).clientHeight;
}

function topIn(box: HTMLElement, el: HTMLElement) {
  const view = box === document.documentElement ? 0 : box.getBoundingClientRect().top;
  return el.getBoundingClientRect().top - view + box.scrollTop;
}

const PASS_SEARCH_SIXTEENTHS = 256;

function fitsAbove(row: HTMLElement, other: HTMLElement) {
  const [a, b] = [row.getBoundingClientRect(), other.getBoundingClientRect()];
  return a.top <= b.top && b.bottom - a.top <= scroller(other).clientHeight;
}

function holdTopRow(box: HTMLElement, rested: number, top: HTMLElement | undefined, grow: () => void) {
  const still = box.scrollTop === rested;
  const was = top?.getBoundingClientRect().top ?? 0;
  grow();
  const moved = top ? top.getBoundingClientRect().top - was : 0;
  if (moved && still) box.scrollBy({ top: moved, behavior: "instant" });
}

const rows = (host: HTMLElement) => [...host.querySelectorAll<HTMLElement>("[data-row]")];

function topRow(host: HTMLElement) {
  const view = scroller(host);
  if (view.scrollTop === 0) return undefined;
  const top = view.getBoundingClientRect().top;
  const row = rows(host).find((r) => r.getBoundingClientRect().bottom > top);
  return row && { bar: Number(row.dataset.bar), offset: row.getBoundingClientRect().top - top };
}

function restoreTopRow(host: HTMLElement, kept: ReturnType<typeof topRow>) {
  const row = kept && rows(host).findLast((r) => Number(r.dataset.bar) <= kept.bar);
  if (!kept || !row) return;
  const view = scroller(host);
  view.scrollTop += row.getBoundingClientRect().top - view.getBoundingClientRect().top - kept.offset;
}

type Row = { el: HTMLElement; svg: string; shown: boolean };
const NO_ROWS = { from: 0, to: 0, more: false, view: 0 };

const wanted = (view: number) => Math.max(0, view - 1);

const DRAWN_REACH_VIEW_HEIGHTS = 1.5;
const OFF_VIEW_FRAME_BUDGET_MS = 5;

function showRows(rows: Row[], shown: { from: number; to: number }, host: HTMLElement) {
  const box = scroller(host);
  const view = box === document.documentElement ? { top: 0, bottom: innerHeight } : box.getBoundingClientRect();
  const reach = (view.bottom - view.top) * DRAWN_REACH_VIEW_HEIGHTS;
  let [low, high] = [0, rows.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (rows[middle].el.getBoundingClientRect().bottom < view.top - reach) low = middle + 1;
    else high = middle;
  }
  const waiting: { row: Row; far: number }[] = [];
  let to = low;
  let seen = -1;
  for (; to < rows.length; to++) {
    const { top, bottom } = rows[to].el.getBoundingClientRect();
    if (top > view.bottom + reach) break;
    if (seen < 0 && bottom > view.top) seen = to;
    if (!rows[to].shown && rows[to].svg)
      waiting.push({ row: rows[to], far: Math.max(view.top - bottom, top - view.bottom, 0) });
  }
  for (let i = shown.from; i < Math.min(shown.to, rows.length); i++)
    if ((i < low || i >= to) && rows[i].shown) {
      rows[i].el.replaceChildren();
      rows[i].shown = false;
    }
  const end = performance.now() + OFF_VIEW_FRAME_BUDGET_MS;
  let left = waiting.length;
  for (const { row, far } of waiting.sort((a, b) => a.far - b.far)) {
    if (far > 0 && left < waiting.length && performance.now() > end) break;
    row.el.innerHTML = row.svg;
    row.shown = true;
    left--;
    row.el.getBoundingClientRect();
  }
  return { from: low, to, more: left > 0, view: seen < 0 ? low : seen };
}

const segments = (boxes: BarBox[], { from, to }: Section) =>
  [...Map.groupBy(boxes.slice(from, to + 1), (box) => box.row).values()].map((bars) => {
    const [first, last] = [bars[0], bars[bars.length - 1]];
    const { offsetTop: top, offsetHeight: height } = first.row;
    return { top, height, left: first.x, width: last.x + last.width - first.x };
  });

const placed = new WeakMap<
  HTMLElement,
  { over?: Drawn; to?: Drawn; boxes: BarBox[]; section: Section | null; reach: number }
>();

function place(
  stroke: HTMLElement | null,
  notes: Drawn[],
  boxes: BarBox[],
  section: Section | null,
  i: number,
  next: number,
  along: number,
) {
  if (!stroke) return;
  const [over, to] = [notes[i], notes[next]];
  let at = placed.get(stroke);
  if (!at || at.over !== over || at.to !== to || at.boxes !== boxes || at.section !== section) {
    const on = over && to && to.row === over.row && to.x > over.x && to.bar - over.bar <= 1;
    const box = over && boxes[over.bar];
    const end = over && (on && to.bar <= (section?.to ?? Infinity) ? to.x : box ? box.x + box.width : over.x);
    at = { over, to, boxes, section, reach: over && end !== undefined ? end - over.x : 0 };
    placed.set(stroke, at);
    if (over)
      Object.assign(stroke.style, {
        left: `${over.x - 11}px`,
        top: `${over.row.offsetTop}px`,
        height: `${over.row.offsetHeight}px`,
      });
    stroke.hidden = !over || over.row.hasAttribute("data-blank");
  }
  if (over) stroke.style.translate = `${along * at.reach}px`;
}

function SwingMark() {
  return (
    <svg
      role="img"
      aria-label="Swing: two eighths play as a triplet quarter and eighth"
      viewBox="0 0 62 26"
      className="ml-3 inline-block h-6.5 w-15.5 align-text-bottom"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.2}
    >
      <g fill="currentColor" stroke="none">
        {[4, 15, 37, 50].map((x) => (
          <ellipse key={x} cx={x} cy={22} rx={3.4} ry={2.5} transform={`rotate(-20 ${x} 22)`} />
        ))}
        <path d="M6.4 9h11.6v2.8H6.4z" />
        <text x={46} y={7.5} fontSize={9} fontWeight={700} textAnchor="middle">
          3
        </text>
      </g>
      <path d="M7 21.5V9M18 21.5V9M40 21.5V11M53 21.5V11c0 4 5 4 3.5 8M23 15h7M23 19h7M34 7V4h8M50 4h8v3" />
    </svg>
  );
}

export function Score({
  song,
  bars,
  notation,
  playhead,
  noteAt,
  passed = () => 0,
  nextAt = (pos) => noteAt(pos) + 1,
  follow,
  onSeek,
  section,
  onSection,
  onClear,
  barMin = BAR_MIN,
  tempo = true,
  tab = true,
  lyrics = true,
}: {
  song: Song;
  bars: Bar[];
  notation: boolean;
  tab?: boolean;
  lyrics?: boolean;
  playhead: Playhead;
  noteAt: (pos: number) => number;
  passed?: (pos: number) => number;
  nextAt?: (pos: number) => number;
  follow: boolean;
  onSeek: (index: number) => void;
  section: Section | null;
  onSection: (section: Section) => void;
  onClear: () => void;
  barMin?: number;
  tempo?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const leadHead = useRef<HTMLDivElement>(null);
  const active = usePosition(playhead, noteAt);
  const lead = usePosition(playhead, (_, at) => (at === null ? -1 : noteAt(at)));
  const rows = useRef<Row[]>([]);
  const shown = useRef(NO_ROWS);
  const showing = useRef(0);
  const look = useRef<(bar: number) => void>(undefined);
  const lit = useRef<{ note?: Drawn; els: Element[] }>({ els: [] });
  const drawn = useRef<Drawn[]>([]);
  const drawnBars = useRef<Bar[]>(undefined);
  const followed = useRef<string>(undefined);
  const glided = useRef<{
    top?: number;
    held?: HTMLElement;
    pass?: { row: HTMLElement; section: Section | null; from: number; end: number; next: boolean };
  }>({});
  const [width, setWidth] = useState(0);
  const [boxes, setBoxes] = useState<BarBox[]>([]);
  const seekDrawn = (index: number) => {
    if (drawnBars.current === bars) onSeek(index);
  };
  const { draft, handlers } = useBarPress(boxes, drawn, seekDrawn, onSection);
  const dragging = draft !== null;
  const [barsDrawn, setBarsDrawn] = useState<number | null>(0);
  const [failed, setFailed] = useState<number | null>(null);
  const [tries, setTries] = useState(0);
  const drawnWidth = useRef(0);

  const light = (note: Drawn | undefined) => {
    for (const el of lit.current.els) el.classList.remove("vf-active");
    const els = note ? note.ids.flatMap((id) => note.row.querySelector(`#${id}`) ?? []) : [];
    for (const el of els) el.classList.add("vf-active");
    lit.current = { note, els };
  };
  const show = () => {
    cancelAnimationFrame(showing.current);
    if (!host.current) return;
    shown.current = showRows(rows.current, shown.current, host.current);
    look.current?.(wanted(shown.current.view));
    if (shown.current.more) showing.current = requestAnimationFrame(show);
    const { note, els } = lit.current;
    if (note && !els[0]?.isConnected) light(note);
  };

  useEffect(() => {
    const score = wrap.current;
    if (!score) return;
    const ro = new ResizeObserver(([e]) => {
      scoreFonts(score);
      setWidth(Math.floor(e.contentRect.width));
    });
    ro.observe(score);
    return () => ro.disconnect();
  }, []);

  const near = useEffectEvent(show);
  useEffect(() => {
    const onScroll = () => near();
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(showing.current);
    };
  }, []);

  useEffect(() => {
    const target = host.current;
    const score = wrap.current;
    if (!width || !target || !score) return;
    score.setAttribute("aria-busy", "true");
    const first = !drawnWidth.current;
    const showsNotation = () => score.toggleAttribute("data-notation", notation);
    const fresh: Row[] = [];
    const notes: Drawn[] = [];
    const drawnBoxes: BarBox[] = [];
    const add = (bar: number) => {
      const el = document.createElement("div");
      el.dataset.row = "";
      el.dataset.bar = String(bar);
      el.style.scrollMarginTop = `${ROW_MARGIN}px`;
      const row = { el, svg: "", shown: false };
      fresh.push(row);
      return row;
    };
    const { lead, perRow, evenW } = rowLayout(width, notation, barMin, bars.length);
    const alone = first && perRow === 1;
    score.toggleAttribute("data-estimated", alone);
    const starts: number[] = [];
    let count = 0;
    bars.forEach((bar, b) => {
      starts.push(count);
      count += bar.events.length;
      if (!alone) return;
      const row = add(b).el;
      row.dataset.blank = "";
      row.style.height = `${(notation ? SKELETON.notation : SKELETON.tab).height}px`;
      drawnBoxes.push({ row, x: BAR_NUMBER_ROOM, width: lead + evenW });
      for (let k = 0; k < bar.events.length; k++) notes.push({ ids: [], x: BAR_NUMBER_ROOM + lead, row, bar: b });
    });
    const take = () => {
      rows.current = fresh;
      drawn.current = notes;
      drawnBars.current = bars;
      setBoxes([...drawnBoxes]);
      glided.current = {};
    };
    let onPage = 0;
    if (first) {
      const kept = alone ? topRow(target) : undefined;
      target.replaceChildren(...(alone ? fresh.map((row) => row.el) : []));
      rows.current = [];
      shown.current = NO_ROWS;
      showsNotation();
      if (alone) {
        onPage = fresh.length;
        restoreTopRow(target, kept);
        take();
      }
      setBarsDrawn(0);
    } else score.toggleAttribute("data-narrower", width < drawnWidth.current);
    const pending: RowDrawing[] = [];
    let rested = scroller(target).scrollTop;
    let whole = false;
    let frame = 0;
    const commit = () => {
      frame = 0;
      flushSync(() => {
        const box = scroller(target);
        holdTopRow(box, rested, alone ? rows.current[shown.current.view]?.el : undefined, () => {
          for (const { bar, svg, height, bars: inRow, notes: ofRow } of pending.splice(0)) {
            const row = alone ? fresh[bar] : add(bar);
            row.svg = svg;
            row.el.removeAttribute("data-blank");
            row.el.style.height = `${height}px`;
            ofRow.forEach((note, k) => {
              const at = inRow.findLastIndex((box) => box.x <= note.x);
              notes[starts[bar] + k] = { ...note, row: row.el, bar: bar + Math.max(0, at) };
            });
            inRow.forEach((box, i) => {
              drawnBoxes[bar + i] = { ...box, row: row.el };
            });
          }
        });
        rested = box.scrollTop;
        if (first) {
          target.append(...fresh.slice(onPage).map((row) => row.el));
          onPage = fresh.length;
          take();
          setBarsDrawn(alone ? null : drawnBoxes.length);
        }
        if (whole) {
          if (!first) {
            const kept = topRow(target);
            target.replaceChildren(...fresh.map((row) => row.el));
            shown.current = NO_ROWS;
            showsNotation();
            restoreTopRow(target, kept);
            take();
          }
          score.removeAttribute("aria-busy");
          score.removeAttribute("data-estimated");
          score.removeAttribute("data-narrower");
          drawnWidth.current = width;
          setBarsDrawn(null);
        }
      });
      near();
    };
    const input = { song: { key: song.key, tempos: song.tempos }, bars, notation, tab, lyrics, width, barMin };
    if (alone) near();
    const drawing = drawScore(
      input,
      score,
      (drawings, done) => {
        if (score.querySelector("[data-slot=empty]")?.contains(document.activeElement)) score.focus();
        setFailed(null);
        pending.push(...drawings);
        whole = done;
        frame ||= requestAnimationFrame(commit);
      },
      () => {
        score.removeAttribute("aria-busy");
        if (alone) {
          target.replaceChildren();
          setBoxes([]);
        }
        setFailed(tries);
      },
      alone ? wanted(shown.current.view) : 0,
    );
    if (alone) look.current = drawing.look;
    return () => {
      drawing.stop();
      look.current = undefined;
      cancelAnimationFrame(frame);
      score.removeAttribute("data-narrower");
    };
  }, [song, bars, notation, tab, lyrics, width, barMin, tries]);

  const move = useEffectEvent(() => {
    const notes = drawnBars.current === bars ? drawn.current : [];
    const [pos, at] = [playhead.getPos(), playhead.getLead()];
    place(head.current, notes, boxes, section, noteAt(pos), nextAt(pos), passed(pos));
    if (at === null) place(leadHead.current, [], boxes, section, -1, -1, 0);
    else place(leadHead.current, notes, boxes, section, noteAt(at), nextAt(at), passed(at));
  });

  const glide = useEffectEvent(() => {
    const notes = drawnBars.current === bars ? drawn.current : [];
    const pos = playhead.getPos();
    const rowAt = (p: number) => notes[noteAt(p)]?.row;
    const row = rowAt(pos);
    if (!follow || dragging || !row || !glides(row)) {
      glided.current = {};
      return;
    }
    const box = scroller(row);
    const { top, held } = glided.current;
    let { pass } = glided.current;
    if (held === row) return;
    if (top !== undefined && Math.abs(box.scrollTop - top) > 2) {
      glided.current = { held: row };
      return;
    }
    if (pass?.row !== row || pass.section !== section || pos < pass.from || pos >= pass.end) {
      let [from, end] = [Math.floor(pos), Math.floor(pos) + 1];
      while (from > 0 && pos - from < PASS_SEARCH_SIXTEENTHS && rowAt(from - 1) === row) from--;
      while (end - pos < PASS_SEARCH_SIXTEENTHS && rowAt(end) === row) end++;
      const next = rowAt(end) === row.nextElementSibling && !(section && boxes[section.to]?.row === row);
      pass = { row, section, from, end, next };
    }
    const along = pass.next ? (pos - pass.from) / (pass.end - pass.from) : 0;
    const [a, b] = [topIn(box, before(row)), topIn(box, row)];
    const off = a + along * (b - a) - ROW_MARGIN - box.scrollTop;
    box.scrollTop +=
      Math.abs(off) <= GLIDE_MIN_STEP_PX ? off : Math.sign(off) * Math.max(GLIDE_MIN_STEP_PX, Math.abs(off) / 5);
    glided.current = { top: box.scrollTop, pass };
  });
  useEffect(() => {
    if (!follow) glided.current = {};
  }, [follow]);
  const { subscribe } = playhead;
  useEffect(
    () =>
      subscribe(() => {
        move();
        glide();
      }),
    [subscribe],
  );
  useEffect(() => move());
  useEffect(() => {
    light(drawnBars.current === bars ? drawn.current[active] : undefined);
  }, [active, boxes, bars]);

  useEffect(() => {
    const here = drawnBars.current === bars ? drawn.current[active]?.row : undefined;
    const before = drawnBars.current === bars ? drawn.current[lead]?.row : undefined;
    const row = here && before && fitsAbove(before, here) ? before : here;
    if (!row) return;
    if (dragging) {
      followed.current = undefined;
      return;
    }
    if (follow ? row.dataset.bar !== followed.current && !glides(row) : !inView(row)) reveal(row);
    followed.current = follow ? row.dataset.bar : undefined;
  }, [active, lead, follow, dragging, bars]);

  const revealPlayhead = useEffectEvent(() => {
    const row = drawnBars.current === bars ? drawn.current[active]?.row : undefined;
    if (row && !inView(row)) reveal(row);
  });
  useEffect(() => {
    if (section) revealPlayhead();
  }, [section]);

  const marked = draft ?? section;
  const boxed = marked ? segments(boxes, marked) : [];
  const skeleton = failed === null && barsDrawn !== null && width > 0 && (
    <ScoreSkeleton bars={bars} notation={notation} width={width} barMin={barMin} skip={barsDrawn} />
  );

  return (
    <div ref={wrap} data-slot="score" tabIndex={-1} className="relative outline-none data-narrower:overflow-x-clip">
      {tempo && (
        <p data-slot="score-tempo" data-headed={headed(bars[0]) ? "" : undefined} className="ml-10">
          ♩{TEXT_PRESENTATION} = {song.bpm}
          {song.style && <i className="ml-2">{song.style}</i>}
          {song.swing && <SwingMark />}
        </p>
      )}
      <div
        ref={head}
        hidden
        data-slot="playhead"
        className="pointer-events-none absolute w-[22px] [overflow-anchor:none]"
      />
      <div
        ref={leadHead}
        hidden
        data-slot="lead"
        className="pointer-events-none absolute w-[22px] [overflow-anchor:none]"
      />
      {boxed.map((box, i) => (
        <div
          key={i}
          data-slot="section"
          data-open={[i > 0 && "start", i < boxed.length - 1 && "end"].filter(Boolean).join(" ") || undefined}
          className="pointer-events-none absolute [overflow-anchor:none]"
          style={box}
        />
      ))}
      {barsDrawn === 0 && skeleton}
      <div
        ref={host}
        {...handlers}
        className="cursor-pointer touch-pan-y touch-pinch-zoom select-none [&_[data-row]+[data-row]]:mt-(--row-gap) [&_svg]:overflow-visible [&_.vf-active_text]:fill-spot [&_[fill=black]]:fill-current [&_[stroke=black]]:stroke-current"
      />
      {section && !draft && boxed.length > 0 && (
        <IconButton
          label="Clear the section"
          aria-keyshortcuts="Escape"
          data-slot="section-clear"
          className="absolute"
          style={{ top: boxed[0].top + boxed[0].height, left: boxed[0].left + boxed[0].width }}
          onClick={onClear}
        >
          <XIcon />
        </IconButton>
      )}
      {failed !== null ? (
        <EmptyState icon={CloudOffIcon}>
          <p role="alert" key={failed}>
            The score did not load.
          </p>
          <Button
            variant="outline"
            aria-disabled={failed !== tries || undefined}
            onClick={() => failed === tries && setTries(tries + 1)}
          >
            {failed === tries ? "Try again" : "Loading…"}
          </Button>
        </EmptyState>
      ) : (
        barsDrawn !== 0 && skeleton
      )}
    </div>
  );
}

export const SKELETON = {
  notation: { staff: 70.5, tab: 177.5, height: 276 },
  tab: { staff: 0, tab: 66.5, height: 165 },
};
const SKELETON_ROWS = 6;
const MIDDLE_LINE_MIDI = 71;
const MIDDLE_LINE_Y = 20;
const PX_PER_SEMITONE = 2.9;
const [HEAD_Y_MIN, HEAD_Y_MAX] = [-30, 70];
const staffY = (staff: number, pitch: number) =>
  Math.min(
    staff + HEAD_Y_MAX,
    Math.max(staff + HEAD_Y_MIN, staff + MIDDLE_LINE_Y - (pitch - MIDDLE_LINE_MIDI) * PX_PER_SEMITONE),
  );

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
  skip: number;
}) {
  const at = notation ? SKELETON.notation : SKELETON.tab;
  const { lead, perRow, evenW: barW } = rowLayout(width, notation, barMin, bars.length);
  const left = Math.ceil((bars.length - skip) / perRow);
  const rows = skip
    ? []
    : Array.from({ length: Math.min(left, SKELETON_ROWS) }, (_, r) => bars.slice(r * perRow, (r + 1) * perRow));
  const over = perRow === 1 && skip === 0;
  const lines = (top: number, count: number, gap: number) =>
    Array.from({ length: count }, (_, i) => (
      <line key={`${top}-${i}`} x1={BAR_NUMBER_ROOM} x2={width - 1} y1={top + i * gap} y2={top + i * gap} />
    ));
  return (
    <div
      data-slot="score-skeleton"
      aria-hidden
      className={cn(
        "animate-pulse text-ink-soft/50 [overflow-anchor:none] motion-reduce:animate-none [&>svg+svg]:mt-(--row-gap)",
        skip > 0 && "mt-(--row-gap)",
        over && "pointer-events-none absolute",
      )}
      style={over ? undefined : { height: `calc(${left} * (${at.height}px + var(--row-gap)) - var(--row-gap))` }}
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
                      const y = staffY(at.staff, noteMidi(n, e.notes, bar.capo) + WRITTEN_OCTAVE_UP);
                      return (
                        <g key={`${j}-${k}`} stroke="none">
                          {notation && <ellipse cx={x} cy={y} rx={5} ry={4} />}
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
