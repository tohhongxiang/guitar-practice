"use client";

import { type CSSProperties, type ReactNode, useEffect, useEffectEvent, useRef, useState } from "react";
import { HEIGHT, LABEL, PHONE_NAMES, width, y } from "@/components/fretboard";
import { STRING_NAMES } from "@/lib/music";

const WIDTH = width();

export function Fretboard({
  label,
  focus,
  follow,
  children,
}: {
  label: string;
  focus?: [number, number];
  follow?: boolean;
  children: ReactNode;
}) {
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
  const placed = useRef(false);
  const [from, to] = focus ?? [];
  const center = useEffectEvent(() => {
    const el = scroller.current;
    const svg = el?.firstElementChild;
    if (from === undefined || to === undefined || !el || !svg) return;
    const scale = svg.getBoundingClientRect().width / (WIDTH - LABEL);
    const [left, right] = [from, to].map((x) => (x - LABEL) * scale);
    el.scrollTo({
      left: right - left > el.clientWidth ? left - PHONE_NAMES : (left + right - el.clientWidth) / 2,
      behavior: !placed.current || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
    placed.current = true;
  });
  useEffect(() => center(), [from, to]);
  useEffect(() => {
    if (follow) center();
  }, [follow]);

  return (
    <div
      data-slot="fretboard"
      style={
        {
          "--board-height": `${HEIGHT}px`,
          "--board-ratio": HEIGHT / WIDTH,
          "--phone-names": `${PHONE_NAMES}px`,
        } as CSSProperties
      }
      className="flex max-w-full"
    >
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
