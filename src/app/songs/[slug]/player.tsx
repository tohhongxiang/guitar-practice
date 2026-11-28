"use client";

import { LoaderIcon, MetronomeIcon, MusicIcon, PauseIcon, PlayIcon, RotateCcwIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Score } from "@/components/score";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { setVolume } from "@/lib/audio";
import { BAR, SONGS, tempoRange, timeline, warp } from "@/lib/songs";
import { ICON_BUTTON, PartsMenu, SpeedMenu, Tip, VolumeControl } from "./controls";
import { useTransport } from "./use-transport";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function Player({ slug }: { slug: string }) {
  const song = SONGS.find((s) => s.slug === slug);
  if (!song) throw new Error(`No song "${slug}"`);
  const transport = useTransport(song);
  const { pos, total, count, state, playing, speed, sixteenth, start, pause } = transport;
  const [part, setPart] = useState(0);
  const [volumes, setVolumes] = useState(() => song.parts.map(() => 1));
  const [metronome, setMetronome] = useState(0);
  const [notation, setNotation] = useState(true);
  const wasPlaying = useRef(false);

  const bars = song.parts[part].bars;
  const events = useMemo(() => timeline(bars), [bars]);
  const active = events.findLastIndex((e) => e.start <= pos);
  const barAt = (p: number) => Math.min(bars.length, Math.floor(p / BAR) + 1);
  const changeVolume = (i: number, v: number) => setVolumes((vs) => vs.map((x, j) => (j === i ? v : x)));

  useEffect(() => volumes.forEach((v, i) => setVolume(v, i)), [volumes]);
  useEffect(() => setVolume(metronome, "metronome"), [metronome]);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <main className="min-h-0 flex-1 overflow-y-auto px-6 pt-8 pb-10 md:px-10">
        <h1 className="text-4xl font-bold tracking-tight">{song.title}</h1>
        <p className="mt-2 mb-8 text-muted-foreground">
          {song.artist}
          {song.source && (
            <>
              {" "}
              ·{" "}
              {song.url ? (
                <a
                  href={song.url}
                  target="_blank"
                  rel="noreferrer"
                  className="underline underline-offset-4 hover:text-foreground"
                >
                  {song.source}
                </a>
              ) : (
                song.source
              )}
            </>
          )}
          {` · ${tempoRange(song)}${song.capo ? ` · Capo ${song.capo}` : ""} · ${bars.length} bars`}
        </p>
        <Score
          song={song}
          bars={bars}
          notation={notation}
          active={active}
          follow={state === "playing"}
          onSeek={(i) => {
            const event = events.at(i);
            if (event) start(event.start);
          }}
        />
      </main>

      <footer className="@container shrink-0 border-t px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="grid gap-3 @5xl:grid-cols-[1fr_minmax(0,40rem)_1fr] @5xl:items-end">
          {song.parts.length > 1 && (
            <PartsMenu parts={song.parts} part={part} onPart={setPart} volumes={volumes} onVolume={changeVolume} />
          )}
          <div className="flex w-full flex-col gap-3 @5xl:col-start-2">
            <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
              <span className="w-9 text-right">{clock(warp(song, pos) * sixteenth)}</span>
              <Slider
                className="flex-1 text-foreground"
                min={0}
                max={total}
                step={1}
                value={pos}
                label="Song position"
                valueText={(v) => `Bar ${barAt(v)} of ${bars.length}`}
                onValueChange={(v) => {
                  if (playing) {
                    wasPlaying.current = true;
                    pause();
                  }
                  transport.setPos(v);
                }}
                onValueCommitted={(v) => {
                  if (wasPlaying.current) start(v);
                  wasPlaying.current = false;
                }}
              />
              <span className="w-9">-{clock((warp(song, total) - warp(song, pos)) * sixteenth)}</span>
            </div>

            <div className="grid grid-cols-[1fr_auto_1fr] items-center">
              <div className="flex items-center gap-3">
                <Tip label="Restart">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Restart"
                    className={ICON_BUTTON}
                    onClick={() => start(0)}
                  >
                    <RotateCcwIcon />
                  </Button>
                </Tip>

                <VolumeControl
                  label={song.parts[part].name}
                  value={volumes[part]}
                  onChange={(v) => changeVolume(part, v)}
                />
                <VolumeControl label="metronome" icon={MetronomeIcon} value={metronome} onChange={setMetronome} />
              </div>

              <Tip label={playing ? "Pause" : "Play (after a four-beat count-in)"}>
                <Button
                  aria-label={playing ? "Pause" : "Play"}
                  onClick={playing ? pause : () => start(pos >= total ? 0 : pos)}
                  className="size-12 rounded-full bg-primary text-primary-foreground hover:scale-105 hover:bg-primary active:scale-95 [&_svg:not([class*='size-'])]:size-5"
                >
                  {count ? (
                    <span className="text-lg font-bold tabular-nums">{count}</span>
                  ) : state === "loading" ? (
                    <LoaderIcon className="animate-spin" />
                  ) : playing ? (
                    <PauseIcon className="fill-current" />
                  ) : (
                    <PlayIcon className="translate-x-px fill-current" />
                  )}
                </Button>
              </Tip>

              <div className="flex items-center justify-end gap-3">
                <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">
                  Bar {barAt(pos)} of {bars.length}
                </span>
                <SpeedMenu speed={speed} onSlide={transport.setSpeed} onChange={transport.changeSpeed} />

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
        </div>
      </footer>
    </div>
  );
}
