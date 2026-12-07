"use client";

import { CloudOffIcon, XIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { EmptyState } from "@/components/empty-state";
import { Button, IconButton } from "@/components/ui/button";
import { type Bar, headed, noteMidi, type Section, type Song } from "@/lib/songs";
import { cn, scroller } from "@/lib/utils";
import { drawScore, scoreFonts } from "./score-engine";
import { BAR_NUMBER_ROOM, rowLayout } from "./score-layout";
import type { RowDrawing } from "./score-render";
import { type BarBox, type Drawn, useBarPress } from "./use-bar-press";
import { type Playhead, usePosition } from "./use-transport";

const BAR_MIN = 240;

function inView(el: HTMLElement) {
  const view = scroller(el).getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return r.top >= view.top && r.bottom <= view.bottom;
}

// The room that the page leaves over a row at the top of the view.
const ROW_MARGIN = 12;
// How far the glide moves the page in one frame, at least, to catch up with the playhead: a play from a row out of
// view, a loop back to the start of a section. A smaller step puts the page where the playhead is.
const CATCH = 24;

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Scrolls a row to the top of its view. Chrome ignores reduced motion for a smooth scroll: the jump is chosen here.
 * A score whose rows have their place before their drawing gets the jump too: the rows over the row get their true
 * height on the way, and a smooth scroll would end at the place where the row was. */
const reveal = (row: HTMLElement) =>
  row.scrollIntoView({ block: "start", behavior: reduced() || row.closest("[data-estimated]") ? "auto" : "smooth" });

/** The row before a row, or the row itself for the first one. */
const before = (row: HTMLElement) => (row.previousElementSibling as HTMLElement | null) ?? row;

/** A row that the page glides to while the song plays: the view holds it whole with the row before it. In a smaller
 * view, or with reduced motion, the page jumps from row to row. */
function glides(row: HTMLElement) {
  const height = row.getBoundingClientRect().bottom - before(row).getBoundingClientRect().top;
  return !reduced() && height + ROW_MARGIN <= scroller(row).clientHeight;
}

/** The top of an element in the content of the box that scrolls it. */
function topIn(box: HTMLElement, el: HTMLElement) {
  const view = box === document.documentElement ? 0 : box.getBoundingClientRect().top;
  return el.getBoundingClientRect().top - view + box.scrollTop;
}

// How far the glide looks back and on for the ends of the playhead's pass through a row, in sixteenths.
const LOOK = 256;

/** A row above another, that fits in view with it. */
function fitsAbove(row: HTMLElement, other: HTMLElement) {
  const [a, b] = [row.getBoundingClientRect(), other.getBoundingClientRect()];
  return a.top <= b.top && b.bottom - a.top <= scroller(other).clientHeight;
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

/** A row of the score on the page. Its element stays, as high as its drawing. The drawing is in the page only while
 * the row is near the view: a long song would fill the page with more than the browser moves smoothly. A row of one
 * bar can have its place before the engine gives its drawing: it has no `svg` until then. */
type Row = { el: HTMLElement; svg: string; shown: boolean };
const NO_ROWS = { from: 0, to: 0, more: false, view: 0 };

/** The bar that the engine draws first, for a page whose first row in view is `view`: the row over the view comes
 * with it, so a page that goes up comes to a row that has its drawing. */
const wanted = (view: number) => Math.max(0, view - 1);

// How far from the view a row still has its drawing in the page, in heights of the view.
const NEAR = 1.5;
// How long one frame spends on the drawings of rows that are near the view, but not in it, in ms. The browser lays
// out and paints each one it gets: on a slow phone that is most of a frame for one row.
const SHOW_MS = 5;

/** Puts the drawings of the rows near the view in the page and takes out those of the rows `shown` before, now far
 * from it. The rows in the view get theirs at once: the page never shows a row with no drawing. Of the others, a
 * frame takes one, and more for as long as it has time: `more` says that rows still wait. Gives the rows that are near
 * now, from the first to before the last, and `view`, the first row in the view. */
function showRows(rows: Row[], shown: { from: number; to: number }, host: HTMLElement) {
  const box = scroller(host);
  const view = box === document.documentElement ? { top: 0, bottom: innerHeight } : box.getBoundingClientRect();
  const reach = (view.bottom - view.top) * NEAR;
  // The rows go down the page in order: the first one that ends in reach, then each row on that starts in it.
  let [low, high] = [0, rows.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (rows[middle].el.getBoundingClientRect().bottom < view.top - reach) low = middle + 1;
    else high = middle;
  }
  // The rows that wait for their drawing, with how far each is from the view: 0 in it.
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
  const end = performance.now() + SHOW_MS;
  let left = waiting.length;
  for (const { row, far } of waiting.sort((a, b) => a.far - b.far)) {
    if (far > 0 && left < waiting.length && performance.now() > end) break;
    row.el.innerHTML = row.svg;
    row.shown = true;
    left--;
    // The row is laid out now, so that its time counts.
    row.el.getBoundingClientRect();
  }
  return { from: low, to, more: left > 0, view: seen < 0 ? low : seen };
}

/** A section as one box a row: from its first bar in the row to its last. */
const segments = (boxes: BarBox[], { from, to }: Section) =>
  [...Map.groupBy(boxes.slice(from, to + 1), (box) => box.row).values()].map((bars) => {
    const [first, last] = [bars[0], bars[bars.length - 1]];
    const { offsetTop: top, offsetHeight: height } = first.row;
    return { top, height, left: first.x, width: last.x + last.width - first.x };
  });

/** Where each stroke stands: the note it is over and the note it moves on to, in which drawing and section. */
const placed = new WeakMap<
  HTMLElement,
  { over?: Drawn; to?: Drawn; boxes: BarBox[]; section: Section | null; reach: number }
>();

/** Puts a stroke over drawn note `i`, `along` of the way to `next`, the note that plays after it, or hides it. A
 * `next` that is not in the same bar or the bar after (a repeat, a jump, another row), or past the end of `section`,
 * puts the end of the bar in its place. */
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
  // The stroke is laid out again only for another note. On each frame it moves with `translate`, which the browser
  // does with no new layout of the page.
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
    // A row with no drawing yet shows no stroke: its notes are not at their places.
    stroke.hidden = !over || over.row.hasAttribute("data-blank");
  }
  if (over) stroke.style.translate = `${along * at.reach}px`;
}

/** The swing marking as scores print it: two beamed eighths = a triplet quarter and eighth. No font has it whole. */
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
      {/* The stems, the flag of the last eighth, the equals sign and the triplet's bracket. */}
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
  /** Shows the tab. With it hidden, `notation` must be on: the score has nothing else to show. */
  tab?: boolean;
  /** Shows the words of a song that has them. */
  lyrics?: boolean;
  /** Where the song is. The score renders again only when the note that plays changes, not on each frame. */
  playhead: Playhead;
  /** The note that plays at a position: an index in the timeline of `bars`, or -1. */
  noteAt: (pos: number) => number;
  /** How far a position has moved into the note that plays there, from 0 to 1: the playhead moves on through it. */
  passed?: (pos: number) => number;
  /** The note that plays after the one at a position, as `noteAt` gives it: the playhead moves on to it. */
  nextAt?: (pos: number) => number;
  follow: boolean;
  onSeek: (index: number) => void;
  /** The bars to practise: the score draws a box around them, with a button that clears them. */
  section: Section | null;
  /** A drag across bars marks a section. */
  onSection: (section: Section) => void;
  /** The button of the section clears it. */
  onClear: () => void;
  /** The least width of a bar. A row holds as many bars as fit at this width. */
  barMin?: number;
  /** Shows the tempo and style above the first row. */
  tempo?: boolean;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const leadHead = useRef<HTMLDivElement>(null);
  const active = usePosition(playhead, noteAt);
  // Where the song is during a count-in: the playhead waits where the music starts.
  const lead = usePosition(playhead, (_, at) => (at === null ? -1 : noteAt(at)));
  // The rows on the page, and which of them have their drawing in it.
  const rows = useRef<Row[]>([]);
  const shown = useRef(NO_ROWS);
  const showing = useRef(0);
  // Says to the engine which bar the page looks at, while the engine draws the rows of the score in any order.
  const look = useRef<(bar: number) => void>(undefined);
  // The note that the playhead marks, and the parts of the page that draw it: a new note clears only these.
  const lit = useRef<{ note?: Drawn; els: Element[] }>({ els: [] });
  const drawn = useRef<Drawn[]>([]);
  // The bars that `drawn` is the drawing of. The first drawing gives its rows as they show. A redraw for other bars
  // (another part) gives none until it is whole.
  const drawnBars = useRef<Bar[]>(undefined);
  // The row that the page followed the playhead to, by its first bar: a redraw makes new rows.
  const followed = useRef<string>(undefined);
  // Where the glide last put the page, the row in which a scroll of the reader holds the page, and the pass of the
  // playhead through its row: from when to when, in sixteenths, and if the next row plays after it.
  const glided = useRef<{
    top?: number;
    held?: HTMLElement;
    pass?: { row: HTMLElement; section: Section | null; from: number; end: number; next: boolean };
  }>({});
  const [width, setWidth] = useState(0);
  // The bars of the last drawing. A new drawing makes a new list.
  const [boxes, setBoxes] = useState<BarBox[]>([]);
  // A click on a note moves the playhead. A drag across bars draws a section.
  // While another part draws, the old part stays in view: a note of it is not a note of the part that plays.
  const seekDrawn = (index: number) => {
    if (drawnBars.current === bars) onSeek(index);
  };
  const { draft, handlers } = useBarPress(boxes, drawn, seekDrawn, onSection);
  const dragging = draft !== null;
  // Bars of the first drawing that are on the page already: the skeleton stands for the rest. None once it is whole,
  // or once each row has its place.
  const [barsDrawn, setBarsDrawn] = useState<number | null>(0);
  // The drawing that failed, if one did: the score offers to draw again, which counts up `tries`.
  const [failed, setFailed] = useState<number | null>(null);
  const [tries, setTries] = useState(0);
  // The width of the drawing in view: 0 before the first one.
  const drawnWidth = useRef(0);

  /** Marks the parts of the page that draw a note, and clears the note marked before. */
  const light = (note: Drawn | undefined) => {
    for (const el of lit.current.els) el.classList.remove("vf-active");
    const els = note ? note.ids.flatMap((id) => note.row.querySelector(`#${id}`) ?? []) : [];
    for (const el of els) el.classList.add("vf-active");
    lit.current = { note, els };
  };
  /** Gives the rows near the view their drawing, in this frame and in the next ones while rows still wait. A row
   * that comes back into the page has lost the mark of its note. */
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
      // The styles of the page are up to date here: the fonts of the score are read at no cost.
      scoreFonts(score);
      setWidth(Math.floor(e.contentRect.width));
    });
    ro.observe(score);
    return () => ro.disconnect();
  }, []);

  // Each scroll and each new size of the window brings other rows near the view. Which box scrolls the score is the
  // design's choice, and can change with the window: the scrolls of every box are heard.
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
    // Busy until the drawing is whole, for assistive technology (and tests).
    score.setAttribute("aria-busy", "true");
    // The engine draws the rows off the page, and gives them as they are ready. The first drawing goes onto the page
    // row by row, so the rows in view show at once. A redraw (another part, the notation, a new width) is kept until
    // it is whole, then takes the place of the old score: the page never shows half a score in place of one.
    const first = !drawnWidth.current;
    // What is in view says if it has the notation (score.css). The old score of a redraw keeps its width until the
    // new one is whole: on a narrower page the score clips it to its own width.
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
    // One bar a row, as on a phone: the engine draws such rows in any order, from the row in view on. So each row of
    // the first drawing has its place from the start, as high as a row of the skeleton until its drawing comes. Its
    // bar is there for a press, and its notes are there for the page that follows the playhead: they stand at the
    // start of its staves, and the playhead does not show on them.
    const { lead, perRow, evenW } = rowLayout(width, notation, barMin, bars.length);
    const alone = first && perRow === 1;
    score.toggleAttribute("data-estimated", alone);
    // The index of the first note of each bar.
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
    /** The page uses the new drawing: its rows, its notes and its bars. */
    const take = () => {
      rows.current = fresh;
      drawn.current = notes;
      drawnBars.current = bars;
      setBoxes([...drawnBoxes]);
      // A redraw keeps the page at its row (restoreTopRow): that is no scroll of the reader.
      glided.current = {};
    };
    let onPage = 0;
    if (first) {
      // A first drawing that starts again (a new width, another view or part before it was whole) has no rows yet.
      // Rows of one bar are in the page from here on, under the skeleton. A scroll is then a scroll over rows, and
      // the browser holds on to the row in view while the rows over it get their true height. A drawing that starts
      // again keeps its bar at the top.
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
    // Where the page was scrolled to after the last rows went onto it.
    let rested = scroller(target).scrollTop;
    let whole = false;
    let frame = 0;
    /** Once a frame: the rows that came since the last one go onto the page. */
    const commit = () => {
      frame = 0;
      // The rows of the first drawing work as soon as they show: the playhead, a click and a drag do not wait for
      // the rows under them.
      // The page renders with the new rows at once: a press on a row that is on the page finds its bars.
      flushSync(() => {
        // A row over the view that gets its drawing gets its true height, and moves the rows under it. The row at the
        // top of the view stays where it is: the browser scrolls the page with it (scroll anchoring). Where it does
        // not (Safari, and Chrome while it holds on to something that is no row), this does. Only while the page is
        // still: a scroll from here stops the scroll of a finger, or a smooth scroll that the browser moves with the
        // rows itself.
        const box = scroller(target);
        const still = box.scrollTop === rested;
        const top = alone ? rows.current[shown.current.view]?.el : undefined;
        const was = top?.getBoundingClientRect().top ?? 0;
        for (const { bar, svg, height, bars: inRow, notes: ofRow } of pending.splice(0)) {
          const row = alone ? fresh[bar] : add(bar);
          row.svg = svg;
          row.el.removeAttribute("data-blank");
          row.el.style.height = `${height}px`;
          ofRow.forEach((note, k) => {
            // A note is in the bar that starts last before it.
            const at = inRow.findLastIndex((box) => box.x <= note.x);
            notes[starts[bar] + k] = { ...note, row: row.el, bar: bar + Math.max(0, at) };
          });
          inRow.forEach((box, i) => {
            drawnBoxes[bar + i] = { ...box, row: row.el };
          });
        }
        const moved = top ? top.getBoundingClientRect().top - was : 0;
        if (moved && still) box.scrollBy({ top: moved, behavior: "instant" });
        rested = box.scrollTop;
        if (first) {
          target.append(...fresh.slice(onPage).map((row) => row.el));
          onPage = fresh.length;
          take();
          // Rows that have their place need no skeleton for their room.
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
    // Where the page is, in the rows that it has now: the engine starts there.
    if (alone) near();
    const drawing = drawScore(
      input,
      score,
      (drawings, done) => {
        // A drawing after one that failed: the message goes, and the focus on its button goes to the score.
        if (score.querySelector("[data-slot=empty]")?.contains(document.activeElement)) score.focus();
        setFailed(null);
        pending.push(...drawings);
        whole = done;
        frame ||= requestAnimationFrame(commit);
      },
      () => {
        score.removeAttribute("aria-busy");
        // Rows with no drawing are no score: the message stands in their place, not under them.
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

  // The playhead: a stroke over the note that plays, in its row. It moves on each frame, outside React: a render on
  // each frame would make the frames late.
  const move = useEffectEvent(() => {
    const notes = drawnBars.current === bars ? drawn.current : [];
    const [pos, at] = [playhead.getPos(), playhead.getLead()];
    place(head.current, notes, boxes, section, noteAt(pos), nextAt(pos), passed(pos));
    if (at === null) place(leadHead.current, [], boxes, section, -1, -1, 0);
    else place(leadHead.current, notes, boxes, section, noteAt(at), nextAt(at), passed(at));
  });

  /** While the song plays, the page moves on with the playhead in each frame: the top of the view goes from the row
   * before the playhead's row to that row, in the time that the playhead takes to cross it. The row that plays is
   * whole in view, and the next row comes up with the music, with no jump at its first note. The page stays still on
   * a row that the next row does not follow: the end of a section, a jump back, the end of the song. A scroll of the
   * reader holds the page until the next row. */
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
      while (from > 0 && pos - from < LOOK && rowAt(from - 1) === row) from--;
      while (end - pos < LOOK && rowAt(end) === row) end++;
      const next = rowAt(end) === row.nextElementSibling && !(section && boxes[section.to]?.row === row);
      pass = { row, section, from, end, next };
    }
    const along = pass.next ? (pos - pass.from) / (pass.end - pass.from) : 0;
    const [a, b] = [topIn(box, before(row)), topIn(box, row)];
    const off = a + along * (b - a) - ROW_MARGIN - box.scrollTop;
    box.scrollTop += Math.abs(off) <= CATCH ? off : Math.sign(off) * Math.max(CATCH, Math.abs(off) / 5);
    glided.current = { top: box.scrollTop, pass };
  });
  // A pause ends the glide: a scroll of the reader before the next Play holds nothing.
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
  // Also after each render: a new drawing, or another timeline, moves it too.
  useEffect(() => move());
  useEffect(() => {
    light(drawnBars.current === bars ? drawn.current[active] : undefined);
  }, [active, boxes, bars]);

  // The page goes with the playhead: to each new row of a song that plays, and to a playhead that a click or the end
  // of a drag left out of view. A redraw alone (another part) keeps the page where it is: this does not depend on
  // the drawing, and does nothing while the drawing is of other bars.
  useEffect(() => {
    const here = drawnBars.current === bars ? drawn.current[active]?.row : undefined;
    // During a count-in the page follows the lead too, if its row is above the row where the music starts and both fit
    // in view. A repeat can put the lead in a row below.
    const before = drawnBars.current === bars ? drawn.current[lead]?.row : undefined;
    const row = here && before && fitsAbove(before, here) ? before : here;
    if (!row) return;
    // A drag holds the page still, so the bars stay under the pointer. It can scroll the page itself: when it ends,
    // the page goes back to the row of the playhead, also the one that it followed before.
    if (dragging) {
      followed.current = undefined;
      return;
    }
    if (follow ? row.dataset.bar !== followed.current && !glides(row) : !inView(row)) reveal(row);
    followed.current = follow ? row.dataset.bar : undefined;
  }, [active, lead, follow, dragging, bars]);

  // A new section shows where its playhead waits, also when the playhead did not move. A cleared section leaves the
  // page where the eye is.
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
      {/* A section letter or a text on the first bar needs the room that a short tempo mark moves down into. */}
      {tempo && (
        <p data-slot="score-tempo" data-headed={headed(bars[0]) ? "" : undefined} className="ml-10">
          {/* U+FE0E asks for the text glyph, not a colour emoji. */}
          ♩︎ = {song.bpm}
          {song.style && <i className="ml-2">{song.style}</i>}
          {song.swing && <SwingMark />}
        </p>
      )}
      {/* What lies over the rows moves with them, so it is no anchor for the scroll: a row in view is. The browser
          then holds the page still while rows over the view get their true height. */}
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
          // A section that goes on in the row before or after has an open side there.
          data-open={[i > 0 && "start", i < boxed.length - 1 && "end"].filter(Boolean).join(" ") || undefined}
          className="pointer-events-none absolute [overflow-anchor:none]"
          style={box}
        />
      ))}
      {/* Before the first rows come, the skeleton stands where they will: over the rows of a score that have their
          place already. */}
      {barsDrawn === 0 && skeleton}
      {/* VexFlow owns these children; it hard-codes black stems, so recolour them for dark mode. A finger scrolls the
          page up and down, so a drag to the side is free to mark bars. */}
      <div
        ref={host}
        {...handlers}
        className="cursor-pointer touch-pan-y touch-pinch-zoom select-none [&_[data-row]+[data-row]]:mt-(--row-gap) [&_svg]:overflow-visible [&_.vf-active_text]:fill-spot [&_[fill=black]]:fill-current [&_[stroke=black]]:stroke-current"
      />
      {/* On the first row of the section: where the playhead waits, so in view on a phone, which has no Escape key. */}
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
          {/* A new alert for each load that fails, so a screen reader says it again. */}
          <p role="alert" key={failed}>
            The score did not load.
          </p>
          {/* The message stays while the next load runs, so the focus stays on the button. */}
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

// Where VexFlow puts the lines of a row (measured): the staff, the tab, and the height of the row.
const SKELETON = {
  notation: { staff: 71, tab: 178, height: 290 },
  tab: { staff: 0, tab: 67, height: 165 },
};
// The rows that the skeleton draws: what a tall screen shows.
const SKELETON_ROWS = 6;

/** Grey staves with a mark for each note, where the score will put them, until the first rows of the score are on the
 * page. Then it is the room that the rows still to come will take, so the page is as long as the song from the start. */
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
  const left = Math.ceil((bars.length - skip) / perRow);
  const rows = skip
    ? []
    : Array.from({ length: Math.min(left, SKELETON_ROWS) }, (_, r) => bars.slice(r * perRow, (r + 1) * perRow));
  // Rows of one bar have their place already: the skeleton lies over them, and is no room for them. One that stands
  // under rows keeps its room: they are the rows of another width, until the new ones come.
  const over = perRow === 1 && skip === 0;
  const lines = (top: number, count: number, gap: number) =>
    Array.from({ length: count }, (_, i) => (
      <line key={`${top}-${i}`} x1={BAR_NUMBER_ROOM} x2={width - 1} y1={top + i * gap} y2={top + i * gap} />
    ));
  return (
    <div
      data-slot="score-skeleton"
      aria-hidden
      // No anchor for the scroll: rows that come in over it would take the page down with it.
      className={cn(
        "animate-pulse text-ink-soft/50 [overflow-anchor:none] motion-reduce:animate-none [&>svg+svg]:mt-(--row-gap)",
        skip > 0 && "mt-(--row-gap)",
        // A press goes to the row under it.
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
