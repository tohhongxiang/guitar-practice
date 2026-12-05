"use client";

import { EraserIcon } from "lucide-react";
import { useState } from "react";
import { cx, FRETS, FW, LABEL, Neck, NoteDot, NUT, SG, y } from "@/components/fretboard";
import { Fretboard } from "@/components/fretboard-frame";
import { strum } from "@/lib/audio";
import { detectChords, type Frets, fretsMidi, midiName, pretty, STRING_NAMES, TUNING } from "@/lib/music";
import { IconButton, PlayButton } from "@/components/ui/button";

export default function FinderPage() {
  const [frets, setFrets] = useState<Frets>(TUNING.map(() => null));
  // The cell under the mouse: it shows a faint copy of the note that a click places.
  const [hover, setHover] = useState<[number, number] | null>(null);
  // The cell that the Tab key reaches: the board is one stop, and the arrow keys move from cell to cell.
  const [cursor, setCursor] = useState<[number, number]>([0, 0]);
  const names = detectChords(frets);
  const root = names[0]?.match(/^[A-G]#?/)?.[0];
  const midis = fretsMidi(frets);

  const toggle = (s: number, f: number) => setFrets((fs) => fs.map((cur, i) => (i !== s ? cur : cur === f ? null : f)));

  return (
    <main data-slot="page" className="min-h-0 flex-1 overflow-y-auto">
      {/* The page uses the width of the sheet, so the neck is drawn as large as the sheet allows. */}
      <div className="flex min-h-full flex-col px-(--margin) pt-4 pb-2 md:pt-8 md:pb-10">
        <h1 data-slot="page-title">Chord finder</h1>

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
                data-cell={`${s}-${f}`}
                tabIndex={cursor[0] === s && cursor[1] === f ? 0 : -1}
                onFocus={() => setCursor([s, f])}
                aria-pressed={frets[s] === f}
                aria-describedby="board-keys"
                aria-label={`${name} string, ${f === 0 ? "open" : `fret ${f}`}`}
                // A browser draws its own ring on an SVG shape that a click focused: no ring. The keys get the ring of the design.
                className="outline-none focus-visible:fill-ring/20"
                onClick={() => toggle(s, f)}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHover([s, f])}
                onPointerLeave={() => setHover(null)}
                onKeyDown={(e) => {
                  // Up is the next higher string, as the board draws it.
                  const step = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key];
                  if (step) {
                    e.preventDefault();
                    e.currentTarget.ownerSVGElement
                      ?.querySelector<SVGElement>(`[data-cell="${s + step[0]}-${f + step[1]}"]`)
                      ?.focus();
                  } else if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggle(s, f);
                  }
                }}
              />
            )),
          )}
        </Fretboard>

        {/* The board is one stop of the Tab key: a screen reader says how to move in it. */}
        <p id="board-keys" className="sr-only">
          The arrow keys move from string to string and from fret to fret. Enter or Space places a note.
        </p>

        {/* A disabled button takes no pointer, so it shows no hover or press. The box around it shows the "not allowed" cursor. */}
        <div data-slot="finder-actions" className="flex items-center justify-center">
          <span className="inline-flex has-disabled:cursor-not-allowed">
            <PlayButton playing={false} disabled={midis.length === 0} onClick={() => strum(midis)} />
          </span>
          <span className="inline-flex has-disabled:cursor-not-allowed">
            <IconButton label="Clear" onClick={() => setFrets(TUNING.map(() => null))} disabled={midis.length === 0}>
              <EraserIcon />
            </IconButton>
          </span>
        </div>

        {/* The result fills the room left under the buttons. From a tablet up it keeps room for the tallest result, so a
            chord that shows does not move the page. A phone has no room to spare. */}
        <div
          data-slot="finder-result"
          data-empty={names.length === 0 || undefined}
          aria-live="polite"
          className="flex flex-1 flex-col items-center text-center md:min-h-64"
        >
          {names.length > 0 ? (
            <>
              <ChordSymbol name={names[0]} />
              {names.length > 1 && (
                <p className="mt-4 text-lg">
                  Also called{" "}
                  {names.slice(1).map((n, i) => (
                    <span key={n}>
                      {i > 0 && ", "}
                      <span className="text-ink">{pretty(n)}</span>
                    </span>
                  ))}
                </p>
              )}
            </>
          ) : (
            <>
              <p data-slot="chord-symbol" aria-hidden className="leading-none">
                ?
              </p>
              <p data-slot="finder-hint" className="text-lg">
                {midis.length === 0
                  ? "Click a string at a fret to place a note. Two notes or more name a chord."
                  : midis.length === 1
                    ? "Place at least two notes to name a chord."
                    : "These notes don't make a named chord."}
              </p>
            </>
          )}
          {midis.length > 0 && (
            <ol className="mt-5 flex flex-wrap gap-1" aria-label="Notes, lowest first">
              {midis.map((m, i) => (
                <li key={i} data-slot="note-chip" data-root={midiName(m) === root || undefined} className="text-sm">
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
    <h2 data-slot="chord-symbol" className="leading-none">
      {pretty(root)}
      <span className="relative ml-1 text-4xl md:text-5xl">{pretty(rest)}</span>
    </h2>
  );
}
