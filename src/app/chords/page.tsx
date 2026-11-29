"use client";

import { useEffect, useRef, useState } from "react";
import { SearchXIcon } from "lucide-react";
import { ChordDiagram, FingerLegend } from "@/components/chord-diagram";
import { EmptyState } from "@/components/empty-state";
import { FilterSelect } from "@/components/filter-select";
import { KeyGrid } from "@/components/key-grid";
import { Button } from "@/components/ui/button";
import { strum } from "@/lib/audio";
import { CHORDS, positionMidi, pretty, QUALITIES, ROOTS, suffixLabel } from "@/lib/music";

const ANY = { value: "any", label: "Any" };
const ANY_ROOT = { ...ANY, wide: true };
// Rows drawn at a time. All 529 at once freeze the page for half a second when a filter changes.
const BATCH = 24;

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

  // The first rows show at once. The next batch is drawn when a row near the end comes into view, or the end
  // itself does: a fast scroll can jump over that row between two frames, but it always stops at the end.
  const filter = `${root}|${quality}|${extension}`;
  const [batch, setBatch] = useState({ filter, count: BATCH });
  const count = batch.filter === filter ? batch.count : BATCH;
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (count >= chords.length) return;
    const rows = list.current?.querySelectorAll("[data-slot=chord-row]");
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setBatch({ filter, count: count + BATCH });
    });
    for (const el of [rows?.[count - 8], list.current?.lastElementChild]) if (el) io.observe(el);
    return () => io.disconnect();
  }, [count, filter, chords.length]);
  const clearFilters = () => {
    setRoot("any");
    setQuality("any");
    setExtension("any");
  };

  return (
    <div data-slot="split" className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <aside
        data-slot="sidebar"
        className="space-y-6 border-b p-5 max-md:order-2 md:w-64 md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0"
      >
        <div className="space-y-2">
          <h2 data-slot="label" className="text-sm font-medium text-muted-foreground">
            Root
          </h2>
          <KeyGrid
            label="Root"
            value={root}
            onChange={setRoot}
            options={[ANY_ROOT, ...ROOTS.map((r) => ({ value: r.key, label: pretty(r.label) }))]}
          />
        </div>
        {/* Side by side on a phone, so the chords start higher on the screen. */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-1 md:gap-6">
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
          <p data-slot="count" className="text-sm text-muted-foreground">
            {chords.length} chords
          </p>
          {filtered && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
        <div className="space-y-2 border-t pt-5">
          <h2 data-slot="label" className="text-sm font-medium text-muted-foreground">
            Fingers
          </h2>
          <FingerLegend />
        </div>
      </aside>

      {/* On a phone this box has no frame of its own (display: contents): its two parts go above and below the filters. */}
      <main data-slot="page" className="max-md:contents md:flex-1 md:overflow-y-auto md:px-10 md:pt-8 md:pb-24">
        <header data-slot="page-head" className="max-md:order-1 max-md:px-6 max-md:pt-8 max-md:pb-6">
          <h1 data-slot="page-title" className="text-3xl font-semibold tracking-tight">
            Chords
          </h1>
          <p data-slot="page-lede" className="mt-2 text-muted-foreground">
            Choose a shape to hear it.
          </p>
        </header>
        <div ref={list} data-slot="chord-list" className="max-md:order-3 max-md:px-6 max-md:pb-24">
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
                className="grid gap-4 border-b py-8 [contain-intrinsic-size:auto_260px] [content-visibility:auto] lg:grid-cols-[9rem_1fr] lg:gap-6"
              >
                <div>
                  <h2 data-slot="chord-name" className="text-4xl leading-none font-semibold tracking-tight">
                    {pretty(c.key)}
                    <span className="relative -top-3 ml-0.5 text-xl font-medium">{pretty(suffixLabel(c.suffix))}</span>
                  </h2>
                  <p data-slot="chord-meta" className="mt-2 text-sm text-muted-foreground">
                    {c.quality}
                    {c.extension !== "triad" && `, ${pretty(c.extension)}`}
                  </p>
                </div>
                <ul className="flex flex-wrap gap-x-4 gap-y-4">
                  {c.positions.map((position, n) => (
                    <li key={n}>
                      <button
                        onClick={() => strum(positionMidi(position))}
                        aria-label={`Play ${c.name}, voicing ${n + 1}`}
                        data-slot="chord-card"
                        className="rounded-xl p-1 transition-[background-color,scale] duration-150 ease-out hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97]"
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
