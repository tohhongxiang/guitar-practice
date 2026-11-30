"use client";

import { EraserIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cx, FRETS, FW, HEIGHT, LABEL, Neck, NUT, SG, width, y } from "@/components/fretboard";
import { Button } from "@/components/ui/button";
import { strum } from "@/lib/audio";
import { detectChords, type Frets, fretsMidi, midiName, pretty, STRING_NAMES, TUNING } from "@/lib/music";
import { cn } from "@/lib/utils";
import { ICON_BUTTON, PlayButton } from "../songs/[slug]/controls";

const WIDTH = width();

export default function FinderPage() {
  const [frets, setFrets] = useState<Frets>(TUNING.map(() => null));
  // The cell under the mouse: it shows a faint copy of the note that a click places.
  const [hover, setHover] = useState<[number, number] | null>(null);
  const names = detectChords(frets);
  const root = names[0]?.match(/^[A-G]#?/)?.[0];
  const midis = fretsMidi(frets);

  // On a narrow screen the board scrolls sideways. The right edge fades while more frets are out of view.
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const checkMore = () => {
    const el = scroller.current;
    if (el) setMore(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  };
  useEffect(() => {
    checkMore();
    window.addEventListener("resize", checkMore);
    return () => window.removeEventListener("resize", checkMore);
  }, []);

  const toggle = (s: number, f: number) => setFrets((fs) => fs.map((cur, i) => (i !== s ? cur : cur === f ? null : f)));

  return (
    <main data-slot="page" className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-6 pt-10 pb-24">
        <h1 data-slot="page-title" className="text-3xl font-semibold tracking-tight">
          Chord finder
        </h1>

        <div data-slot="fretboard" className="mx-auto mt-8 flex w-fit max-w-full rounded-xl border bg-card p-4">
          {/* The string names stay in view while the board scrolls. */}
          <svg
            data-slot="string-labels"
            viewBox={`0 0 ${LABEL} ${HEIGHT}`}
            width={LABEL}
            height={HEIGHT}
            className="shrink-0 select-none"
            aria-hidden
          >
            {STRING_NAMES.map((name, s) => (
              <text
                key={s}
                data-slot="string-label"
                x={LABEL - 6}
                y={y(s) + 6}
                fontSize="17"
                fontWeight="700"
                textAnchor="end"
                className="fill-foreground"
              >
                {name}
              </text>
            ))}
          </svg>
          <div
            ref={scroller}
            onScroll={checkMore}
            data-slot="fretboard-scroller"
            data-more={more || undefined}
            className="min-w-0 flex-1 overflow-x-auto data-more:[mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)]"
          >
            <svg
              viewBox={`${LABEL} 0 ${WIDTH - LABEL} ${HEIGHT}`}
              width={WIDTH - LABEL}
              height={HEIGHT}
              className="block max-w-none select-none"
              aria-label="Fretboard"
            >
              <Neck />
              {frets.map(
                (f, s) =>
                  f === null && (
                    <path
                      key={s}
                      d={`M${cx(0) - 5} ${y(s) - 5}l10 10m0 -10l-10 10`}
                      stroke="currentColor"
                      strokeWidth={2}
                      className="opacity-50"
                    />
                  ),
              )}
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
                      r={12}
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
              {hover && frets[hover[0]] !== hover[1] && (
                <g data-slot="ghost-note" className="pointer-events-none opacity-35">
                  <circle
                    cx={cx(hover[1])}
                    cy={y(hover[0])}
                    r={12}
                    strokeWidth={2}
                    className="fill-card stroke-foreground"
                  />
                  <text
                    x={cx(hover[1])}
                    y={y(hover[0]) + 4.5}
                    fontSize="12.5"
                    fontWeight="700"
                    textAnchor="middle"
                    className="fill-foreground"
                  >
                    {pretty(midiName(TUNING[hover[0]] + hover[1]))}
                  </text>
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
            </svg>
          </div>
        </div>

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
