"use client";

import { ArrowDownUpIcon, ChevronDownIcon, GaugeIcon, SearchXIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/empty-state";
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
      <mark key={i} data-slot="highlight" className="rounded-sm bg-primary/25 text-inherit">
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
  const changed = q !== "" || filtered || sort !== SORTS[0];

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

  // The bar is stuck once the line just above it has scrolled out of the top of the page. A design can then give it
  // a background of its own, and leave it clear while it sits in place.
  const above = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = above.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0)),
      { root: el.parentElement },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <>
      <div ref={above} aria-hidden className="h-px -mb-px" />
      {/* Search, count and filters stay at the top while the list scrolls below them.
          The bar spans the page, so it also covers the hover background of the rows. */}
      <div data-slot="toolbar" data-stuck={stuck || undefined} className="sticky top-0 z-10 bg-background pt-5 pb-3">
        <div data-slot="toolbar-row" className="px-(--margin)">
          <SearchInput label="Search by title or artist" value={q} onChange={(v) => set("q", v, "")} />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p data-slot="count" className="text-sm text-muted-foreground tabular-nums">
              {songs.length !== SONGS.length && (
                <>
                  <span>{songs.length}</span> of{" "}
                </>
              )}
              <span>{SONGS.length}</span> songs
            </p>
            <div className="flex items-center gap-2">
              {changed && (
                <Button
                  variant="ghost"
                  size="sm"
                  data-slot="clear-filters"
                  className="text-sm font-normal text-muted-foreground"
                  onClick={() => setParams(new URLSearchParams())}
                >
                  <XIcon />
                  Clear filters
                </Button>
              )}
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
                      <ChevronDownIcon className="size-4 text-muted-foreground" />
                    </Button>
                  }
                />
                <PopoverContent align="end" className="w-72 gap-3 p-4">
                  <div className="flex items-baseline justify-between">
                    <p className="font-medium">Tempo</p>
                    <p data-slot="figures" className="text-muted-foreground tabular-nums">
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
                  <div
                    data-slot="figures"
                    className="flex items-center justify-between text-xs text-muted-foreground tabular-nums"
                  >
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
        </div>
      </div>
      <div className="px-(--margin) pb-16">
        <ul data-slot="song-list">
          {songs.map((s) => (
            <li key={s.slug}>
              <Link
                href={`/songs/${s.slug}`}
                data-slot="song-row"
                className="-mx-4 grid items-baseline gap-x-4 gap-y-0.5 rounded-lg px-4 py-2.5 whitespace-nowrap transition-colors duration-150 hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:grid-cols-[minmax(0,1fr)_3.5rem_6.5rem_4.5rem]"
              >
                <span data-slot="song-title" className="min-w-0 font-medium whitespace-normal">
                  <Highlight text={s.title} words={words} />
                </span>
                {/* The artist has the full width of the row, under the title and its numbers. */}
                <span
                  data-slot="song-artist"
                  className="text-sm whitespace-normal text-muted-foreground sm:col-span-full sm:row-start-2"
                >
                  <Highlight text={s.artist} words={words} />
                  {s.source && (
                    <span data-slot="song-source">
                      {" · "}
                      <Highlight text={s.source} words={words} />
                    </span>
                  )}
                </span>
                {/* One line under the artist on a phone. From sm up, each value is a column on the line of the title. */}
                <span
                  data-slot="song-meta"
                  className="flex gap-x-3 text-sm text-muted-foreground tabular-nums sm:contents"
                >
                  <span className="max-sm:empty:hidden sm:text-right">
                    {s.parts.length > 1 && `${s.parts.length} parts`}
                  </span>
                  <span className="sm:text-right">{tempoRange(s)}</span>
                  <span className="sm:text-right">{s.parts[0].bars.length} bars</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {!songs.length && (
          <EmptyState icon={SearchXIcon}>
            <p>{["No songs match", q && `“${q}”`, filtered && `at ${tempoLabel}`].filter(Boolean).join(" ")}.</p>
            {filtered && (
              <Button variant="outline" size="sm" onClick={clearTempo}>
                Show any tempo
              </Button>
            )}
          </EmptyState>
        )}
      </div>
    </>
  );
}
