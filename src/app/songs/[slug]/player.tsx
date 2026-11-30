"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Score } from "@/components/score";
import { Transport } from "@/components/transport";
import { useTransport } from "@/components/use-transport";
import { barStarts, type Song, songVersion, tempoRange, timeline, versionsOf } from "@/lib/songs";
import { SongSearch } from "./song-search";

/** Links between a song's versions, the first being the default; nothing for a song with only one. */
export function VersionSwitch({ versions, current }: { versions: Song[]; current: Song }) {
  if (versions.length < 2) return null;
  return (
    <nav aria-label="Versions" data-slot="versions" className="mt-3 flex flex-wrap gap-1">
      {versions.map(({ slug, version }, i) => (
        <Link
          key={version}
          href={i ? `/songs/${slug}/${version}` : `/songs/${slug}`}
          aria-current={version === current.version ? "page" : undefined}
          className="rounded-md px-3 py-1 text-sm capitalize transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-[current=page]:bg-muted aria-[current=page]:font-semibold"
        >
          {version.replaceAll("-", " ")}
        </Link>
      ))}
    </nav>
  );
}

export function Player({ slug, version }: { slug: string; version?: string }) {
  const song = songVersion(slug, version);
  if (!song) throw new Error(`No song "${slug}"`);
  const transport = useTransport(song);
  const { pos, state, pause } = transport;
  // The shown part lives in the URL (?part=lead-2) so a reload keeps it.
  const slugs = song.parts.map((p) => p.name.toLowerCase().replaceAll(" ", "-"));
  const part = Math.max(0, slugs.indexOf(useSearchParams().get("part") ?? ""));
  const setPart = (i: number) =>
    window.history.replaceState(null, "", i ? `?${new URLSearchParams({ part: slugs[i] })}` : window.location.pathname);
  const [notation, setNotation] = useState(true);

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

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <main data-slot="page" className="min-h-0 flex-1 overflow-y-auto px-(--margin) pt-4 pb-10">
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
        <VersionSwitch versions={versionsOf(slug)} current={song} />
        <div data-slot="score-gap" className="h-8" />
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

      <Transport
        transport={transport}
        label="Song position"
        valueText={(v) => `Bar ${barAt(v)} of ${bars.length}`}
        part={part}
        notation={notation}
        onNotation={setNotation}
        onPart={setPart}
        speedMenu
      />
    </div>
  );
}
