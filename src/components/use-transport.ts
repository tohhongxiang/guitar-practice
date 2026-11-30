import { useEffect, useRef, useState } from "react";
import { audioTime, playHits, setVolume, stopAll } from "@/lib/audio";
import {
  BEAT,
  barStarts,
  countInFrom,
  type Song,
  schedule,
  secondsPerSixteenth,
  tempoScale,
  unwarp,
  warp,
} from "@/lib/songs";

type Clock = { t0: number; from: number; sixteenth: number };
type TransportState = "paused" | "loading" | "playing";

const positionAt = (song: Song, c: Clock) => {
  const passed = (audioTime() - c.t0) / c.sixteenth;
  // The count-in, before `from`, keeps the tempo found there.
  return passed < 0 ? c.from + passed / tempoScale(song, c.from) : unwarp(song, warp(song, c.from) + passed);
};

/** `looped`: the song as it plays with Loop on, if it differs. A scale that ends on its first note leaves out its last
 * note, so that note plays once. */
export function useTransport(written: Song, looped?: Song) {
  const [loop, setLoop] = useState(false);
  const song = loop && looped ? looped : written;
  const [speed, setSpeed] = useState(1);
  // The level of each part, and of the metronome.
  const [volumes, setVolumes] = useState(() => song.parts.map(() => 1));
  const [metronome, setMetronome] = useState(0);
  const [pos, setPos] = useState(0);
  const [count, setCount] = useState<number | null>(null);
  const [state, setState] = useState<TransportState>("paused");
  const clock = useRef<Clock | null>(null);
  const total = barStarts(song.parts[0].played).at(-1) ?? 0;
  const playing = state !== "paused";

  const now = () => (clock.current ? Math.max(clock.current.from, positionAt(song, clock.current)) : pos);

  const pause = () => {
    const p = now();
    clock.current = null;
    stopAll();
    setState("paused");
    setCount(null);
    setPos(p);
  };

  const start = async (from: number, { atSpeed = speed, countIn = true, on = song } = {}) => {
    // A change of speed or a loop keeps playing, so only a start from a pause shows as loading.
    if (countIn || !playing) {
      clock.current = null;
      stopAll();
      setState("loading");
    }
    setPos(from);
    const sixteenth = secondsPerSixteenth(on.bpm, atSpeed);
    const { hits, clicks, lead } = schedule(on, from, sixteenth, countIn);
    let t0: number | null;
    try {
      t0 = await playHits(hits, clicks);
    } catch {
      setState("paused");
      return;
    }
    if (t0 === null) return;
    clock.current = { t0: t0 + lead, from, sixteenth };
    setState("playing");
  };

  const changeSpeed = (next: number) => {
    setSpeed(next);
    if (playing) start(now(), { atSpeed: next, countIn: false });
  };

  const changeLoop = (next: boolean) => {
    setLoop(next);
    // With a looped song, Loop changes the notes: what is still to play is scheduled again.
    if (looped && playing) start(now(), { countIn: false, on: next ? looped : written });
  };

  // The frame loop below lives longer than one render, so it reads the newest loop setting and start from here.
  const latest = useRef({ loop, start });
  useEffect(() => {
    latest.current = { loop, start };
  });

  useEffect(() => {
    if (state !== "playing") return;
    let raf = 0;
    const tick = () => {
      const c = clock.current;
      const p = c ? positionAt(song, c) : 0;
      if (c && p >= total) {
        clock.current = null;
        if (!latest.current.loop) {
          setState("paused");
          setPos(total);
          return;
        }
        // No clock until the audio is scheduled again. The frame loop keeps running and waits for it.
        latest.current.start(0, { countIn: false });
      } else if (c) {
        setCount(p < c.from ? Math.floor((p - countInFrom(c.from)) / BEAT) + 1 : null);
        setPos(Math.max(c.from, p));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state, total, song]);

  useEffect(() => volumes.forEach((v, i) => setVolume(v, i)), [volumes]);
  useEffect(() => setVolume(metronome, "metronome"), [metronome]);

  // Leaving the page stops the sound. A hidden page can stay mounted, so its state must also show the stop.
  useEffect(
    () => () => {
      clock.current = null;
      stopAll();
      setState("paused");
      setCount(null);
    },
    [],
  );

  return {
    pos,
    setPos,
    total,
    count,
    state,
    playing,
    speed,
    setSpeed,
    loop,
    setLoop: changeLoop,
    volumes,
    setPartVolume: (part: number, v: number) => setVolumes((vs) => vs.map((x, i) => (i === part ? v : x))),
    metronome,
    setMetronome,
    song,
    /** Seconds played, and seconds left, at the speed set. */
    elapsed: warp(song, pos) * secondsPerSixteenth(song.bpm, speed),
    remaining: (warp(song, total) - warp(song, pos)) * secondsPerSixteenth(song.bpm, speed),
    start,
    pause,
    changeSpeed,
  };
}

export type TransportControls = ReturnType<typeof useTransport>;
