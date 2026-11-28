"use client";

import { ArrowDownUpIcon, GaugeIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SearchInput } from "@/components/search-input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { bpmRange, findSongs, SONGS, type Song, tempoRange } from "@/lib/songs";

const byTitle = (a: Song, b: Song) => a.title.localeCompare(b.title);
const SORTS = [
  { value: "title", label: "Title", compare: byTitle },
  {
    value: "artist",
    label: "Artist",
    compare: (a: Song, b: Song) => a.artist.localeCompare(b.artist) || byTitle(a, b),
  },
  { value: "slow", label: "Slowest first", compare: (a: Song, b: Song) => bpmRange(a)[0] - bpmRange(b)[0] },
  { value: "fast", label: "Fastest first", compare: (a: Song, b: Song) => bpmRange(b)[1] - bpmRange(a)[1] },
];
const MIN_BPM = Math.min(...SONGS.map((s) => bpmRange(s)[0]));
const MAX_BPM = Math.max(...SONGS.map((s) => bpmRange(s)[1]));
const clampBpm = (n: number) => Math.min(Math.max(n, MIN_BPM), MAX_BPM);

/** The filters, read from the URL. A value the page does not offer falls back to its default. */
function readFilters(params: URLSearchParams) {
  const q = params.get("q") ?? "";
  const sort = SORTS.find((s) => s.value === params.get("sort")) ?? SORTS[0];
  const m = params.get("bpm")?.match(/^(\d+)-(\d+)$/);
  const bpm = m ? [clampBpm(Number(m[1])), clampBpm(Number(m[2]))].sort((a, b) => a - b) : [MIN_BPM, MAX_BPM];
  return { q, sort, bpm };
}

function Highlight({ text, words }: { text: string; words: string[] }) {
  if (!words.length) return text;
  // Longest first, so "still" wins over "st" where both match.
  const escaped = [...words].sort((a, b) => b.length - a.length).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return text.split(new RegExp(`(${escaped.join("|")})`, "i")).map((part, i) =>
    i % 2 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts never reorder
      <mark key={i} className="rounded-sm bg-primary/25 text-inherit">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

export function SongList() {
  const initial = useSearchParams();
  const [params, setParams] = useState(() => new URLSearchParams(initial));
  const { q, sort, bpm } = readFilters(params);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = bpm[0] !== MIN_BPM || bpm[1] !== MAX_BPM;
  const tempoLabel = filtered ? `${bpm[0]}–${bpm[1]} bpm` : "Any tempo";

  const songs = findSongs(q)
    .filter((s) => {
      const [low, high] = bpmRange(s);
      return low <= bpm[1] && high >= bpm[0];
    })
    .sort(sort.compare);

  const set = (key: string, value: string, fallback: string) => {
    const next = new URLSearchParams(params);
    if (value === fallback) next.delete(key);
    else next.set(key, value);
    setParams(next);
  };
  const clearTempo = () => {
    const next = new URLSearchParams(params);
    next.delete("bpm");
    setParams(next);
  };

  // Debounced: browsers throttle replaceState, and typing or dragging the slider changes the filters fast.
  useEffect(() => {
    const t = setTimeout(() => {
      window.history.replaceState(null, "", params.size ? `?${params}` : window.location.pathname);
    }, 300);
    return () => clearTimeout(t);
  }, [params]);

  return (
    <>
      <SearchInput label="Search by title or artist" value={q} onChange={(v) => set("q", v, "")} className="mt-6" />
      <div className="mt-3 mb-1 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground tabular-nums">
          {songs.length === SONGS.length ? SONGS.length : `${songs.length} of ${SONGS.length}`} songs
        </p>
        <div className="flex items-center gap-2">
          <Popover>
            <PopoverTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  aria-label={`Tempo: ${tempoLabel}`}
                  data-active={filtered || undefined}
                  className="gap-1.5 text-sm font-normal tabular-nums data-active:border-primary/60 data-active:text-primary"
                >
                  <GaugeIcon className="size-4 text-muted-foreground in-data-active:text-primary" />
                  {tempoLabel}
                </Button>
              }
            />
            <PopoverContent align="end" className="w-72 gap-3 p-4">
              <div className="flex items-baseline justify-between">
                <p className="font-medium">Tempo</p>
                <p className="text-muted-foreground tabular-nums">
                  {bpm[0]}–{bpm[1]} bpm
                </p>
              </div>
              <Slider
                label={["Slowest tempo", "Fastest tempo"]}
                valueText={(v) => `${v} bpm`}
                min={MIN_BPM}
                max={MAX_BPM}
                value={bpm}
                onValueChange={(v) => set("bpm", v.join("-"), `${MIN_BPM}-${MAX_BPM}`)}
              />
              <div className="flex items-center justify-between text-xs text-muted-foreground tabular-nums">
                {MIN_BPM}
                {filtered && (
                  <Button variant="ghost" size="xs" onClick={clearTempo}>
                    Any tempo
                  </Button>
                )}
                <span>{MAX_BPM}</span>
              </div>
            </PopoverContent>
          </Popover>
          <Select items={SORTS} value={sort.value} onValueChange={(v) => v !== null && set("sort", v, "title")}>
            <SelectTrigger size="sm" aria-label="Sort by">
              <ArrowDownUpIcon className="text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end" alignItemWithTrigger={false}>
              {SORTS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <ul className="divide-y">
        {songs.map((s) => (
          <li key={s.slug}>
            <Link
              href={`/songs/${s.slug}`}
              className="-mx-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-md px-3 py-3 transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              <span>
                <span className="block font-semibold">
                  <Highlight text={s.title} words={words} />
                </span>
                <span className="text-sm text-muted-foreground">
                  <Highlight text={s.artist} words={words} />
                  {s.source && (
                    <>
                      {" · "}
                      <Highlight text={s.source} words={words} />
                    </>
                  )}
                </span>
              </span>
              <span className="text-sm text-muted-foreground tabular-nums">
                {tempoRange(s)} · {s.parts[0].bars.length} bars{s.parts.length > 1 && ` · ${s.parts.length} parts`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {!songs.length && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 text-muted-foreground">
          <p>{["No songs match", q && `“${q}”`, filtered && `at ${tempoLabel}`].filter(Boolean).join(" ")}.</p>
          {filtered && (
            <Button variant="outline" size="sm" onClick={clearTempo}>
              Show any tempo
            </Button>
          )}
        </div>
      )}
    </>
  );
}
