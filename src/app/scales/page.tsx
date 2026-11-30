"use client";

import { Fragment, useMemo, useRef, useState } from "react";
import { FilterSelect } from "@/components/filter-select";
import { KeyGrid } from "@/components/key-grid";
import { Score } from "@/components/score";
import { SlidingPill } from "@/components/sliding-pill";
import { Transport } from "@/components/transport";
import { Slider } from "@/components/ui/slider";
import { useTransport } from "@/components/use-transport";
import { noteNames, pretty, type Root, ROOTS, SCALE_GROUPS, type ScaleShape, scaleKey, scaleTab } from "@/lib/music";
import { loadSong, timeline } from "@/lib/songs";
import { cn } from "@/lib/utils";

const STRINGS = "EADGBe";
const PER_BAR = 4;
// The tempo the scale is written at. The tempo slider plays it faster or slower: it is the one tempo control of the page.
const BPM = 120;

/** The scale as a song of quarter notes, so the score and the transport of the song page can show and play it. */
function scaleSong(root: Root, scale: ScaleShape) {
  const notes = scaleTab(root.key, scale).map((n) => `${STRINGS[n.string]}${n.fret}:4`);
  const bars = Array.from({ length: Math.ceil(notes.length / PER_BAR) }, (_, b) =>
    notes.slice(b * PER_BAR, (b + 1) * PER_BAR),
  );
  // Rests fill the last bar.
  const missing = PER_BAR - (bars.at(-1)?.length ?? PER_BAR);
  if (missing % 2) bars.at(-1)?.push("r:4");
  if (missing >= 2) bars.at(-1)?.push("r:8");
  return loadSong({
    slug: "scale",
    title: `${root.label} ${scale.name}`,
    artist: "Scale",
    bpm: BPM,
    key: scaleKey(root.key, scale),
    parts: [{ name: "Guitar", bars: bars.map((bar) => bar.join(" ")) }],
  });
}

export default function ScalesPage() {
  const [root, setRoot] = useState(ROOTS[0]);
  const [scale, setScale] = useState(SCALE_GROUPS[0].scales[0]);
  const [notation, setNotation] = useState(true);
  const head = useRef<HTMLDivElement>(null);
  const song = useMemo(() => scaleSong(root, scale), [root, scale]);
  const transport = useTransport(song);
  const { pos, total, state, pause, setPos } = transport;
  const { bars } = song.parts[0];
  const events = useMemo(() => timeline(bars), [bars]);
  const active = events.findLastIndex((e) => e.start <= pos);
  const rootLabel = pretty(root.label);
  // How fast the transport plays the scale, at a tempo.
  const rate = (tempo: number) => tempo / BPM;
  const bpm = Math.round(transport.speed * BPM);

  // A new key or scale is stopped, at its first note, with its name in view.
  const show = (change: () => void) => {
    pause();
    setPos(0);
    change();
    head.current?.scrollIntoView();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* The score and the pickers scroll as one. With room to spare, the pickers stand at the foot, over the playbar. */}
      <div data-slot="scroller" className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <main data-slot="page" className="px-(--margin) pt-8 pb-6">
          <div ref={head} className="flex scroll-mt-8 flex-wrap items-center gap-x-5 gap-y-3">
            <h1 data-slot="page-title" className="text-3xl font-semibold tracking-tight">
              {rootLabel} {scale.name}
            </h1>
            <ol className="flex flex-wrap gap-1.5" aria-label="Notes">
              {noteNames(song.key.replace(/m$/, ""), scale).map((n, i) => (
                <li
                  key={n}
                  data-slot="note-chip"
                  data-root={i === 0 || undefined}
                  className={cn(
                    "rounded-md px-2 py-0.5 font-medium",
                    i === 0 ? "bg-foreground text-background" : "bg-muted text-muted-foreground",
                  )}
                >
                  {n}
                </li>
              ))}
            </ol>
            {/* The tempo is at the top right of the score, where a printed score has its tempo mark. */}
            <div data-slot="tempo" className="ml-auto w-80 max-sm:w-full">
              <p className="text-center leading-none">
                <span className="text-2xl font-semibold tabular-nums">{bpm}</span>{" "}
                <span className="text-xs text-muted-foreground">BPM</span>
              </p>
              <Slider
                className="mt-1 text-foreground"
                min={60}
                max={300}
                step={1}
                value={bpm}
                label="Tempo"
                valueText={(v) => `${v} bpm`}
                onValueChange={(v) => {
                  transport.setSpeed(rate(v));
                }}
                onValueCommitted={(v) => transport.changeSpeed(rate(v))}
              />
            </div>
          </div>
          {/* On a phone two selects take the place of the pickers, so the score shows on the first screen. */}
          <div data-slot="pickers-compact" className="mt-4 grid grid-cols-2 gap-3 md:hidden">
            <FilterSelect
              label="Key"
              value={root.key}
              options={ROOTS.map((r) => ({ value: r.key, label: pretty(r.label) }))}
              onChange={(k) => show(() => setRoot(ROOTS.find((r) => r.key === k)!))}
            />
            <FilterSelect
              label="Scale"
              value={scale.name}
              options={SCALE_GROUPS.flatMap((g) => g.scales.map((x) => ({ value: x.name, label: x.name })))}
              onChange={(n) => show(() => setScale(SCALE_GROUPS.flatMap((g) => g.scales).find((x) => x.name === n)!))}
            />
          </div>
          <div data-slot="score-gap" className="h-6" />
          {/* Four quarter notes need less room than a bar of a song, so the whole scale fits one row on a wide screen. */}
          <Score
            song={song}
            bars={bars}
            notation={notation}
            active={active}
            follow={state === "playing"}
            onSeek={(i) => {
              // A click moves the playhead there and stops: Play starts from it.
              pause();
              setPos(events[i].start);
            }}
            barMin={120}
            tempo={false}
          />
        </main>

        <div
          data-slot="pickers"
          className="mt-auto grid shrink-0 gap-x-5 gap-y-3 border-t py-4 max-md:hidden md:grid-cols-[auto_minmax(0,1fr)] md:items-center"
        >
          <h2 data-slot="label" className="text-sm font-medium text-muted-foreground">
            Key
          </h2>
          <KeyGrid
            label="Key"
            value={root}
            onChange={(r) => show(() => setRoot(r))}
            options={ROOTS.map((r) => ({ value: r, label: pretty(r.label) }))}
            className="grid-cols-6 lg:grid-cols-12"
          />
          {/* One box for the three groups, so the highlight slides from group to group. */}
          <div className="relative grid gap-x-5 gap-y-3 md:col-span-2 md:grid-cols-subgrid md:items-center">
            <SlidingPill active={scale} className="rounded-lg bg-foreground" />
            {SCALE_GROUPS.map((g) => (
              <Fragment key={g.name}>
                <h2 data-slot="label" className="text-sm font-medium text-muted-foreground">
                  {g.name}
                </h2>
                <nav aria-label={g.name} className="justify-self-start">
                  <div data-slot="segmented" className="flex flex-wrap gap-1 rounded-xl bg-muted/50 p-1">
                    {g.scales.map((s) => (
                      <button
                        key={s.name}
                        onClick={() => show(() => setScale(s))}
                        aria-current={s === scale}
                        data-active={s === scale || undefined}
                        data-slot="segment"
                        className={cn(
                          "relative h-8 rounded-lg px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 hover:bg-foreground/8 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                          s === scale && "text-background hover:bg-transparent",
                        )}
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                </nav>
              </Fragment>
            ))}
          </div>
        </div>
      </div>

      <Transport
        transport={transport}
        label="Scale position"
        valueText={(v) => `Beat ${Math.floor(v / 4) + 1} of ${total / 4}`}
        notation={notation}
        onNotation={setNotation}
      />
    </div>
  );
}
