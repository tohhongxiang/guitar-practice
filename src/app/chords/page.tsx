"use client";

import { useState } from "react";
import { ChordDiagram, FingerLegend } from "@/components/chord-diagram";
import { FilterSelect } from "@/components/filter-select";
import { KeyGrid } from "@/components/key-grid";
import { Button } from "@/components/ui/button";
import { strum } from "@/lib/audio";
import { CHORDS, positionMidi, pretty, QUALITIES, ROOTS, suffixLabel } from "@/lib/music";

const ANY = { value: "any", label: "Any" };
const ANY_ROOT = { ...ANY, wide: true };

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
  const clearFilters = () => {
    setRoot("any");
    setQuality("any");
    setExtension("any");
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <aside className="space-y-6 border-b p-5 md:w-64 md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0">
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-muted-foreground">Root</h2>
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
          <p className="text-sm text-muted-foreground">{chords.length} chords</p>
          {filtered && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
        <div className="space-y-2 border-t pt-5">
          <h2 className="text-sm font-medium text-muted-foreground">Fingers</h2>
          <FingerLegend />
        </div>
      </aside>

      <main className="px-6 pt-8 pb-24 md:flex-1 md:overflow-y-auto md:px-10">
        <h1 className="text-3xl font-semibold tracking-tight">Chords</h1>
        <p className="mt-2 text-muted-foreground">Click a shape to hear it.</p>

        {chords.length === 0 ? (
          <div className="flex flex-col items-start gap-3 py-12">
            <p className="text-muted-foreground">No chords match these filters.</p>
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        ) : (
          chords.map((c) => (
            <section
              key={`${c.key}|${c.suffix}`}
              className="grid gap-4 border-b py-8 [contain-intrinsic-size:auto_260px] [content-visibility:auto] lg:grid-cols-[9rem_1fr] lg:gap-6"
            >
              <div>
                <h2 className="text-4xl leading-none font-semibold tracking-tight">
                  {pretty(c.key)}
                  <span className="relative -top-3 ml-0.5 text-xl font-medium">{pretty(suffixLabel(c.suffix))}</span>
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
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
      </main>
    </div>
  );
}
