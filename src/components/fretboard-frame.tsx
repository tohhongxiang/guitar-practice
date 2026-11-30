"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { HEIGHT, LABEL, width, y } from "@/components/fretboard";
import { STRING_NAMES } from "@/lib/music";

const WIDTH = width();

/** The fretboard of the chord finder: the string names, then the neck in a frame. The notes are the children. */
export function Fretboard({ label, children }: { label: string; children: ReactNode }) {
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

  return (
    <div data-slot="fretboard" className="mx-auto mt-8 flex w-fit max-w-full rounded-xl border bg-card p-4">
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
