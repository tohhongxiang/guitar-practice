"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { SearchXIcon } from "lucide-react";
import { ChordDiagram, FingerLegend, NUT_TOP } from "@/components/chord-diagram";
import { EmptyState } from "@/components/empty-state";
import { KeyGrid } from "@/components/key-grid";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { strum } from "@/lib/audio";
import { CHORDS } from "@/lib/chord-shapes";
import { positionMidi, pretty, QUALITIES, ROOT_OPTIONS, suffixLabel } from "@/lib/music";
import { cn, counted } from "@/lib/utils";

const ANY = { value: "any", label: "Any" };
const ANY_ROOT = { ...ANY, wide: true };
const ROWS_PER_BATCH = 24;
const ROWS_BEFORE_END = 8;

function FilterSelect({ label, className, ...props }: { label: string } & React.ComponentProps<typeof Select>) {
  return (
    <label data-slot="field" className={cn("flex flex-col gap-2 text-sm", className)}>
      {label}
      <Select className="w-full" {...props} />
    </label>
  );
}

function useRowsInBatches(filter: string, total: number) {
  const [batch, setBatch] = useState({ filter, count: ROWS_PER_BATCH });
  const count = batch.filter === filter ? batch.count : ROWS_PER_BATCH;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (count >= total) return;
    const rows = list.current?.querySelectorAll("[data-slot=chord-row]");
    const rowNearEnd = rows?.[count - ROWS_BEFORE_END];
    const end = list.current?.lastElementChild;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setBatch({ filter, count: count + ROWS_PER_BATCH });
    });
    for (const el of [rowNearEnd, end]) if (el) io.observe(el);
    return () => io.disconnect();
  }, [count, filter, total]);
  return { list, count };
}

export default function ChordsPage() {
  const [root, setRoot] = useState("any");
  const [quality, setQuality] = useState("any");
  const [extension, setExtension] = useState("any");

  const extensions = [
    ...new Set(CHORDS.filter((c) => quality === "any" || c.quality === quality).map((c) => c.extension)),
  ];
  const chords = CHORDS.filter(
    (c) =>
      (root === "any" || c.key === root) &&
      (quality === "any" || c.quality === quality) &&
      (extension === "any" || c.extension === extension),
  );
  const filtered = root !== "any" || quality !== "any" || extension !== "any";

  const { list, count } = useRowsInBatches(`${root}|${quality}|${extension}`, chords.length);
  const clearFilters = () => {
    setRoot("any");
    setQuality("any");
    setExtension("any");
  };

  return (
    <div data-slot="split" className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <aside
        data-slot="sidebar"
        className="space-y-6 border-b max-md:order-2 md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0"
      >
        <div className="space-y-2 max-md:hidden">
          <h2 data-slot="label" className="text-sm">
            Root
          </h2>
          <KeyGrid label="Root" value={root} onChange={setRoot} options={[ANY_ROOT, ...ROOT_OPTIONS]} />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-1 md:gap-6">
          <FilterSelect
            label="Root"
            className="col-span-full md:hidden"
            value={root}
            onChange={setRoot}
            options={[ANY, ...ROOT_OPTIONS]}
          />
          <FilterSelect
            label="Quality"
            value={quality}
            onChange={(q) => {
              setQuality(q);
              setExtension("any");
            }}
            options={[ANY, ...QUALITIES.map((q) => ({ value: q, label: q }))]}
          />
          <FilterSelect
            label="Extension"
            value={extension}
            onChange={setExtension}
            options={[ANY, ...extensions.map((e) => ({ value: e, label: pretty(e) }))]}
          />
        </div>
        <div className="flex items-center justify-between">
          <p data-slot="count">{counted(chords.length, "chord")}</p>
          {filtered && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
        <div className="space-y-2 border-t pt-5">
          <h2 data-slot="label" className="text-sm">
            Fingers
          </h2>
          <FingerLegend />
        </div>
      </aside>

      <main data-slot="page" className="max-md:contents md:flex-1 md:overflow-y-auto md:px-10 md:pt-8 md:pb-24">
        <header data-slot="page-head" className="max-md:order-1">
          <h1 data-slot="page-title">Chords</h1>
          <p data-slot="page-lede">Choose a shape to hear it.</p>
        </header>
        <div
          ref={list}
          data-slot="chord-list"
          style={{ "--nut-top": NUT_TOP } as CSSProperties}
          className="max-md:order-3 max-md:pb-24"
        >
          {chords.length === 0 ? (
            <EmptyState icon={SearchXIcon}>
              <p>No chords match these filters.</p>
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            </EmptyState>
          ) : (
            chords.slice(0, count).map((c) => (
              <section
                key={`${c.key}|${c.suffix}`}
                data-slot="chord-row"
                className="grid gap-4 border-b py-8 [contain-intrinsic-size:auto_260px] [content-visibility:auto] lg:gap-6"
              >
                <div>
                  <h2 data-slot="chord-name" className="leading-none">
                    {pretty(c.key)}
                    <span className="relative ml-0.5 text-xl">{pretty(suffixLabel(c.suffix))}</span>
                  </h2>
                  <p data-slot="chord-meta" className="text-sm">
                    {c.quality}
                    {c.extension !== "triad" && `, ${pretty(c.extension)}`}
                  </p>
                </div>
                <ul>
                  {c.positions.map((position, n) => (
                    <li key={n}>
                      <button
                        onClick={() => strum(positionMidi(position))}
                        aria-label={`Play ${c.name}, voicing ${n + 1}`}
                        data-slot="chord-card"
                        className="active:scale-[0.97]"
                      >
                        <ChordDiagram position={position} />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
          <div aria-hidden className="h-px" />
        </div>
      </main>
    </div>
  );
}
