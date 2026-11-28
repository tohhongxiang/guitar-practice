"use client";

import { PlayIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { strum } from "@/lib/audio";
import { detectChords, type Frets, fretsMidi, midiName, pretty, STRING_NAMES, TUNING } from "@/lib/music";
import { cn } from "@/lib/utils";

const FRETS = 15,
  LABEL = 58,
  NUT = LABEL + 48,
  FW = 50,
  TOP = 26,
  SG = 32;
const STRING_LABELS = ["Low E", "A", "D", "G", "B", "High e"];
const INLAYS = [3, 5, 7, 9, 15];
const y = (s: number) => TOP + (5 - s) * SG;
const cx = (f: number) => (f === 0 ? LABEL + 24 : NUT + (f - 0.5) * FW);
const WIDTH = NUT + FRETS * FW + 12,
  HEIGHT = y(0) + 40;

export default function FinderPage() {
  const [frets, setFrets] = useState<Frets>([null, 5, 7, 5, 6, 5]);
  const names = detectChords(frets);
  const root = names[0]?.match(/^[A-G]#?/)?.[0];
  const midis = fretsMidi(frets);

  const toggle = (s: number, f: number) => setFrets(frets.map((cur, i) => (i !== s ? cur : cur === f ? null : f)));

  return (
    <main className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-6xl px-6 pt-10 pb-24">
        <h1 className="text-3xl font-semibold tracking-tight">Chord finder</h1>
        <p className="mt-2 max-w-prose text-muted-foreground">
          Click the fretboard to place notes, one per string. Click a note again to mute that string.
        </p>

        <div className="mt-8 overflow-x-auto rounded-xl border bg-card p-4">
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="block w-full min-w-[820px] select-none"
            aria-label="Fretboard"
          >
            {INLAYS.map((f) => (
              <circle key={f} cx={cx(f)} cy={(y(2) + y(3)) / 2} r={5} className="fill-muted" />
            ))}
            {[y(1) + SG / 2, y(4) - SG / 2].map((cy) => (
              <circle key={cy} cx={cx(12)} cy={cy} r={5} className="fill-muted" />
            ))}
            {Array.from({ length: FRETS }, (_, i) => (
              <line
                key={i}
                x1={NUT + (i + 1) * FW}
                x2={NUT + (i + 1) * FW}
                y1={y(5)}
                y2={y(0)}
                stroke="var(--string)"
                strokeWidth={1.5}
              />
            ))}
            <line x1={NUT} x2={NUT} y1={y(5) - 1} y2={y(0) + 1} stroke="currentColor" strokeWidth={5} />
            {STRING_NAMES.map((name, s) => (
              <g key={s}>
                <text
                  x={LABEL - 4}
                  y={y(s) + 4.5}
                  fontSize="13"
                  fontWeight={s === 0 || s === 5 ? 600 : 400}
                  textAnchor="end"
                  className={s === 0 || s === 5 ? "fill-foreground" : "fill-muted-foreground"}
                >
                  {STRING_LABELS[s]}
                </text>
                <line x1={NUT} x2={WIDTH - 12} y1={y(s)} y2={y(s)} stroke="var(--string)" strokeWidth={2.6 - s * 0.3} />
                {frets[s] === null && (
                  <path
                    d={`M${cx(0) - 5} ${y(s) - 5}l10 10m0 -10l-10 10`}
                    stroke="currentColor"
                    strokeWidth={2}
                    className="opacity-50"
                  />
                )}
              </g>
            ))}
            {Array.from({ length: FRETS + 1 }, (_, f) => (
              <text
                key={f}
                x={cx(f)}
                y={HEIGHT - 8}
                fontSize="12"
                textAnchor="middle"
                className="fill-muted-foreground"
              >
                {f}
              </text>
            ))}
            {frets.map((f, s) => {
              if (f === null) return null;
              const note = midiName(TUNING[s] + f);
              const isRoot = note === root;
              return (
                // Keyed by fret too, so a moved note pops in again.
                <g
                  key={`${s}-${f}`}
                  className="origin-center duration-150 ease-out [transform-box:fill-box] motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-90"
                >
                  <circle
                    cx={cx(f)}
                    cy={y(s)}
                    r={13}
                    strokeWidth={2}
                    className={isRoot ? "fill-foreground stroke-foreground" : "fill-card stroke-foreground"}
                  />
                  <text
                    x={cx(f)}
                    y={y(s) + 4.5}
                    fontSize="12.5"
                    fontWeight="700"
                    textAnchor="middle"
                    className={isRoot ? "fill-background" : "fill-foreground"}
                  >
                    {pretty(note)}
                  </text>
                </g>
              );
            })}
            {STRING_NAMES.map((name, s) =>
              Array.from({ length: FRETS + 1 }, (_, f) => (
                <rect
                  key={`${s}-${f}`}
                  x={f === 0 ? LABEL : NUT + (f - 1) * FW}
                  y={y(s) - SG / 2}
                  width={f === 0 ? NUT - LABEL : FW}
                  height={SG}
                  fill="transparent"
                  role="button"
                  tabIndex={0}
                  aria-pressed={frets[s] === f}
                  aria-label={`${name} string, ${f === 0 ? "open" : `fret ${f}`}`}
                  className="cursor-pointer outline-none hover:fill-foreground/5 focus-visible:fill-ring/20"
                  onClick={() => toggle(s, f)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggle(s, f);
                    }
                  }}
                />
              )),
            )}
          </svg>
        </div>

        <div className="mt-8 flex flex-wrap items-start justify-between gap-6">
          <div aria-live="polite">
            {names.length > 0 ? (
              <>
                <ChordSymbol name={names[0]} />
                {names.length > 1 && (
                  <p className="mt-3 text-muted-foreground">
                    Also called{" "}
                    {names.slice(1).map((n, i) => (
                      <span key={n}>
                        {i > 0 && ", "}
                        <span className="font-medium text-foreground">{pretty(n)}</span>
                      </span>
                    ))}
                  </p>
                )}
              </>
            ) : (
              <p className="text-lg text-muted-foreground">
                {midis.length < 2
                  ? "Place at least two notes to name a chord."
                  : "These notes don't make a named chord."}
              </p>
            )}
            {midis.length > 0 && (
              <ol className="mt-4 flex flex-wrap gap-1" aria-label="Notes, lowest first">
                {midis.map((m, i) => (
                  <li
                    key={i}
                    className={cn(
                      "rounded-md px-2 py-0.5 text-sm font-medium",
                      midiName(m) === root ? "bg-foreground text-background" : "bg-muted text-muted-foreground",
                    )}
                  >
                    {pretty(midiName(m))}
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div className="flex gap-2">
            <Button size="lg" onClick={() => strum(midis)} disabled={midis.length === 0}>
              <PlayIcon /> Play
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => setFrets(TUNING.map(() => null))}
              disabled={midis.length === 0}
            >
              Clear
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}

function ChordSymbol({ name }: { name: string }) {
  const [, root, rest] = name.match(/^([A-G][#b]?)(.*)$/)!;
  return (
    <h2 className="text-6xl leading-none font-semibold tracking-tight">
      {pretty(root)}
      <span className="relative -top-6 ml-1 text-3xl font-medium">{pretty(rest)}</span>
    </h2>
  );
}
