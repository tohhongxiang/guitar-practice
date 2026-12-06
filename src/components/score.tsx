"use client";

import { CloudOffIcon, XIcon } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button, IconButton } from "@/components/ui/button";
import { type Bar, noteMidi, type Section, type Song } from "@/lib/songs";
import { cn, scroller } from "@/lib/utils";
import { headed } from "./score-marks";
import { BAR_NUMBER_ROOM, type BarBox, type Drawing, type Drawn, render, rowLayout } from "./score-render";
import { loadVexFlow } from "./score-vexflow";
import { useBarPress } from "./use-bar-press";
import { type Playhead, usePosition } from "./use-transport";

const BAR_MIN = 240;

function inView(el: HTMLElement) {
  const view = scroller(el).getBoundingClientRect();
  const r = el.getBoundingClientRect();
  return r.top >= view.top && r.bottom <= view.bottom;
}

/** Scrolls a row to the top of its view. Chrome ignores reduced motion for a smooth scroll: the jump is chosen here. */
const reveal = (row: HTMLElement) =>
  row.scrollIntoView({
    block: "start",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
  });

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

/** An empty, hidden copy of the score's host over it, with its width and its styles: the place to draw a new score
 * while the old one stays in view. */
function hiddenCopy(host: HTMLElement) {
  const copy = host.cloneNode(false) as HTMLElement;
  copy.inert = true;
  Object.assign(copy.style, { position: "absolute", top: "0", left: "0", right: "0", visibility: "hidden" });
  host.after(copy);
  return copy;
}

/** A bar on the page: its box in its row, and where that row stands in the score. */
type Box = BarBox & { top: number; height: number };

/** A section as one box a row: from its first bar in the row to its last. */
const segments = (boxes: Box[], { from, to }: Section) =>
  [...Map.groupBy(boxes.slice(from, to + 1), (box) => box.row).values()].map((row) => {
    const [first, last] = [row[0], row[row.length - 1]];
    return { top: first.top, height: first.height, left: first.x, width: last.x + last.width - first.x };
  });

/** Puts a stroke over drawn note `i`, `along` of the way to `next`, the note that plays after it, or hides it. A
 * `next` that is not in the same bar or the bar after (a repeat, a jump, another row), or past the end of `section`,
 * puts the end of the bar in its place. */
function place(
  stroke: HTMLElement | null,
  notes: Drawn[],
  boxes: Box[],
  section: Section | null,
  i: number,
  next: number,
  along: number,
) {
  if (!stroke) return;
  const d = notes[i];
  if (d) {
    const boxOf = (n: Drawn) => boxes.findIndex((b) => b.row === n.row && b.x <= n.x && n.x < b.x + b.width);
    const box = boxOf(d);
    const n = notes[next];
    const on = n && n.row === d.row && n.x > d.x && boxOf(n) - box <= 1 && boxOf(n) <= (section?.to ?? Infinity);
    const end = on ? n.x : box >= 0 ? boxes[box].x + boxes[box].width : d.x;
    // The row is measured before the marks change: a measure after a change waits for the style of the page. The
    // stroke moves on each frame with `translate`, which does not lay out the page again.
    Object.assign(stroke.style, {
      left: `${d.x - 11}px`,
      translate: `${along * (end - d.x)}px`,
      top: `${d.row.offsetTop}px`,
      height: `${d.row.offsetHeight}px`,
    });
  }
  stroke.hidden = !d;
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
  // The notes that the playhead marks: a new note clears only these, not the whole score.
  const lit = useRef<SVGElement[]>([]);
  const drawn = useRef<Drawn[]>([]);
  // The bars that `drawn` is the drawing of. The first drawing gives its rows as they show. A redraw for other bars
  // (another part) gives none until it is whole.
  const drawnBars = useRef<Bar[]>(undefined);
  // The row that the page followed the playhead to, by its first bar: a redraw makes new rows.
  const followed = useRef<string>(undefined);
  const [width, setWidth] = useState(0);
  // The bars of the last drawing. A new drawing makes a new list.
  const [boxes, setBoxes] = useState<Box[]>([]);
  // A click on a note moves the playhead. A drag across bars draws a section.
  // While another part draws, the old part stays in view: a note of it is not a note of the part that plays.
  const seekDrawn = (index: number) => {
    if (drawnBars.current === bars) onSeek(index);
  };
  const { draft, handlers } = useBarPress(boxes, drawn, seekDrawn, onSection);
  const dragging = draft !== null;
  // Bars of the first drawing that are on the page already: the skeleton stands for the rest. None once it is whole.
  const [barsDrawn, setBarsDrawn] = useState<number | null>(0);
  // The load of VexFlow that failed, if one did: the score offers to load it again, which counts up `tries`.
  const [failed, setFailed] = useState<number | null>(null);
  const [tries, setTries] = useState(0);
  // The width of the drawing in view: 0 before the first one.
  const drawnWidth = useRef(0);

  useEffect(() => {
    if (!wrap.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(wrap.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const target = host.current;
    const score = wrap.current;
    if (!width || !target || !score) return;
    let cancelled = false;
    let stage: HTMLElement | undefined;
    // Busy until the drawing is whole, for assistive technology (and tests).
    score.setAttribute("aria-busy", "true");
    loadVexFlow().then(
      (VF) => {
        if (cancelled) return;
        // A load after one that failed: the message goes, and the focus on its button goes to the score.
        if (score.querySelector("[data-slot=empty]")?.contains(document.activeElement)) score.focus();
        setFailed(null);
        // A drawing goes a few rows a task, so the page stays live. The first one goes onto the page, so the rows in view
        // show at once. A redraw (another part, the notation, a new width) goes out of sight, and takes the place of the
        // old score when it is whole: the page never shows half a score in place of one.
        const first = !drawnWidth.current;
        // What is in view says if it has the notation (score.css). The old score of a redraw keeps its width until the
        // new one is whole: on a narrower page the score clips it to its own width.
        const shown = () => score.toggleAttribute("data-notation", notation);
        if (first) shown();
        else {
          stage = hiddenCopy(target);
          score.toggleAttribute("data-narrower", width < drawnWidth.current);
        }
        const rows = render(VF, stage ?? target, song, bars, notation, width, barMin, { tab, lyrics });
        const take = (drawing: Drawing) => {
          drawn.current = drawing.notes;
          drawnBars.current = bars;
          setBoxes(drawing.bars.map((box) => ({ ...box, top: box.row.offsetTop, height: box.row.offsetHeight })));
        };
        const step = () => {
          if (cancelled) return;
          const end = performance.now() + 12;
          let next = rows.next();
          while (!next.done && performance.now() < end) next = rows.next();
          if (!next.done) {
            // The rows of the first drawing work as soon as they show: the playhead, a click and a drag do not wait
            // for the rows under them.
            if (first) {
              setBarsDrawn(next.value.bars.length);
              take(next.value);
            }
            setTimeout(step);
            return;
          }
          const kept = topRow(target);
          if (stage) {
            target.replaceChildren(...stage.childNodes);
            stage.remove();
            shown();
          }
          score.removeAttribute("aria-busy");
          score.removeAttribute("data-narrower");
          drawnWidth.current = width;
          restoreTopRow(target, kept);
          take(next.value);
          setBarsDrawn(null);
        };
        step();
      },
      () => {
        if (cancelled) return;
        score.removeAttribute("aria-busy");
        setFailed(tries);
      },
    );
    return () => {
      cancelled = true;
      stage?.remove();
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
  const { subscribe } = playhead;
  useEffect(() => subscribe(move), [subscribe]);
  // Also after each render: a new drawing, or another timeline, moves it too.
  useEffect(() => move());
  useEffect(() => {
    const d = drawnBars.current === bars ? drawn.current[active] : undefined;
    for (const el of lit.current) el.classList.remove("vf-active");
    lit.current = d?.els ?? [];
    for (const el of lit.current) el.classList.add("vf-active");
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
    if (follow ? row.dataset.bar !== followed.current : !inView(row)) reveal(row);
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
      <div ref={head} hidden data-slot="playhead" className="pointer-events-none absolute w-[22px]" />
      <div ref={leadHead} hidden data-slot="lead" className="pointer-events-none absolute w-[22px]" />
      {boxed.map((box, i) => (
        <div
          key={i}
          data-slot="section"
          // A section that goes on in the row before or after has an open side there.
          data-open={[i > 0 && "start", i < boxed.length - 1 && "end"].filter(Boolean).join(" ") || undefined}
          className="pointer-events-none absolute"
          style={box}
        />
      ))}
      {/* VexFlow owns these children; it hard-codes black stems, so recolour them for dark mode. A finger scrolls the
          page up and down, so a drag to the side is free to mark bars. */}
      <div
        ref={host}
        {...handlers}
        className="cursor-pointer touch-pan-y touch-pinch-zoom select-none [&_[data-row]+[data-row]]:mt-9 [&_svg]:overflow-visible [&_.vf-active_text]:fill-spot [&_[fill=black]]:fill-current [&_[stroke=black]]:stroke-current"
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
        barsDrawn !== null &&
        width > 0 && <ScoreSkeleton bars={bars} notation={notation} width={width} barMin={barMin} skip={barsDrawn} />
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
