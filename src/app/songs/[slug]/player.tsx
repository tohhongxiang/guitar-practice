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

// A song page always shows a score: the worker that draws it starts as the page loads, not when the page is ready.
if (typeof window !== "undefined") warmScore();

/** Links between a song's versions, the first being the default; nothing for a song with only one. */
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

/** The page of one version of a song: its files, loaded here, and the cards of every song to search. */
export function Player({ files, version, songs }: { files: SongFiles; version?: string; songs: SongCard[] }) {
  const versions = useMemo(() => loadVersions(files.slug, files.metadata, files.versions, files.words), [files]);
  const song = versions.find((s) => s.version === version) ?? versions[0];
  // With the video open, it plays in place of the guitar, and the playbar follows it.
  const [showVideo, setShowVideo] = useState(true);
  const [clock, setClock] = useState<VideoClock | null>(null);
  const [videoHeight, setVideoHeight] = useState(0);
  const video = song.video && showVideo ? clock : null;
  const transport = useTransport(song, undefined, video);
  const { state, pause, subscribe, getPos, playing } = transport;
  // The shown part lives in the URL (?part=lead-2) so a reload keeps it.
  const slugs = song.parts.map((p) => p.name.toLowerCase().replaceAll(" ", "-"));
  const part = Math.max(0, slugs.indexOf(useQuery().get("part") ?? ""));
  const setPart = (i: number) => replaceQuery(new URLSearchParams(i ? { part: slugs[i] } : {}));
  // What the page shows. The score needs one of the notation and the tab: the last of the two cannot be hidden.
  const [notation, setNotation] = useState(true);
  const [tab, setTab] = useState(true);
  const [lyrics, setLyrics] = useState(false);
  // The video plays at the volume of the part on show.
  const level = transport.volumes[part];
  useEffect(() => video?.setVolume(level), [video, level]);
  // While the song plays, a small screen gives the running head's room to the score (phone.css).
  useEffect(() => {
    if (state !== "playing") return;
    document.documentElement.toggleAttribute("data-playing", true);
    return () => document.documentElement.removeAttribute("data-playing");
  }, [state]);
  // A stopped video shows the frame at the playhead.
  useEffect(() => {
    if (!video || playing) return;
    const show = () => video.show(videoTime(song, getPos()));
    show();
    return subscribe(show);
  }, [video, playing, song, getPos, subscribe]);
  /** Opens or closes the video. What plays goes on: the guitar stops when the video is ready, or plays from where the
   * video closed. */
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
  // Where each event plays, as it sounds: a swung off-beat is late.
  const events = useMemo(() => timeline(played, feelOf(song)), [played, song]);
  // The score draws each printed event once; a repeat plays it again.
  const written = useMemo(() => timeline(bars), [bars]);
  // The printed event of each played one. The playhead asks on each frame: no search of the song then.
  const printed = useMemo(() => {
    const index = new Map(written.map((w, i) => [w.event, i]));
    return events.map((e) => index.get(e.event) ?? -1);
  }, [events, written]);
  const writtenOf = (k: number) => printed[k] ?? -1;
  const playingAt = (pos: number) => eventAt(events, pos);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {/* A size container: the video takes no more width than the height of the score's scroller leaves it. */}
      <div
        // What stands over the right end of the playbar (transport.css): the tag of a section, or on a touch screen
        // the hint of Loop. The video stands above it (songs.css).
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
            {/* Under a wide sheet the design puts the numbers on a line of their own, without the separator before them. */}
            <span data-slot="page-lede-numbers">
              <span> · </span>
              {`${tempoRange(song).replace(" ", "\u00a0").replace("\u2013", "\u2060\u2013\u2060")}${song.capo ? ` · Capo\u00a0${song.capo}` : ""} · ${counted(barCount(bars), "bar", "\u00a0")}`}
            </span>
          </p>
          <VersionSwitch versions={versions} current={song} />
          <div data-slot="score-gap" className="h-8" />
          {/* The score and the playbar are each a part that React makes live on its own: a part at a time, with room
              for a tap between two, not the whole page in one go. */}
          <Suspense>
            <Score
              song={song}
              bars={bars}
              notation={notation}
              tab={tab}
              lyrics={lyrics}
              playhead={transport}
              // The printed note that plays at a position. Only the score follows it: the page does not render again at
              // each note.
              noteAt={(pos) => writtenOf(playingAt(pos))}
              passed={(pos) => along(events, pos)}
              nextAt={(pos) => writtenOf(playingAt(pos) + 1)}
              follow={state === "playing"}
              section={transport.section}
              onSection={transport.setSection}
              onClear={transport.clearSection}
              onSeek={(i) => {
                // A repeated event plays more than once: go to the time it plays nearest to now.
                const times = events.filter((e) => e.event === written[i]?.event).map((e) => e.start);
                // A click moves the playhead there and stops: Play starts from it.
                if (!times.length) return;
                const pos = transport.getPos();
                pause();
                transport.setPos(times.reduce((a, b) => (Math.abs(b - pos) < Math.abs(a - pos) ? b : a)));
              }}
            />
          </Suspense>
          {/* Room at the end for the video over the corner, as tall as it is with its offset and a gap, less the pb-10
              under it: the last row scrolls clear of it. Content, not padding, so the scroller keeps its own height. */}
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

      <Suspense>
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
      </Suspense>
    </div>
  );
}
