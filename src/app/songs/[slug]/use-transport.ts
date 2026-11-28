import { useEffect, useRef, useState } from "react";
import { audioTime, playHits, stopAll } from "@/lib/audio";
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
export type TransportState = "paused" | "loading" | "playing";

const positionAt = (song: Song, c: Clock) => {
  const passed = (audioTime() - c.t0) / c.sixteenth;
  // The count-in, before `from`, keeps the tempo found there.
  return passed < 0 ? c.from + passed / tempoScale(song, c.from) : unwarp(song, warp(song, c.from) + passed);
};

export function useTransport(song: Song) {
  const [speed, setSpeed] = useState(1);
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

  const start = async (from: number, { atSpeed = speed, countIn = true } = {}) => {
    if (countIn) {
      clock.current = null;
      stopAll();
      setState("loading");
    }
    setPos(from);
    const sixteenth = secondsPerSixteenth(song.bpm, atSpeed);
    const { hits, clicks, lead } = schedule(song, from, sixteenth, countIn);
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

  useEffect(() => {
    if (state !== "playing") return;
    let raf = 0;
    const tick = () => {
      const c = clock.current;
      if (!c) return;
      const p = positionAt(song, c);
      if (p >= total) {
        clock.current = null;
        setState("paused");
        setPos(total);
        return;
      }
      setCount(p < c.from ? Math.floor((p - countInFrom(c.from)) / BEAT) + 1 : null);
      setPos(Math.max(c.from, p));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state, total, song]);

  useEffect(() => () => stopAll(), []);

  return {
    pos,
    setPos,
    total,
    count,
    state,
    playing,
    speed,
    setSpeed,
    sixteenth: secondsPerSixteenth(song.bpm, speed),
    start,
    pause,
    changeSpeed,
  };
}
