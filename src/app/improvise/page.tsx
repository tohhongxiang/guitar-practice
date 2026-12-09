"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ScaleBoard } from "@/components/scale-board";
import { Transport } from "@/components/transport";
import { IconButton } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Tip } from "@/components/ui/tooltip";
import { useHotkeys } from "@/components/use-hotkeys";
import { usePosition, useTransport } from "@/components/use-transport";
import {
  backingRuns,
  backingSong,
  barLength,
  LOOPS,
  METERS,
  type Meter,
  PROGRESSIONS,
  progressionChords,
  progressionLabel,
} from "@/lib/improvise";
import { pretty, ROOT_OPTIONS, ROOTS, type Root, SCALE_GROUPS, type ScaleShape } from "@/lib/music";
import { replaceQuery } from "@/lib/query";
import { slug } from "@/lib/utils";

const SCALES = SCALE_GROUPS[1].scales;
const SCALE_OPTIONS = SCALES.map((s) => ({ value: s.name, label: s.name }));
const METER_OPTIONS = METERS.map((m) => ({ value: m, label: m }));
const LOOP_OPTIONS = LOOPS.map((n) => ({ value: `${n}`, label: `${n}` }));
const DEFAULTS = {
  root: ROOTS[0],
  scale: SCALES.find((s) => s.tonal === "minor pentatonic")!,
  progression: PROGRESSIONS[0].value,
  meter: METERS[0],
  loops: 8,
};
type Settings = { root: Root; scale: ScaleShape; progression: string; meter: Meter; loops: number };

function plan({ root, scale, progression, meter, loops }: Settings) {
  const chords = progressionChords(root, scale, progression);
  const perRun = loops * chords.length;
  return { chords, perRun, runs: backingRuns(root, scale), runLength: perRun * barLength(meter) };
}

function fromQuery(params: URLSearchParams): Settings {
  const meter = METERS.find((m) => m === params.get("time"));
  const loops = LOOPS.find((n) => `${n}` === params.get("loops"));
  return {
    root: ROOTS.find((r) => r.key === params.get("key")) ?? DEFAULTS.root,
    scale: SCALES.find((s) => slug(s.name) === params.get("scale")) ?? DEFAULTS.scale,
    progression: PROGRESSIONS.find((p) => p.value === params.get("progression"))?.value ?? DEFAULTS.progression,
    meter: meter ?? DEFAULTS.meter,
    loops: loops ?? DEFAULTS.loops,
  };
}

function Field({ label, ...props }: { label: React.ReactNode } & React.ComponentProps<typeof Select>) {
  return (
    <label data-slot="field" className="flex flex-col gap-2">
      <span>{label}</span>
      <Select className="w-full" {...props} />
    </label>
  );
}

export default function ImprovisePage() {
  const params = useSearchParams();
  const [settings, setSettings] = useState(() => fromQuery(params));
  const { root, scale, progression, meter, loops } = settings;
  useEffect(() => {
    const next = new URLSearchParams(window.location.search);
    for (const [name, value, first] of [
      ["key", root.key, root === DEFAULTS.root],
      ["scale", slug(scale.name), scale === DEFAULTS.scale],
      ["progression", progression, progression === DEFAULTS.progression],
      ["time", meter, meter === DEFAULTS.meter],
      ["loops", `${loops}`, loops === DEFAULTS.loops],
    ] as const)
      if (first) next.delete(name);
      else next.set(name, value);
    replaceQuery(next);
  }, [root, scale, progression, meter, loops]);

  const song = useMemo(
    () => backingSong(root, scale, progression, meter, loops),
    [root, scale, progression, meter, loops],
  );
  const transport = useTransport(song, undefined, undefined, { loop: true, metronome: 1 });
  const { chords, perRun, runs, runLength } = plan(settings);
  const bar = usePosition(transport, (p) => Math.floor(p / barLength(meter) + 1e-6));
  const run = Math.floor(bar / perRun) % runs.length;
  const inRun = bar % perRun;
  const chord = inRun % chords.length;
  const last = inRun === perRun - 1;
  const next = (run + 1) % runs.length;

  const goTo = (at: number) => (transport.playing ? transport.start(at, { countIn: false }) : transport.setPos(at));
  const step = (by: number) => goTo(((run + by + runs.length) % runs.length) * runLength);
  useHotkeys({ "[": () => step(-1), "]": () => step(1) });

  const change = (patch: Partial<Settings>) => {
    const changed = { ...settings, ...patch };
    const after = plan(changed);
    transport.pause();
    transport.setPos(Math.max(0, after.runs.indexOf(runs[run])) * after.runLength);
    setSettings(changed);
  };

  const position = (i: number) => `Position ${runs[i] + 1}`;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <main data-slot="page" data-page="improvise" className="flex min-h-0 flex-1 flex-col">
        <div data-slot="scale-head" className="shrink-0 px-(--margin) pt-4 pb-2">
          <div data-slot="improvise-head" className="flex flex-wrap items-end gap-x-8 gap-y-4">
            <h1 data-slot="page-title" className="max-w-full">
              <span data-slot="title-picker" className="inline-flex max-w-full border">
                <Select
                  aria-label="Key"
                  data-field="key"
                  options={ROOT_OPTIONS}
                  value={root.key}
                  onChange={(k) => change({ root: ROOTS.find((r) => r.key === k)! })}
                  inTitle
                />{" "}
                <Select
                  aria-label="Scale"
                  data-field="scale"
                  options={SCALE_OPTIONS}
                  value={scale.name}
                  onChange={(n) => change({ scale: SCALES.find((s) => s.name === n)! })}
                  inTitle
                />
              </span>
            </h1>
            <div data-slot="improvise-settings" className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3">
              <Field
                label="Progression"
                options={PROGRESSIONS.map((p) => ({ value: p.value, label: progressionLabel(root, scale, p.value) }))}
                value={progression}
                onChange={(p) => change({ progression: p })}
              />
              <Field
                label="Time"
                options={METER_OPTIONS}
                value={meter}
                onChange={(m) => change({ meter: m as Meter })}
              />
              <Field
                label={
                  <>
                    Loops<span className="max-md:sr-only"> per position</span>
                  </>
                }
                options={LOOP_OPTIONS}
                value={`${loops}`}
                onChange={(n) => change({ loops: Number(n) })}
              />
            </div>
          </div>
        </div>
        <div data-slot="scroller" className="flex min-h-0 flex-1 flex-col overflow-y-auto px-(--margin) pb-2">
          <section data-slot="jam" aria-label="Now playing" className="grid items-end gap-x-6 gap-y-3">
            <p data-slot="jam-chord">{pretty(chords[chord])}</p>
            <ol data-slot="jam-chords" aria-label="Progression">
              {chords.map((c, i) => (
                <li key={i} data-slot="jam-step" aria-current={i === chord || undefined}>
                  {pretty(c)}
                </li>
              ))}
            </ol>
            <div data-slot="jam-position" className="flex items-center gap-2">
              <Tip label="Previous position ([)">
                <IconButton label="Previous position" aria-keyshortcuts="[" onClick={() => step(-1)}>
                  <ChevronLeftIcon />
                </IconButton>
              </Tip>
              <p>
                <strong aria-live="polite">{position(run)}</strong>
                <span>
                  Loop {Math.floor(inRun / chords.length) + 1} of {loops}
                </span>
                <span data-slot="jam-next" data-soon={last || undefined}>
                  {last ? `${position(next)} in 1 bar` : `Next: ${position(next)}`}
                </span>
              </p>
              <Tip label="Next position (])">
                <IconButton label="Next position" aria-keyshortcuts="]" onClick={() => step(1)}>
                  <ChevronRightIcon />
                </IconButton>
              </Tip>
            </div>
          </section>
          <ScaleBoard
            root={root}
            scale={scale}
            runs={runs}
            current={run}
            next={last ? runs[next] : undefined}
            follow={transport.playing}
            label={`The ${pretty(root.label)} ${scale.name} scale, ${position(run).toLowerCase()}, on the fretboard. The roots are solid.`}
          />
        </div>
      </main>

      <Transport transport={transport} speedMenu={{ bpm: song.bpm }} endless />
    </div>
  );
}
