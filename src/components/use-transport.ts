import { useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import {
  audioTime,
  type Click,
  heardTime,
  playClicks,
  playHits,
  preload,
  resumeAudio,
  setVolume,
  stopAll,
  stopClicks,
} from "@/lib/audio";
import {
  barStarts,
  barIndexAt,
  clicksFrom,
  type CountIn,
  countIn as countInBefore,
  type Section,
  type Song,
  schedule,
  secondsPerSixteenth,
  sectionSpan,
  songMidis,
  tempoScale,
  unwarp,
  warp,
} from "@/lib/songs";
import { whenIdle } from "@/lib/utils";
import { songPos, videoTime } from "@/lib/video-sync";
import type { VideoClock } from "./youtube";

type Clock = {
  startsAt: number | null;
  from: number;
  sixteenth: number;
  count: CountIn | null;
  videoClock?: VideoClock;
  clicks?: { beats: Click[]; rate: number };
};
type Anchor = { audioAt: number; videoAt: number; rate: number; lastVideoTime: number };
const reached = (k: Anchor | null) => (k ? k.videoAt + (audioTime() - k.audioAt) * k.rate : -Infinity);
type Channel = number | "metronome";

const positionAt = (song: Song, c: Clock, time = audioTime) => {
  if (c.startsAt === null) return c.from;
  if (c.videoClock) return songPos(song, c.videoClock.time());
  const passed = (time() - c.startsAt) / c.sixteenth;
  return passed < 0 ? c.from + passed / tempoScale(song, c.from) : unwarp(song, warp(song, c.from) + passed);
};

const carryOn = (count: CountIn, from: number, end = Infinity) => {
  const until = Math.min(count.until, end);
  return { from, until, beats: count.beats.filter((b) => b.at >= from - 1e-6 && b.at < until - 1e-6) };
};

const VIDEO_LEAD = 0.25;
const DRIFT = 0.05;

const lengthOf = (song: Song) => barStarts(song.parts[0].played).at(-1) ?? 0;

function listeners() {
  const all = new Set<() => void>();
  return {
    notify: () => {
      for (const l of all) l();
    },
    subscribe: (l: () => void): (() => void) => {
      all.add(l);
      return () => all.delete(l);
    },
  };
}

function playhead() {
  let pos = 0;
  let lead: number | null = null;
  let count: number | null = null;
  const moves = listeners();
  const beats = listeners();
  return {
    getPos: () => pos,
    getLead: () => lead,
    getCount: () => count,
    setPos: (p: number, l: number | null = null) => {
      if (p === pos && l === lead) return;
      pos = p;
      lead = l;
      moves.notify();
    },
    setCount: (n: number | null) => {
      if (n === count) return;
      count = n;
      beats.notify();
    },
    subscribe: moves.subscribe,
    subscribeCount: beats.subscribe,
  };
}

export type Playhead = Pick<TransportControls, "getPos" | "getLead" | "subscribe">;

function useStore<T>(subscribe: (onChange: () => void) => () => void, read: () => T) {
  const [, update] = useReducer((n: number) => n + 1, 0);
  const value = read();
  const onChange = useEffectEvent(() => {
    if (read() !== value) update();
  });
  useEffect(() => subscribe(onChange), [subscribe]);
  return value;
}

export const usePosition = (
  { getPos, getLead, subscribe }: Playhead,
  select: (pos: number, lead: number | null) => number,
) => useStore(subscribe, () => select(getPos(), getLead()));

export const useCount = ({ getCount, subscribeCount }: Pick<TransportControls, "getCount" | "subscribeCount">) =>
  useStore(subscribeCount, getCount);

export function useTransport(
  written: Song,
  looped?: Song,
  video?: VideoClock | null,
  initial: { loop?: boolean; metronome?: number } = {},
) {
  const [songLoop, setSongLoop] = useState(initial.loop ?? false);
  const [marked, setMarked] = useState<{ song: Song; section: Section; loop: boolean } | null>(null);
  const mine = marked?.song === written ? marked : null;
  const section = mine?.section ?? null;
  const loop = mine ? mine.loop : songLoop;
  const arranged = (section: Section | null, songLoop: boolean) => {
    const song = songLoop && looped ? looped : written;
    return { song, span: section && sectionSpan(song.parts[0], section) };
  };
  const { song, span } = arranged(section, songLoop);
  const [speed, setSpeed] = useState(1);
  const [volumes, setVolumes] = useState(() => song.parts.map(() => 1));
  const [metronome, setMetronome] = useState(initial.metronome ?? 0);
  const audible = useRef(new Map<Channel, number>());
  const [{ getPos, getLead, getCount, setPos, setCount, subscribe, subscribeCount }] = useState(playhead);
  const [state, setState] = useState<"paused" | "loading" | "playing">("paused");
  const clock = useRef<Clock | null>(null);
  const total = lengthOf(song);
  const playing = state !== "paused";
  const origin = span?.start ?? 0;

  const now = (time = audioTime) =>
    clock.current ? Math.max(clock.current.from, positionAt(song, clock.current, time)) : getPos();

  const videoStarts = useRef(0);
  const anchor = useRef<Anchor | null>(null);
  const syncClicks = (video: VideoClock, { beats, rate }: { beats: Click[]; rate: number }, fresh: boolean) => {
    const [audioAt, videoAt] = [audioTime(), video.time()];
    const done = reached(anchor.current);
    anchor.current = { audioAt, videoAt, rate, lastVideoTime: videoAt };
    const left = beats.filter((k) => k.at > done + 1e-6 && (fresh || k.at > videoAt));
    playClicks(
      left.map((k) => ({ ...k, at: (k.at - videoAt) / rate })),
      audioAt,
    );
  };
  const holdClicks = () => {
    stopClicks();
    const k = anchor.current;
    if (k) anchor.current = { audioAt: audioTime(), videoAt: reached(k), rate: 0, lastVideoTime: k.lastVideoTime };
  };
  const stopSound = () => {
    stopAll();
    (clock.current?.videoClock ?? video)?.pause();
    videoStarts.current++;
  };

  const pause = () => {
    const p = now(heardTime);
    stopSound();
    clock.current = null;
    setState("paused");
    setCount(null);
    setPos(p);
  };

  const start = async (at: number, { atSpeed = speed, countIn = true, as = { song, span } } = {}) => {
    const from = at >= (as.span?.end ?? lengthOf(as.song)) ? (as.span?.start ?? 0) : at;
    const sixteenth = secondsPerSixteenth(as.song.bpm, atSpeed);
    const c = clock.current;
    const counted = countIn || (!!c?.count && (c.startsAt === null || positionAt(song, c) < c.from));
    const count = counted
      ? countInBefore(as.song, from, as.span?.end)
      : c?.count && from < c.count.until && now() < c.count.until
        ? carryOn(c.count, from, as.span?.end)
        : null;
    const closed = !!c?.videoClock && c.videoClock !== video;
    if (counted || closed) {
      if (closed) stopSound();
      else stopAll();
      clock.current = { startsAt: null, from, sixteenth, count };
      setCount(null);
    }
    if (!playing) setState("loading");
    setPos(from);
    const start = ++videoStarts.current;
    if (video) {
      resumeAudio();
      const going = !counted && c?.videoClock === video && Math.abs(positionAt(as.song, c) - from) < 1;
      if (going) holdClicks();
      else anchor.current = null;
      const takeover = !!c && !c.videoClock && !counted;
      if (!takeover) clock.current = { startsAt: null, from, sixteenth, count, videoClock: video };
      const at = going
        ? null
        : count
          ? videoTime(as.song, count.from) - VIDEO_LEAD * atSpeed
          : videoTime(as.song, from);
      const started = await video.play(at, atSpeed);
      if (start !== videoStarts.current || (!started && takeover)) return;
      if (!started) {
        pause();
        setPos(from);
        return;
      }
      if (takeover) stopAll();
      const beats = clicksFrom(as.song, from, count, as.span?.end).map((k) => ({ ...k, at: videoTime(as.song, k.at) }));
      const clicks = { beats, rate: atSpeed };
      clock.current = { startsAt: 0, from, sixteenth, count, videoClock: video, clicks };
      syncClicks(video, clicks, true);
      setState("playing");
      return;
    }
    const { hits, clicks, lead } = schedule(as.song, from, sixteenth, count, as.span?.end);
    let hitsStart: number | null;
    try {
      hitsStart = await playHits(hits);
    } catch {
      pause();
      setPos(from);
      return;
    }
    if (hitsStart === null) return;
    playClicks(clicks, hitsStart);
    clock.current = { startsAt: hitsStart + lead, from, sixteenth, count };
    setState("playing");
  };

  const play = () => start(getPos());

  const restart = () => {
    pause();
    setPos(origin);
  };

  const changeSpeed = (next: number) => {
    setSpeed(next);
    if (playing) start(now(), { atSpeed: next, countIn: false });
  };

  const changeLoop = (next: boolean) => {
    if (mine) return setMarked({ ...mine, loop: next });
    setSongLoop(next);
    if (looped && playing) start(now(), { countIn: false, as: arranged(null, next) });
  };

  const changeSection = (next: Section | null) => {
    const as = arranged(next, songLoop);
    if (next && !as.span) return;
    setMarked(next && { song: written, section: next, loop: true });
    const at = now();
    const jump = as.span && (at < as.span.start || at >= as.span.end) ? as.span.start : null;
    if (playing) start(jump ?? at, { countIn: jump !== null, as });
    else if (as.span) setPos(as.span.start);
  };

  const barAt = (p: number) => {
    const { bars, played } = song.parts[0];
    return bars.indexOf(played[barIndexAt(played, p)]);
  };

  const [playButton, setPlayButton] = useState<HTMLButtonElement | null>(null);
  useEffect(() => {
    const focused = document.activeElement;
    if (playing && focused instanceof HTMLElement && focused.getClientRects().length === 0) playButton?.focus();
  }, [playing, playButton]);
  const clearSection = () => {
    if (document.activeElement?.matches('[data-slot="section-tag"], [data-slot="section-clear"]')) playButton?.focus();
    changeSection(null);
  };

  const markSection = (end: keyof Section) => {
    const whole = { from: 0, to: song.parts[0].bars.length - 1 };
    const next = { ...whole, ...section, [end]: barAt(now(heardTime)) };
    changeSection(next.from <= next.to ? next : { ...whole, [end]: next[end] });
  };

  const setPartVolume = (part: number, v: number) => setVolumes((vs) => vs.map((x, i) => (i === part ? v : x)));

  const toggleMute = (channel: Channel) => {
    const level = channel === "metronome" ? metronome : volumes[channel];
    if (level > 0) audible.current.set(channel, level);
    const next = level > 0 ? 0 : (audible.current.get(channel) ?? 1);
    if (channel === "metronome") setMetronome(next);
    else setPartVolume(channel, next);
  };

  const onFrame = useEffectEvent(() => {
    const c = clock.current;
    if (!c || c.startsAt === null) return;
    const a = anchor.current;
    if (c.videoClock && c.clicks && a) {
      const t = c.videoClock.time();
      if (t === a.lastVideoTime) {
        if (a.rate && reached(a) - t > DRIFT) holdClicks();
      } else if (!a.rate || Math.abs(t - reached(a)) > DRIFT) syncClicks(c.videoClock, c.clicks, false);
      else a.lastVideoTime = t;
    }
    const p = positionAt(song, c);
    if (p < (span?.end ?? total)) {
      const heard = positionAt(song, c, heardTime);
      const { count } = c;
      setCount(
        count && heard < count.until ? (count.beats.findLast((b) => b.at <= heard + 1e-6)?.n ?? getCount()) : null,
      );
      setPos(Math.max(c.from, heard), c.count && heard >= c.count.from && heard < c.from ? heard : null);
      return;
    }
    clock.current = null;
    setCount(null);
    if (loop) start(origin, { countIn: !!span });
    else {
      videoStarts.current++;
      (c.videoClock ?? video)?.pause();
      setState("paused");
      setPos(span ? span.start : total);
    }
  });

  const onSource = useEffectEvent(() => {
    if (clock.current) start(now(heardTime), { countIn: false });
  });
  useEffect(() => onSource(), [video]);

  useEffect(() => {
    if (state !== "playing") return;
    let raf = requestAnimationFrame(function frame() {
      onFrame();
      raf = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [state]);

  useEffect(() => {
    if (!playing || !navigator.wakeLock) return;
    let lock: Promise<WakeLockSentinel | undefined> = Promise.resolve(undefined);
    const ask = () => {
      if (document.visibilityState === "visible") lock = navigator.wakeLock.request("screen").catch(() => undefined);
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => {
      document.removeEventListener("visibilitychange", ask);
      lock.then((l) => l?.release());
    };
  }, [playing]);

  useEffect(() => whenIdle(() => preload(songMidis(song))), [song]);

  useEffect(() => volumes.forEach((v, i) => setVolume(v, i)), [volumes]);
  useEffect(() => setVolume(metronome, "metronome"), [metronome]);

  const leave = useEffectEvent(() => {
    stopSound();
    clock.current = null;
    setState("paused");
    setCount(null);
  });
  useEffect(() => () => leave(), []);

  return {
    getPos,
    getLead,
    setPos,
    subscribe,
    getCount,
    subscribeCount,
    total,
    state,
    playing,
    speed,
    setSpeed,
    loop,
    setLoop: changeLoop,
    section,
    setSection: changeSection,
    clearSection,
    setPlayButton,
    markSection,
    barAt,
    volumes,
    setPartVolume,
    metronome,
    setMetronome,
    toggleMute,
    song,
    seconds: (p: number) => warp(song, p) * secondsPerSixteenth(song.bpm, speed),
    start,
    play,
    restart,
    pause,
    changeSpeed,
  };
}

export type TransportControls = ReturnType<typeof useTransport>;
