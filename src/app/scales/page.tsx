"use client";

import { MetronomeIcon, MusicIcon, RepeatIcon, RotateCcwIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { KeyGrid } from "@/components/key-grid";
import { Score } from "@/components/score";
import { SlidingPill } from "@/components/sliding-pill";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { setVolume } from "@/lib/audio";
import { noteNames, pretty, type Root, ROOTS, SCALE_GROUPS, type ScaleShape, scaleKey, scaleTab } from "@/lib/music";
import { loadSong, timeline } from "@/lib/songs";
import { cn } from "@/lib/utils";
import { ICON_BUTTON, PlayButton, SeekBar, SpeedMenu, Tip, VolumeControl } from "../songs/[slug]/controls";
import { useTransport } from "../songs/[slug]/use-transport";

const STRINGS = "EADGBe";
const PER_BAR = 4;
// The tempo the scale is written at. The tempo slider and the speed menu play it faster or slower.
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
  const [loop, setLoop] = useState(false);
  const [bpm, setBpm] = useState(BPM);
  const [times, setTimes] = useState(1);
  const [level, setLevel] = useState(1);
  const [metronome, setMetronome] = useState(0);
  const [notation, setNotation] = useState(true);
  const head = useRef<HTMLDivElement>(null);
  const song = useMemo(() => scaleSong(root, scale), [root, scale]);
  const transport = useTransport(song, loop);
  const { pos, total, state, playing, sixteenth, start, pause, setPos } = transport;
  const { bars } = song.parts[0];
  const events = useMemo(() => timeline(bars), [bars]);
  const active = events.findLastIndex((e) => e.start <= pos);
  const rootLabel = pretty(root.label);
  // The tempo and the speed menu together set how fast the transport plays the scale.
  const rate = (tempo: number, speed: number) => (tempo / BPM) * speed;

  // A scale starts at once, without the count-in that a song has.
  const play = (from: number) => start(from, { countIn: false });
  // A new key or scale is stopped, at its first note, with its name in view.
  const show = (change: () => void) => {
    pause();
    setPos(0);
    change();
    head.current?.scrollIntoView();
  };

  useEffect(() => setVolume(level, 0), [level]);
  useEffect(() => setVolume(metronome, "metronome"), [metronome]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* On a phone the score and the pickers scroll as one. From md up the pickers stay under the score. */}
      <div className="flex min-h-0 flex-1 flex-col max-md:overflow-y-auto">
        <main className="px-6 pt-8 pb-6 md:min-h-0 md:flex-1 md:overflow-y-auto md:px-10">
          <div ref={head} className="flex scroll-mt-8 flex-wrap items-center gap-x-5 gap-y-3">
            <h1 className="text-3xl font-semibold tracking-tight">
              {rootLabel} {scale.name}
            </h1>
            <ol className="flex flex-wrap gap-1.5" aria-label="Notes">
              {noteNames(song.key.replace(/m$/, ""), scale).map((n, i) => (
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
            {/* The tempo is at the top right of the score, where a printed score has its tempo mark. */}
            <div className="ml-auto w-56 max-sm:w-full">
              <p className="text-center leading-none">
                <span className="text-2xl font-semibold tabular-nums">{bpm}</span>{" "}
                <span className="text-xs text-muted-foreground">BPM</span>
              </p>
              <Slider
                className="mt-1 text-foreground"
                min={60}
                max={180}
                step={1}
                value={bpm}
                label="Tempo"
                valueText={(v) => `${v} bpm`}
                onValueChange={(v) => {
                  setBpm(v);
                  transport.setSpeed(rate(v, times));
                }}
                onValueCommitted={(v) => transport.changeSpeed(rate(v, times))}
              />
            </div>
          </div>
          <div className="h-6" />
          {/* Four quarter notes need less room than a bar of a song, so the whole scale fits one row on a wide screen. */}
          <Score
            song={song}
            bars={bars}
            notation={notation}
            active={active}
            follow={state === "playing"}
            onSeek={(i) => play(events[i].start)}
            barMin={140}
            tempo={false}
          />
        </main>

        <div className="shrink-0 space-y-4 border-t px-6 py-4 md:max-h-[45dvh] md:overflow-y-auto md:px-10">
          {/* The groups have no names: each box holds one kind of choice. */}
          <KeyGrid
            label="Key"
            value={root}
            onChange={(r) => show(() => setRoot(r))}
            options={ROOTS.map((r) => ({ value: r, label: pretty(r.label) }))}
            className="grid-cols-6 lg:grid-cols-12"
          />
          <div className="relative flex flex-wrap gap-x-6 gap-y-4">
            <SlidingPill active={scale} className="rounded-lg bg-foreground" />
            {SCALE_GROUPS.map((g) => (
              <nav key={g.name} aria-label={g.name}>
                <div className="flex flex-wrap gap-1 rounded-xl bg-muted/50 p-1">
                  {g.scales.map((s) => (
                    <button
                      key={s.name}
                      onClick={() => show(() => setScale(s))}
                      aria-current={s === scale}
                      data-active={s === scale || undefined}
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
            ))}
          </div>
        </div>
      </div>

      <footer className="shrink-0 border-t px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex w-full max-w-[40rem] flex-col gap-3">
          <SeekBar
            pos={pos}
            total={total}
            label="Scale position"
            valueText={(v) => `Beat ${Math.floor(v / 4) + 1} of ${total / 4}`}
            elapsed={pos * sixteenth}
            remaining={(total - pos) * sixteenth}
            playing={playing}
            pause={pause}
            setPos={setPos}
            resume={play}
          />
          <div className="grid grid-cols-[1fr_auto_1fr] items-center">
            <div className="flex items-center gap-3">
              <Tip label="Restart">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Restart"
                  className={ICON_BUTTON}
                  onClick={() => play(0)}
                >
                  <RotateCcwIcon />
                </Button>
              </Tip>
              <VolumeControl label="Guitar" value={level} onChange={setLevel} />
              <VolumeControl label="metronome" icon={MetronomeIcon} value={metronome} onChange={setMetronome} />
            </div>
            <PlayButton
              playing={playing}
              loading={state === "loading"}
              onClick={playing ? pause : () => play(pos >= total ? 0 : pos)}
            />
            <div className="flex items-center justify-end gap-3">
              <Tip label={loop ? "Stop at the end" : "Loop"}>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Loop"
                  aria-pressed={loop}
                  className={ICON_BUTTON}
                  onClick={() => setLoop(!loop)}
                >
                  <RepeatIcon />
                </Button>
              </Tip>
              <SpeedMenu
                speed={times}
                onSlide={(x) => {
                  setTimes(x);
                  transport.setSpeed(rate(bpm, x));
                }}
                onChange={(x) => {
                  setTimes(x);
                  transport.changeSpeed(rate(bpm, x));
                }}
              />
              <Tip label={notation ? "Hide notation" : "Show notation"}>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Show notation"
                  aria-pressed={notation}
                  className={ICON_BUTTON}
                  onClick={() => setNotation(!notation)}
                >
                  <MusicIcon />
                </Button>
              </Tip>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
