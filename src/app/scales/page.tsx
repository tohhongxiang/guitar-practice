"use client";

import { PlayIcon, SquareIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { KeyGrid } from "@/components/key-grid";
import { TabStaff } from "@/components/tab-staff";
import { Button } from "@/components/ui/button";
import { play, stopAll } from "@/lib/audio";
import { noteNames, pretty, ROOTS, SCALE_GROUPS, scaleTab, TUNING } from "@/lib/music";
import { cn } from "@/lib/utils";

const BEAT = 0.5;

export default function ScalesPage() {
  const [root, setRoot] = useState(ROOTS[0]);
  const [scale, setScale] = useState(SCALE_GROUPS[0].scales[0]);
  const [active, setActive] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const timers = useRef<number[]>([]);

  const rootLabel = pretty(root.label);
  const notes = noteNames(root.key, scale);
  const tab = scaleTab(root.key, scale);
  const playing = loading || active !== null;

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stopAll();
    setActive(null);
    setLoading(false);
  };
  useEffect(() => () => stop(), []);

  const start = async () => {
    stop();
    setLoading(true);
    let t0: number | null;
    try {
      t0 = await play(
        tab.map((n) => TUNING[n.string] + n.fret),
        BEAT,
        BEAT * 1.1,
      );
    } catch {
      return stop();
    }
    if (t0 === null) return;
    setLoading(false);
    setActive(0);
    for (let i = 1; i < tab.length; i++) timers.current.push(window.setTimeout(() => setActive(i), i * BEAT * 1000));
    timers.current.push(window.setTimeout(() => setActive(null), tab.length * BEAT * 1000));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <aside className="space-y-6 border-b p-5 md:w-64 md:shrink-0 md:overflow-y-auto md:border-r md:border-b-0">
        <div className="space-y-2">
          <h2 className="text-sm font-medium">Key</h2>
          <KeyGrid
            label="Key"
            value={root}
            onChange={(r) => {
              stop();
              setRoot(r);
            }}
            options={ROOTS.map((r) => ({ value: r, label: pretty(r.label) }))}
          />
        </div>
        {SCALE_GROUPS.map((g) => (
          <nav key={g.name} aria-label={g.name} className="space-y-1">
            <h2 className="px-2 pb-1 text-sm font-medium text-muted-foreground">{g.name}</h2>
            {g.scales.map((s) => (
              <button
                key={s.name}
                onClick={() => {
                  stop();
                  setScale(s);
                }}
                aria-current={s === scale}
                className={cn(
                  "block w-full rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                  s === scale && "bg-muted font-semibold",
                )}
              >
                {s.name}
              </button>
            ))}
          </nav>
        ))}
      </aside>

      <main className="px-6 pt-8 pb-24 md:flex-1 md:overflow-y-auto md:px-10">
        <h1 className="text-4xl font-bold tracking-tight">
          {rootLabel} {scale.name}
        </h1>
        <ol className="mt-4 flex flex-wrap gap-1.5" aria-label="Notes">
          {notes.map((n, i) => (
            <li
              key={n}
              className={cn(
                "rounded-md px-2 py-0.5 font-medium",
                i === 0 ? "bg-foreground text-background" : "bg-muted text-muted-foreground",
              )}
            >
              {n}
            </li>
          ))}
        </ol>

        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Button size="lg" onClick={playing ? stop : start}>
            {playing ? <SquareIcon /> : <PlayIcon />}
            {playing ? "Stop" : "Play scale"}
          </Button>
          <p className="text-sm text-muted-foreground">
            Up two octaves from the root on the low E string, then back down. Filled numbers are the root.
          </p>
        </div>

        <div className="mt-6">
          <TabStaff notes={tab} active={active} label={`${rootLabel} ${scale.name} tab`} />
        </div>
      </main>
    </div>
  );
}
