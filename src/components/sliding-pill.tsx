"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Box = { left: number; top: number; width: number; height: number };

/**
 * A highlight that slides behind the chosen item. Put it first in a `relative` parent, and give the chosen
 * item `data-active` and `relative`. With `active` empty, the pill fades out where it is.
 */
export function SlidingPill({ active, className }: { active: unknown; className?: string }) {
  const marker = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<Box>();

  // The observer also calls back when it starts, so this measures after each change of the chosen item.
  useEffect(() => {
    const parent = marker.current?.parentElement;
    if (!parent) return;
    const ro = new ResizeObserver(() => {
      const el = parent.querySelector<HTMLElement>("[data-active]");
      if (el) setBox({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight });
    });
    ro.observe(parent);
    return () => ro.disconnect();
  }, [active]);

  return (
    <>
      <span ref={marker} hidden />
      {/* The pill appears in place once measured. After that a plain transition moves it, and a plain
          transition can change direction part-way, so fast clicks stay smooth. */}
      {box && (
        <span
          aria-hidden
          data-slot="pill"
          className={cn(
            "pointer-events-none absolute top-0 left-0 transition-[translate,width,height,opacity] duration-200 ease-out",
            active == null && "opacity-0",
            className,
          )}
          style={{ translate: `${box.left}px ${box.top}px`, width: box.width, height: box.height }}
        />
      )}
    </>
  );
}
