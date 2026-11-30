"use client";

import { MetronomeIcon, MusicIcon, RepeatIcon, RotateCcwIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Score } from "@/components/score";
import { Button } from "@/components/ui/button";
import { setVolume } from "@/lib/audio";
import { cn } from "@/lib/utils";
import { barStarts, tempoRange, timeline, versionsOf, warp } from "@/lib/songs";
import {
  FoldButton,
  ICON_BUTTON,
  PartsMenu,
  PlayButton,
  SeekBar,
  SpeedMenu,
  Tip,
  VersionSwitch,
  useOpenControl,
  VolumeControl,
} from "./controls";
import { SongSearch } from "./song-search";
import { useTransport } from "./use-transport";

export function Player({ slug, version }: { slug: string; version?: string }) {
  const versions = versionsOf(slug);
  const song = version ? versions.find((s) => s.version === version) : versions[0];
  if (!song) throw new Error(`No song "${slug}"`);
  const [loop, setLoop] = useState(false);
  const transport = useTransport(song, loop);
  const { pos, total, count, state, playing, speed, sixteenth, start, pause } = transport;
  // The shown part lives in the URL (?part=lead-2) so a reload keeps it.
  const slugs = song.parts.map((p) => p.name.toLowerCase().replaceAll(" ", "-"));
  const part = Math.max(0, slugs.indexOf(useSearchParams().get("part") ?? ""));
  const setPart = (i: number) =>
    window.history.replaceState(null, "", i ? `?${new URLSearchParams({ part: slugs[i] })}` : window.location.pathname);
  const [volumes, setVolumes] = useState(() => song.parts.map(() => 1));
  const [metronome, setMetronome] = useState(0);
  const [notation, setNotation] = useState(true);
  const controls = useOpenControl();
  // On a phone the transport can fold to its seek bar and Play button.
  const [folded, setFolded] = useState(false);

  const { bars, played } = song.parts[part];
  const events = useMemo(() => timeline(played), [played]);
  // The score draws each printed event once; a repeat plays it again.
  const written = useMemo(() => timeline(bars), [bars]);
  const current = events.findLast((e) => e.start <= pos)?.event;
  const active = written.findIndex((w) => w.event === current);
  const starts = useMemo(() => barStarts(played), [played]);
  // The printed number of the bar playing at p.
  const barAt = (p: number) =>
    bars.indexOf(
      played[
        Math.min(
          played.length - 1,
          starts.findLastIndex((s) => s <= p),
        )
      ],
    ) + 1;
  const changeVolume = (i: number, v: number) => setVolumes((vs) => vs.map((x, j) => (j === i ? v : x)));

  useEffect(() => volumes.forEach((v, i) => setVolume(v, i)), [volumes]);
  useEffect(() => setVolume(metronome, "metronome"), [metronome]);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <main data-slot="page" className="min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-10 md:px-10">
        <SongSearch slug={song.slug} />
        <h1 data-slot="page-title" className="text-3xl font-semibold tracking-tight">
          {song.title}
        </h1>
        <p data-slot="page-lede" className="mt-2 text-muted-foreground">
          {song.artist}
          {song.source && (
            <>
              {" "}·{" "}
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
          {/* On a phone the numbers start a line of their own, so no line ends with a separator. */}
          <span data-slot="page-lede-numbers" className="max-sm:block">
            <span className="max-sm:hidden"> · </span>
            {`${tempoRange(song).replace(" ", "\u00a0").replace("\u2013", "\u2060\u2013\u2060")}${song.capo ? ` · Capo\u00a0${song.capo}` : ""} · ${bars.length}\u00a0bars`}
          </span>
        </p>
        <VersionSwitch versions={versions} current={song} />
        <div className="h-8" />
        <Score
          song={song}
          bars={bars}
          notation={notation}
          active={active}
          follow={state === "playing"}
          onSeek={(i) => {
            // A repeated event plays more than once: go to the time it plays nearest to now.
            const times = events.filter((e) => e.event === written[i]?.event).map((e) => e.start);
            // A click moves the playhead there and stops: Play starts from it.
            if (!times.length) return;
            pause();
            transport.setPos(times.reduce((a, b) => (Math.abs(b - pos) < Math.abs(a - pos) ? b : a)));
          }}
        />
      </main>

      <footer
        data-slot="transport"
        data-folded={folded || undefined}
        className="@container shrink-0 border-t px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] max-md:data-folded:pt-3 max-md:data-folded:pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="grid gap-3 @5xl:grid-cols-[1fr_minmax(0,40rem)_1fr] @5xl:items-end">
          {song.parts.length > 1 && (
            <PartsMenu
              parts={song.parts}
              part={part}
              onPart={setPart}
              volumes={volumes}
              onVolume={changeVolume}
              className={folded ? "max-md:hidden" : undefined}
            />
          )}
          <div className="flex w-full flex-col gap-3 @5xl:col-start-2">
            <div className="flex items-center gap-2">
              {folded && (
                <div className="md:hidden">
                  <PlayButton
                    playing={playing}
                    loading={state === "loading"}
                    count={count}
                    tip="Play (after a four-beat count-in)"
                    onClick={playing ? pause : () => start(pos >= total ? 0 : pos)}
                  />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <SeekBar
                  pos={pos}
                  total={total}
                  label="Song position"
                  valueText={(v) => `Bar ${barAt(v)} of ${bars.length}`}
                  elapsed={warp(song, pos) * sixteenth}
                  remaining={(warp(song, total) - warp(song, pos)) * sixteenth}
                  playing={playing}
                  pause={pause}
                  setPos={transport.setPos}
                  resume={(v) => start(v)}
                />
              </div>
              <FoldButton folded={folded} onClick={() => setFolded(!folded)} />
            </div>

            <div
              className={cn(
                "grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center",
                folded && "max-md:hidden",
              )}
            >
              <div {...controls.row} className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Restart"
                  data-caption="Restart"
                  className={ICON_BUTTON}
                  {...controls.plain}
                  onClick={() => {
                    // Back to the start, stopped: Play starts it.
                    pause();
                    transport.setPos(0);
                  }}
                >
                  <RotateCcwIcon />
                </Button>

                <VolumeControl
                  label={song.parts[part].name}
                  value={volumes[part]}
                  onChange={(v) => changeVolume(part, v)}
                  caption="Guitar"
                  {...controls.control("volume")}
                />
                <VolumeControl
                  label="Click"
                  icon={MetronomeIcon}
                  value={metronome}
                  onChange={setMetronome}
                  caption="Click"
                  {...controls.control("metronome")}
                />
              </div>

              <PlayButton
                playing={playing}
                loading={state === "loading"}
                count={count}
                tip="Play (after a four-beat count-in)"
                onClick={
                  playing
                    ? pause
                    : () => {
                        start(pos >= total ? 0 : pos);
                        // On a phone the music needs the room: the transport folds. Its chevron opens it again.
                        if (matchMedia("(max-width: 47.99rem)").matches) setFolded(true);
                      }
                }
              />

              <div className="flex items-center justify-end gap-3">
                <Tip label={loop ? "Stop at the end" : undefined}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Loop"
                    data-caption="Loop"
                    aria-pressed={loop}
                    className={ICON_BUTTON}
                    onClick={() => setLoop(!loop)}
                  >
                    <RepeatIcon />
                  </Button>
                </Tip>
                <SpeedMenu speed={speed} onSlide={transport.setSpeed} onChange={transport.changeSpeed} />

                <Tip label={notation ? "Hide notation" : "Show notation"}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Show notation"
                    data-caption="Notes"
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
