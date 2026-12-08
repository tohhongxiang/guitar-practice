"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Box = { left: number; top: number; width: number; height: number };

export function SlidingPill({ active }: { active: unknown }) {
  const marker = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<Box>();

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
      {box && (
        <span
          aria-hidden
          data-slot="pill"
          className={cn(
            "pointer-events-none absolute top-0 left-0 transition-[translate,width,height,opacity]",
            active == null && "opacity-0",
          )}
          style={{ translate: `${box.left}px ${box.top}px`, width: box.width, height: box.height }}
        />
      )}
    </>
  );
}
