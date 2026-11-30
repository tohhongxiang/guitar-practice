"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { HEIGHT, LABEL, PHONE_NAMES, width, y } from "@/components/fretboard";
import { STRING_NAMES } from "@/lib/music";

const WIDTH = width();

/** The fretboard of the chord finder: the string names, then the neck in a frame. The notes are the children. `focus` is
 * the x-range of the drawing that a board too wide for its frame keeps in view: in the middle, or from its left edge
 * when the view is narrower than the range. */
export function Fretboard({
  label,
  focus,
  children,
}: {
  label: string;
  focus?: [number, number];
  children: ReactNode;
}) {
  // On a narrow screen the board scrolls sideways. The design marks when more frets are out of view.
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const checkMore = () => {
    const el = scroller.current;
    if (el) setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  };
  useEffect(() => {
    checkMore();
    window.addEventListener("resize", checkMore);
    return () => window.removeEventListener("resize", checkMore);
  }, []);
  // Only the board scrolls, sideways: the page around it keeps its own scroll. It is in place at once when it shows, and
  // glides to a new focus after that.
  const placed = useRef(false);
  const [from, to] = focus ?? [];
  useEffect(() => {
    const el = scroller.current;
    const svg = el?.firstElementChild;
    if (from === undefined || to === undefined || !el || !svg) return;
    // The drawing can be drawn larger than its size: from a tablet up it grows to fill the frame.
    const scale = svg.getBoundingClientRect().width / (WIDTH - LABEL);
    const [left, right] = [from, to].map((x) => (x - LABEL) * scale);
    el.scrollTo({
      // The string names of a phone lie over the left edge of the view: a range that starts there starts clear of them.
      left: right - left > el.clientWidth ? left - PHONE_NAMES : (left + right - el.clientWidth) / 2,
      behavior: !placed.current || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    placed.current = true;
  }, [from, to]);

  return (
    <div
      data-slot="fretboard"
      // The size of the drawings: the design scales them to fill the frame (finder.css).
      style={{ "--board-height": `${HEIGHT}px`, "--board-ratio": HEIGHT / WIDTH } as CSSProperties}
      className="flex max-w-full border p-4"
    >
      {/* The string names stay in view while the board scrolls. */}
      <svg
        data-slot="string-labels"
        viewBox={`0 0 ${LABEL} ${HEIGHT}`}
        width={LABEL}
        height={HEIGHT}
        className="shrink-0 select-none"
        aria-hidden
      >
        {STRING_NAMES.map((name, s) => (
          <text key={s} data-slot="string-label" x={LABEL - 6} y={y(s) + 6} fontSize="17" textAnchor="end">
            {name}
          </text>
        ))}
      </svg>
      <div
        ref={scroller}
        onScroll={checkMore}
        data-slot="fretboard-scroller"
        data-more={more || undefined}
        className="min-w-0 flex-1 overflow-x-auto"
      >
        <svg
          viewBox={`${LABEL} 0 ${WIDTH - LABEL} ${HEIGHT}`}
          width={WIDTH - LABEL}
          height={HEIGHT}
          className="select-none"
          aria-label={label}
        >
          {children}
        </svg>
      </div>
    </div>
  );
}
