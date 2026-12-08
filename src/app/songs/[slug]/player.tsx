"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Score } from "@/components/score";
import { warmScore } from "@/components/score-engine";
import { FileMusicIcon, ListMusicIcon, MonitorPlayIcon, TextIcon } from "lucide-react";
import { Transport, type View } from "@/components/transport";
import { useTransport } from "@/components/use-transport";
import { VideoPanel } from "@/components/video-panel";
import type { VideoClock } from "@/components/youtube";
import type { SongCard } from "@/lib/song-cards";
import {
  barCount,
  barName,
  along,
  eventAt,
  feelOf,
  loadVersions,
  type Song,
  type SongFiles,
  tempoRange,
  timeline,
} from "@/lib/songs";
import { replaceQuery, useQuery } from "@/lib/query";
import { capital, counted } from "@/lib/utils";
import { videoTime } from "@/lib/video-sync";
import { SongSearch } from "./song-search";

if (typeof window !== "undefined") warmScore();

export function VersionSwitch({ versions, current }: { versions: Song[]; current: Song }) {
  if (versions.length < 2) return null;
  return (
    <nav aria-label="Versions" data-slot="versions" className="flex flex-wrap">
      {versions.map(({ slug, version }, i) => (
        <Link
          key={version}
          href={i ? `/songs/${slug}/${version}` : `/songs/${slug}`}
          aria-current={version === current.version ? "page" : undefined}
          className="text-sm capitalize transition-colors"
        >
          {version.replaceAll("-", " ")}
        </Link>
      ))}
    </nav>
  );
}

export function Player({ files, version, songs }: { files: SongFiles; version?: string; songs: SongCard[] }) {
  const versions = useMemo(() => loadVersions(files.slug, files.metadata, files.versions, files.words), [files]);
  const song = versions.find((s) => s.version === version) ?? versions[0];
  const [showVideo, setShowVideo] = useState(true);
  const [clock, setClock] = useState<VideoClock | null>(null);
  const [videoHeight, setVideoHeight] = useState(0);
  const video = song.video && showVideo ? clock : null;
  const transport = useTransport(song, undefined, video);
  const { state, pause, subscribe, getPos, playing } = transport;
  const slugs = song.parts.map((p) => p.name.toLowerCase().replaceAll(" ", "-"));
  const part = Math.max(0, slugs.indexOf(useQuery().get("part") ?? ""));
  const setPart = (i: number) => replaceQuery(new URLSearchParams(i ? { part: slugs[i] } : {}));
  const [notation, setNotation] = useState(true);
  const [tab, setTab] = useState(true);
  const [lyrics, setLyrics] = useState(false);
  const level = transport.volumes[part];
  useEffect(() => video?.setVolume(level), [video, level]);
  useEffect(() => {
    if (state !== "playing") return;
    document.documentElement.toggleAttribute("data-playing", true);
    return () => document.documentElement.removeAttribute("data-playing");
  }, [state]);
  useEffect(() => {
    if (!video || playing) return;
    const show = () => video.show(videoTime(song, getPos()));
    show();
    return subscribe(show);
  }, [video, playing, song, getPos, subscribe]);
  const toggleVideo = () => setShowVideo((on) => !on);

  const { bars, played } = song.parts[part];
  const sung = bars.some((b) => b.lyrics?.length);
  const views: View[] = [
    {
      label: "Notation",
      icon: FileMusicIcon,
      on: notation,
      shortcut: "N",
      disabled: notation && !tab,
      onToggle: () => setNotation((on) => !on),
    },
    {
      label: "Tab",
      icon: ListMusicIcon,
      on: tab,
      shortcut: "T",
      disabled: tab && !notation,
      onToggle: () => setTab((on) => !on),
    },
    ...(sung
      ? [{ label: "Lyrics", icon: TextIcon, on: lyrics, shortcut: "Y", onToggle: () => setLyrics((on) => !on) }]
      : []),
    ...(song.video
      ? [{ label: "Video", icon: MonitorPlayIcon, on: showVideo, shortcut: "V", onToggle: toggleVideo }]
      : []),
  ];
  const events = useMemo(() => timeline(played, feelOf(song)), [played, song]);
  const written = useMemo(() => timeline(bars), [bars]);
  const writtenIndexOfPlayed = useMemo(() => {
    const index = new Map(written.map((w, i) => [w.event, i]));
    return events.map((e) => index.get(e.event) ?? -1);
  }, [events, written]);
  const writtenOf = (k: number) => writtenIndexOfPlayed[k] ?? -1;
  const playingAt = (pos: number) => eventAt(events, pos);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div
        data-tagged={transport.section ? "section" : transport.loop ? "hint" : undefined}
        className="relative flex min-h-0 flex-1 flex-col [container-type:size]"
      >
        <main data-slot="page" data-page="song" className="min-h-0 flex-1 overflow-y-auto px-(--margin) pt-4 pb-10">
          <SongSearch slug={song.slug} songs={songs} />
          <h1 data-slot="page-title">{song.title}</h1>
          <p data-slot="page-lede">
            {song.artist}
            {song.source && (
              <>
                {" "}·{" "}
                {song.url ? (
                  <a href={song.url} target="_blank" rel="noreferrer" className="underline">
                    {song.source}
                  </a>
                ) : (
                  song.source
                )}
              </>
            )}
            <span data-slot="page-lede-numbers">
              <span> · </span>
              {`${tempoRange(song).replace(" ", "\u00a0").replace("\u2013", "\u2060\u2013\u2060")}${song.capo ? ` · Capo\u00a0${song.capo}` : ""} · ${counted(barCount(bars), "bar", "\u00a0")}`}
            </span>
          </p>
          <VersionSwitch versions={versions} current={song} />
          <div data-slot="score-gap" className="h-8" />
          <HydrateSeparately>
            <Score
              song={song}
              bars={bars}
              notation={notation}
              tab={tab}
              lyrics={lyrics}
              playhead={transport}
              noteAt={(pos) => writtenOf(playingAt(pos))}
              passed={(pos) => along(events, pos)}
              nextAt={(pos) => writtenOf(playingAt(pos) + 1)}
              follow={state === "playing"}
              section={transport.section}
              onSection={transport.setSection}
              onClear={transport.clearSection}
              onSeek={(i) => {
                const times = events.filter((e) => e.event === written[i]?.event).map((e) => e.start);
                if (!times.length) return;
                const pos = transport.getPos();
                pause();
                transport.setPos(times.reduce((a, b) => (Math.abs(b - pos) < Math.abs(a - pos) ? b : a)));
              }}
            />
          </HydrateSeparately>
          {videoHeight > 0 && (
            <div
              data-slot="video-room"
              aria-hidden
              style={{ height: `calc(${videoHeight}px - var(--spacing) * 4 + var(--video-lift, 0px))` }}
            />
          )}
        </main>
        {song.video && showVideo && (
          <VideoPanel
            id={song.video.id}
            playing={transport.playing}
            onToggle={() => (transport.playing ? pause() : transport.play())}
            onClock={setClock}
            onClose={toggleVideo}
            onHeight={setVideoHeight}
          />
        )}
      </div>

      <HydrateSeparately>
        <Transport
          transport={transport}
          label="Song position"
          valueText={(v) => `${capital(barName(bars, transport.barAt(v)))} of ${counted(barCount(bars), "bar")}`}
          part={part}
          views={views}
          onPart={setPart}
          speedMenu
          videoLoading={!!song.video && showVideo && !video && !playing}
        />
      </HydrateSeparately>
    </div>
  );
}

function HydrateSeparately({ children }: { children: React.ReactNode }) {
  return <Suspense>{children}</Suspense>;
}
