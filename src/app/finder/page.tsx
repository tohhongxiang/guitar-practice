"use client";

import { EraserIcon } from "lucide-react";
import { useState } from "react";
import { cx, FRETS, FW, LABEL, Neck, NoteDot, NUT, SG, y } from "@/components/fretboard";
import { Fretboard } from "@/components/fretboard-frame";
import { Button } from "@/components/ui/button";
import { strum } from "@/lib/audio";
import { detectChords, type Frets, fretsMidi, midiName, pretty, STRING_NAMES, TUNING } from "@/lib/music";
import { cn } from "@/lib/utils";
import { ICON_BUTTON, PlayButton } from "@/components/transport";

export default function FinderPage() {
  const [frets, setFrets] = useState<Frets>(TUNING.map(() => null));
  // The cell under the mouse: it shows a faint copy of the note that a click places.
  const [hover, setHover] = useState<[number, number] | null>(null);
  const names = detectChords(frets);
  const root = names[0]?.match(/^[A-G]#?/)?.[0];
  const midis = fretsMidi(frets);

  const toggle = (s: number, f: number) => setFrets((fs) => fs.map((cur, i) => (i !== s ? cur : cur === f ? null : f)));

  return (
    <main data-slot="page" className="min-h-0 flex-1 overflow-y-auto">
      {/* The page uses the width of the sheet, so the neck is drawn as large as the sheet allows. */}
      <div className="flex min-h-full flex-col px-(--margin) pt-4 pb-10 md:pt-8">
        <h1 data-slot="page-title" className="text-3xl font-semibold tracking-tight">
          Chord finder
        </h1>

        <Fretboard label="Fretboard">
          <Neck />
          {frets.map(
            (f, s) =>
              f === null && (
                <path
                  key={s}
                  d={`M${cx(0) - 5} ${y(s) - 5}l10 10m0 -10l-10 10`}
                  stroke="currentColor"
                  strokeWidth={2}
                  data-slot="mute-mark"
                  className="opacity-50"
                />
              ),
          )}
          {frets.map((f, s) => {
            if (f === null) return null;
            return (
              // Keyed by fret too, so a moved note pops in again.
              <g
                key={`${s}-${f}`}
                className="origin-center duration-150 ease-out [transform-box:fill-box] motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-90"
              >
                <NoteDot s={s} f={f} root={midiName(TUNING[s] + f) === root} />
              </g>
            );
          })}
          {hover && frets[hover[0]] !== hover[1] && (
            <g data-slot="ghost-note" className="pointer-events-none">
              <NoteDot s={hover[0]} f={hover[1]} />
            </g>
          )}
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
                className="cursor-pointer outline-none focus-visible:fill-ring/20"
                onClick={() => toggle(s, f)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHover([s, f])}
                onPointerLeave={() => setHover(null)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggle(s, f);
                  }
                }}
              />
            )),
          )}
        </Fretboard>

        {/* A disabled button takes no pointer, so it shows no hover or press. The box around it shows the "not allowed" cursor. */}
        <div data-slot="finder-actions" className="mt-6 flex items-center justify-center gap-3">
          <span className="inline-flex has-disabled:cursor-not-allowed">
            <PlayButton playing={false} disabled={midis.length === 0} onClick={() => strum(midis)} />
          </span>
          <span className="inline-flex has-disabled:cursor-not-allowed">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Clear"
              className={ICON_BUTTON}
              onClick={() => setFrets(TUNING.map(() => null))}
              disabled={midis.length === 0}
            >
              <EraserIcon />
            </Button>
          </span>
        </div>

        {/* The result keeps its size with no chord, so the page does not jump. It is centred in the space left under the buttons. */}
        <div
          data-slot="finder-result"
          data-empty={names.length === 0 || undefined}
          aria-live="polite"
          className="mt-8 flex min-h-64 flex-1 flex-col items-center justify-center text-center"
        >
          {names.length > 0 ? (
            <>
              <ChordSymbol name={names[0]} />
              {names.length > 1 && (
                <p className="mt-4 text-lg text-muted-foreground">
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
            <>
              <p
                data-slot="chord-symbol"
                aria-hidden
                className="text-7xl leading-none font-semibold text-muted-foreground/30 md:text-8xl"
              >
                ?
              </p>
              <p data-slot="finder-hint" className="mt-4 text-lg text-muted-foreground">
                {midis.length === 0
                  ? "Click a string at a fret to place a note. Two notes or more name a chord."
                  : midis.length === 1
                    ? "Place at least two notes to name a chord."
                    : "These notes don't make a named chord."}
              </p>
            </>
          )}
          {midis.length > 0 && (
            <ol className="mt-5 flex flex-wrap justify-center gap-1" aria-label="Notes, lowest first">
              {midis.map((m, i) => (
                <li
                  key={i}
                  data-slot="note-chip"
                  data-root={midiName(m) === root || undefined}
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
      </div>
    </main>
  );
}

function ChordSymbol({ name }: { name: string }) {
  const [, root, rest] = name.match(/^([A-G][#b]?)(.*)$/)!;
  return (
    <h2 data-slot="chord-symbol" className="text-7xl leading-none font-semibold tracking-tight md:text-8xl">
      {pretty(root)}
      <span className="relative -top-8 ml-1 text-4xl font-medium md:-top-10 md:text-5xl">{pretty(rest)}</span>
    </h2>
  );
}
