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

/** When the music starts at `from`, on the audio clock: `t0`. With `count`, the count-in starts before that. A start
 * with a count-in has its clock at once, with no `t0` while its notes load. `video`: the song's video plays, and its
 * time is the clock: `clicks` are its beats, at its seconds, and the rate it plays at. */
type Clock = {
  t0: number | null;
  from: number;
  sixteenth: number;
  count: CountIn | null;
  video?: VideoClock;
  clicks?: { beats: Click[]; rate: number };
};
/** Where a video was when its clicks were scheduled: `v` seconds into it at `a` on the audio clock, at `rate` (0 while
 * the clicks wait for it). `seen`: its time on the last frame. */
type Anchor = { a: number; v: number; rate: number; seen: number };
/** The seconds of the video that its clicks have reached: each click up to there has sounded. */
const reached = (k: Anchor | null) => (k ? k.v + (audioTime() - k.a) * k.rate : -Infinity);
/** What has a volume: a part of the song, or the metronome. */
type Channel = number | "metronome";

/** `time`: the audio clock to read. */
const positionAt = (song: Song, c: Clock, time = audioTime) => {
  if (c.t0 === null) return c.from;
  if (c.video) return songPos(song, c.video.time());
  const passed = (time() - c.t0) / c.sixteenth;
  // The count-in, before `from`, keeps the tempo found there.
  return passed < 0 ? c.from + passed / tempoScale(song, c.from) : unwarp(song, warp(song, c.from) + passed);
};

/** What is left of a count-in from `from`, up to the end of a section. */
const carryOn = (count: CountIn, from: number, end = Infinity) => {
  const until = Math.min(count.until, end);
  return { from, until, beats: count.beats.filter((b) => b.at >= from - 1e-6 && b.at < until - 1e-6) };
};

/** The seconds that a video plays before its count-in. A video that plays on from a pause starts at once, but says so
 * about 0.2 s later: by then a click at its start is lost. */
const VIDEO_LEAD = 0.25;
/** How far a video can be from its clicks, in seconds, before they are scheduled again from where it is: it waits to
 * load, or its time jumps. */
const DRIFT = 0.05;

/** Where a song ends, in sixteenths. */
const lengthOf = (song: Song) => barStarts(song.parts[0].played).at(-1) ?? 0;

/** The playhead, in sixteenths. It moves on each frame of a song that plays, so it is not React state: only what
 * shows it subscribes (usePosition), and the page does not render again on each frame. `lead`: where the song is
 * during a count-in, before the playhead, which waits where the music starts. */
function playhead() {
  let pos = 0;
  let lead: number | null = null;
  const listeners = new Set<() => void>();
  return {
    getPos: () => pos,
    getLead: () => lead,
    setPos: (p: number, l: number | null = null) => {
      if (p === pos && l === lead) return;
      pos = p;
      lead = l;
      for (const l of listeners) l();
    },
    subscribe: (l: () => void): (() => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

/** What a component reads of the transport to follow the playhead. */
export type Playhead = Pick<TransportControls, "getPos" | "getLead" | "subscribe">;

/** What a component shows of the playhead. The component renders again only when that number changes, in a normal
 * update: useSyncExternalStore would render the page inside the frame that moved the playhead, and the frame would
 * come late. */
export function usePosition(
  { getPos, getLead, subscribe }: Playhead,
  select: (pos: number, lead: number | null) => number,
) {
  const [, update] = useReducer((n: number) => n + 1, 0);
  const value = select(getPos(), getLead());
  const onMove = useEffectEvent(() => {
    if (select(getPos(), getLead()) !== value) update();
  });
  useEffect(() => subscribe(onMove), [subscribe]);
  return value;
}

/** `looped`: the song as it plays with Loop on, if it differs. A scale that ends on its first note leaves out its last
 * note, so that note plays once. `video`: the song's video, which then plays in place of the guitar and sets the
 * time. */
export function useTransport(written: Song, looped?: Song, video?: VideoClock | null) {
  // Loop for the whole song.
  const [songLoop, setSongLoop] = useState(false);
  // A section belongs to the song it was marked in: another song has none. A section has a Loop of its own, which is
  // on when the section is marked. So the Loop of the song is as it was when the section is gone.
  const [marked, setMarked] = useState<{ song: Song; section: Section; loop: boolean } | null>(null);
  const mine = marked?.song === written ? marked : null;
  const section = mine?.section ?? null;
  const loop = mine ? mine.loop : songLoop;
  /** What plays with a section and a Loop of the song. A section is in the bars of the song on show: marking it does
   * not draw another score. */
  const arranged = (section: Section | null, songLoop: boolean) => {
    const song = songLoop && looped ? looped : written;
    return { song, span: section && sectionSpan(song.parts[0], section) };
  };
  const { song, span } = arranged(section, songLoop);
  const [speed, setSpeed] = useState(1);
  // The level of each part, and of the metronome.
  const [volumes, setVolumes] = useState(() => song.parts.map(() => 1));
  const [metronome, setMetronome] = useState(0);
  // The level a channel had when it was muted: unmute brings it back.
  const audible = useRef(new Map<Channel, number>());
  const [{ getPos, getLead, setPos, subscribe }] = useState(playhead);
  const [count, setCount] = useState<number | null>(null);
  const [state, setState] = useState<"paused" | "loading" | "playing">("paused");
  const clock = useRef<Clock | null>(null);
  const total = lengthOf(song);
  const playing = state !== "paused";
  /** Where a pass starts: at the section, or at the top of the song. */
  const origin = span?.start ?? 0;

  /** Where the song is: by default, as it is scheduled. With `heardTime`, as the speakers play it, as the playhead
   * shows it. */
  const now = (time = audioTime) =>
    clock.current ? Math.max(clock.current.from, positionAt(song, clock.current, time)) : getPos();

  // Each start of the video: one that is paused or started again before it plays is let go.
  const videoStarts = useRef(0);
  // Where the video was when its clicks were scheduled.
  const anchor = useRef<Anchor | null>(null);
  /** Schedules the clicks of a video from where it is. None that the clicks before reached plays again. `fresh`: a
   * new start of the video, whose clicks that are a little late play at once. */
  const syncClicks = (video: VideoClock, { beats, rate }: { beats: Click[]; rate: number }, fresh: boolean) => {
    const [a, v] = [audioTime(), video.time()];
    const done = reached(anchor.current);
    anchor.current = { a, v, rate, seen: v };
    const left = beats.filter((k) => k.at > done + 1e-6 && (fresh || k.at > v));
    playClicks(
      left.map((k) => ({ ...k, at: (k.at - v) / rate })),
      a,
    );
  };
  /** Stops the clicks of a video that waits, where they reached. */
  const holdClicks = () => {
    stopClicks();
    const k = anchor.current;
    if (k) anchor.current = { a: audioTime(), v: reached(k), rate: 0, seen: k.seen };
  };
  /** Stops the sound, and the video that plays or that loads to take over from the guitar. */
  const stopSound = () => {
    stopAll();
    (clock.current?.video ?? video)?.pause();
    videoStarts.current++;
  };

  const pause = () => {
    // A pause stays where the speakers were: Play after it counts in, so nothing plays twice.
    const p = now(heardTime);
    stopSound();
    clock.current = null;
    setState("paused");
    setCount(null);
    setPos(p);
  };

  const start = async (at: number, { atSpeed = speed, countIn = true, as = { song, span } } = {}) => {
    // Nothing plays after the end of a section, or of the song: from there, a pass starts at its first bar. From
    // before a section, the song plays into it.
    const from = at >= (as.span?.end ?? lengthOf(as.song)) ? (as.span?.start ?? 0) : at;
    const sixteenth = secondsPerSixteenth(as.song.bpm, atSpeed);
    // A start in the place of one that still loads or still counts in has that count-in too: a new speed or a new
    // section does not cut it short.
    const c = clock.current;
    const counted = countIn || (!!c?.count && (c.t0 === null || positionAt(song, c) < c.from));
    // A start in the silence after the music started goes on counting the beats still to come, with no new count-in.
    const count = counted
      ? countInBefore(as.song, from, as.span?.end)
      : c?.count && from < c.count.until
        ? carryOn(c.count, from, as.span?.end)
        : null;
    // A count-in starts in silence, with no count on Play until its own first beat. What plays without a count-in
    // goes on until the new notes are loaded. A video that closes stops at once.
    const closed = !!c?.video && c.video !== video;
    if (counted || closed) {
      if (closed) stopSound();
      else stopAll();
      clock.current = { t0: null, from, sixteenth, count };
      setCount(null);
    }
    // A change of speed or a loop keeps playing, so only a start from a pause shows as loading.
    if (!playing) setState("loading");
    setPos(from);
    // Each start lets go of a video that has not played yet.
    const start = ++videoStarts.current;
    if (video) {
      // The clicks start the audio: in the tap, before the video.
      resumeAudio();
      // The video plays the count-in too: from a bar before, so the hand comes in with the music. A change of speed
      // that goes on from where the video is only changes its rate.
      const going = !counted && c?.video === video && Math.abs(positionAt(as.song, c) - from) < 1;
      // A video that goes on does not click again what it played. Its clicks wait for it.
      if (going) holdClicks();
      else anchor.current = null;
      // A video that opens while the guitar plays takes over once it plays: until then, or if it cannot play, the guitar
      // plays on.
      const takeover = !!c && !c.video && !counted;
      if (!takeover) clock.current = { t0: null, from, sixteenth, count, video };
      const at = going
        ? null
        : count
          ? videoTime(as.song, count.from) - VIDEO_LEAD * atSpeed
          : videoTime(as.song, from);
      const ok = await video.play(at, atSpeed);
      if (start !== videoStarts.current || (!ok && takeover)) return;
      if (!ok) {
        pause();
        setPos(from);
        return;
      }
      if (takeover) stopAll();
      const beats = clicksFrom(as.song, from, count, as.span?.end).map((k) => ({ ...k, at: videoTime(as.song, k.at) }));
      const clicks = { beats, rate: atSpeed };
      clock.current = { t0: 0, from, sixteenth, count, video, clicks };
      syncClicks(video, clicks, true);
      setState("playing");
      return;
    }
    const { hits, clicks, lead } = schedule(as.song, from, sixteenth, count, as.span?.end);
    let t0: number | null;
    try {
      t0 = await playHits(hits);
    } catch {
      // The notes did not load: nothing of the old sound and its clock stays behind a stopped player, which waits
      // where this start began.
      pause();
      setPos(from);
      return;
    }
    if (t0 === null) return;
    playClicks(clicks, t0);
    clock.current = { t0: t0 + lead, from, sixteenth, count };
    setState("playing");
  };

  /** Plays on from the playhead. */
  const play = () => start(getPos());

  /** Back to the start of a pass, stopped: Play starts it. */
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
    // With a looped song, Loop changes the notes: what is still to play is scheduled again.
    if (looped && playing) start(now(), { countIn: false, as: arranged(null, next) });
  };

  /** Marks the bars to practise, with their Loop on, or clears them with null. A stopped song waits at the first bar
   * of a new section. A song that plays goes on: from that first bar, after a count-in, if the playhead is outside
   * the section. */
  const changeSection = (next: Section | null) => {
    const as = arranged(next, songLoop);
    if (next && !as.span) return;
    setMarked(next && { song: written, section: next, loop: true });
    const at = now();
    // Outside the new section, the playhead goes to its first bar.
    const jump = as.span && (at < as.span.start || at >= as.span.end) ? as.span.start : null;
    // What is still to play is scheduled again: up to the end of the section, or past the end of a cleared one.
    if (playing) start(jump ?? at, { countIn: jump !== null, as });
    else if (as.span) setPos(as.span.start);
  };

  /** The printed bar that plays at a position, counted from 0. */
  const barAt = (p: number) => {
    const { bars, played } = song.parts[0];
    return bars.indexOf(played[barIndexAt(played, p)]);
  };

  // A button that clears the section goes with it: the focus on it goes to Play, which is always in view. Elsewhere
  // the focus stays.
  const [playButton, setPlayButton] = useState<HTMLButtonElement | null>(null);
  // Play folds the playbar: a control it hid gives its focus to Play, not to the page.
  useEffect(() => {
    const focused = document.activeElement;
    if (playing && focused instanceof HTMLElement && focused.getClientRects().length === 0) playButton?.focus();
  }, [playing, playButton]);
  const clearSection = () => {
    if (document.activeElement?.matches('[data-slot="section-tag"], [data-slot="section-clear"]')) playButton?.focus();
    changeSection(null);
  };

  /** Moves one end of the section to the bar of the playhead. The other end stays. With no section yet, or where the
   * two ends would cross, the other end is the end of the song on its side: a start that is marked while the song
   * plays lets it play on, to where the end is marked. */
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

  /** One frame of a song that plays: the playhead moves, and at the end of a pass the song stops or starts again. */
  const onFrame = useEffectEvent(() => {
    const c = clock.current;
    // No clock, or one with no time yet, while the audio is scheduled again: the frames wait for it.
    if (!c || c.t0 === null) return;
    // The clicks of a video follow it. They wait while it waits to load, and are scheduled again from where it is when
    // it goes on or drifts from them.
    const a = anchor.current;
    if (c.video && c.clicks && a) {
      const t = c.video.time();
      // The time of a video that plays can stand still for a frame or two: it waits once its clicks are a drift ahead.
      if (t === a.seen) {
        if (a.rate && reached(a) - t > DRIFT) holdClicks();
      } else if (!a.rate || Math.abs(t - reached(a)) > DRIFT) syncClicks(c.video, c.clicks, false);
      else a.seen = t;
    }
    const p = positionAt(song, c);
    if (p < (span?.end ?? total)) {
      // What shows is what the speakers play, a little behind what is scheduled.
      const heard = positionAt(song, c, heardTime);
      // A count that goes on after a new speed keeps its number up to its next beat.
      const { count } = c;
      setCount((n) =>
        count && heard < count.until ? (count.beats.findLast((b) => b.at <= heard + 1e-6)?.n ?? n) : null,
      );
      setPos(Math.max(c.from, heard), c.count && heard >= c.count.from && heard < c.from ? heard : null);
      return;
    }
    clock.current = null;
    setCount(null);
    // Each pass of a section has its count-in: time to move the hand back. A whole song loops in time.
    if (loop) start(origin, { countIn: !!span });
    else {
      // The guitar's last notes ring on.
      videoStarts.current++;
      (c.video ?? video)?.pause();
      setState("paused");
      // A section played once is ready for the next pass. A song stays at its end.
      setPos(span ? span.start : total);
    }
  });

  // A video that opens, once it is ready, or closes takes over what plays, from where it is.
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

  // The screen stays on while the song plays: the hands are on the guitar, not on the phone. The browser lets the lock
  // go when the page is hidden, so the page asks again when it shows.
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

  // The samples load while the page is open, not at the tap on Play: once the page has nothing else to do, as making
  // the audio holds a slow phone up for tens of milliseconds.
  useEffect(() => whenIdle(() => preload(songMidis(song))), [song]);

  useEffect(() => volumes.forEach((v, i) => setVolume(v, i)), [volumes]);
  useEffect(() => setVolume(metronome, "metronome"), [metronome]);

  // Leaving the page stops the sound. A hidden page can stay mounted, so its state must also show the stop.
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
    total,
    count,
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
    /** The seconds from the top of the song to a position, at the speed set. */
    seconds: (p: number) => warp(song, p) * secondsPerSixteenth(song.bpm, speed),
    start,
    play,
    restart,
    pause,
    changeSpeed,
  };
}

export type TransportControls = ReturnType<typeof useTransport>;
