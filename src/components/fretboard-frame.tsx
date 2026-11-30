"use client";

import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { HEIGHT, LABEL, width, y } from "@/components/fretboard";
import { STRING_NAMES } from "@/lib/music";

const WIDTH = width();

/** The fretboard of the chord finder: the string names, then the neck in a frame. The notes are the children. `focus` is
 * the x of the drawing that a board too wide for its frame keeps in the middle of the view. */
export function Fretboard({ label, focus, children }: { label: string; focus?: number; children: ReactNode }) {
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
  useEffect(() => {
    const el = scroller.current;
    const svg = el?.firstElementChild;
    if (focus === undefined || !el || !svg) return;
    // The drawing can be drawn larger than its size: from a tablet up it grows to fill the frame.
    const scale = svg.getBoundingClientRect().width / (WIDTH - LABEL);
    el.scrollTo({
      left: (focus - LABEL) * scale - el.clientWidth / 2,
      behavior: !placed.current || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    placed.current = true;
  }, [focus]);

  return (
    <div
      data-slot="fretboard"
      // The size of the drawings, for a design that scales them to fill the frame.
      style={{ "--board-height": `${HEIGHT}px`, "--board-ratio": HEIGHT / WIDTH } as CSSProperties}
      className="mx-auto mt-8 flex w-fit max-w-full rounded-xl border bg-card p-4"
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
          <text
            key={s}
            data-slot="string-label"
            x={LABEL - 6}
            y={y(s) + 6}
            fontSize="17"
            fontWeight="700"
            textAnchor="end"
            className="fill-foreground"
          >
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
          className="block max-w-none select-none"
          aria-label={label}
        >
          {children}
        </svg>
      </div>
    </div>
  );
}
