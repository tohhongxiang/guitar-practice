"use client";

import { FileMusicIcon, GuitarIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Neck, NoteDot } from "@/components/fretboard";
import { Fretboard } from "@/components/fretboard-frame";
import { Score } from "@/components/score";
import { ICON_BUTTON, Transport } from "@/components/transport";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTransport } from "@/components/use-transport";
import {
  nameIn,
  noteNames,
  pretty,
  type Root,
  ROOTS,
  SCALE_GROUPS,
  type ScaleShape,
  scaleKey,
  scaleTab,
  TUNING,
} from "@/lib/music";
import { loadSong, timeline } from "@/lib/songs";
import { cn } from "@/lib/utils";

const STRINGS = "EADGBe";
const PER_BAR = 4;
// The tempo the scale is written at. The tempo slider plays it faster or slower: it is the one tempo control of the page.
const BPM = 120;
const SCALES = SCALE_GROUPS.flatMap((g) => g.scales);
/** A scale in the URL: "Major (Ionian)" is "major-ionian". */
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
// The selects of the title are the title: its size and its hand.
const TITLE_SELECT =
  "h-auto rounded-none border-0 bg-transparent px-2 py-0.5 font-[inherit] text-[length:inherit] [&_svg:not([class*='size-'])]:size-5";

/** The scale as a song of quarter notes, so the score and the transport of the song page can show and play it. */
function scaleSong(root: Root, scale: ScaleShape) {
  const notes = scaleTab(root.key, scale).map((n) => `${STRINGS[n.string]}${n.fret}:4`);
  const bars = Array.from({ length: Math.ceil(notes.length / PER_BAR) }, (_, b) =>
    notes.slice(b * PER_BAR, (b + 1) * PER_BAR),
  );
  // Rests fill the last bar.
  const missing = PER_BAR - (bars.at(-1)?.length ?? PER_BAR);
  if (missing % 2) bars.at(-1)?.push("r:4");
  if (missing >= 2) bars.at(-1)?.push("r:8");
  return loadSong({
    slug: "scale",
    title: `${root.label} ${scale.name}`,
    artist: "Scale",
    bpm: BPM,
    key: scaleKey(root.key, scale),
    parts: [{ name: "Guitar", bars: bars.map((bar) => bar.join(" ")) }],
  });
}

export default function ScalesPage() {
  // The key and the scale live in the URL (?key=C&scale=minor-pentatonic), so a reload keeps them.
  const params = useSearchParams();
  const [root, setRoot] = useState(() => ROOTS.find((r) => r.key === params.get("key")) ?? ROOTS[0]);
  const [scale, setScale] = useState(() => SCALES.find((s) => slug(s.name) === params.get("scale")) ?? SCALES[0]);
  useEffect(() => {
    const next = new URLSearchParams(window.location.search);
    for (const [name, value, first] of [
      ["key", root.key, root === ROOTS[0]],
      ["scale", slug(scale.name), scale === SCALES[0]],
    ] as const)
      if (first) next.delete(name);
      else next.set(name, value);
    window.history.replaceState(null, "", next.size ? `?${next}` : window.location.pathname);
  }, [root, scale]);
  const [notation, setNotation] = useState(true);
  const [showScore, setShowScore] = useState(true);
  const [showBoard, setShowBoard] = useState(true);
  const head = useRef<HTMLDivElement>(null);
  const song = useMemo(() => scaleSong(root, scale), [root, scale]);
  const transport = useTransport(song);
  const { pos, total, state, pause, setPos } = transport;
  const { bars } = song.parts[0];
  // The box of the scale on the neck: each place once, though the score plays it up and back down.
  const tab = useMemo(() => scaleTab(root.key, scale), [root, scale]);
  const box = tab.slice(0, (tab.length + 1) / 2);
  const tonic = song.key.replace(/m$/, "");
  const events = useMemo(() => timeline(bars), [bars]);
  const active = events.findLastIndex((e) => e.start <= pos);
  const rootLabel = pretty(root.label);
  // How fast the transport plays the scale, at a tempo.
  const rate = (tempo: number) => tempo / BPM;
  const bpm = Math.round(transport.speed * BPM);

  // A new key or scale is stopped, at its first note, with its name in view.
  const show = (change: () => void) => {
    pause();
    setPos(0);
    change();
    head.current?.scrollIntoView();
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* The score and the fretboard scroll as one. */}
      <div data-slot="scroller" className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <main data-slot="page" className="px-(--margin) pt-4 pb-2">
          <div ref={head} className="flex scroll-mt-8 flex-wrap items-center gap-x-5 gap-y-3">
            {/* The title is two selects in one box: the key, then the scale. */}
            <h1 data-slot="page-title" className="max-w-full text-3xl font-semibold tracking-tight">
              <span data-slot="title-picker" className="inline-flex max-w-full rounded-lg border">
                <Select
                  items={ROOTS.map((r) => ({ value: r.key, label: pretty(r.label) }))}
                  value={root.key}
                  onValueChange={(k) => k !== null && show(() => setRoot(ROOTS.find((r) => r.key === k)!))}
                >
                  <SelectTrigger aria-label="Key" className={TITLE_SELECT}>
                    {/* As wide as the widest key, so the title does not move when the key changes. The other keys are
                        drawn by CSS, invisible, in the same cell: no screen reader or text query reads them. A phone
                        has no width to spare: there the key is as wide as its name. */}
                    <span className="grid">
                      {ROOTS.map((r) => (
                        <span
                          key={r.key}
                          aria-hidden
                          data-label={pretty(r.label)}
                          className="invisible col-start-1 row-start-1 before:content-[attr(data-label)] max-md:hidden"
                        />
                      ))}
                      <SelectValue className="col-start-1 row-start-1" />
                    </span>
                  </SelectTrigger>
                  <SelectContent data-title align="start" alignItemWithTrigger={false}>
                    {ROOTS.map((r) => (
                      <SelectItem key={r.key} value={r.key}>
                        {pretty(r.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>{" "}
                <Select
                  items={SCALES.map((x) => ({ value: x.name, label: x.name }))}
                  value={scale.name}
                  onValueChange={(n) => n !== null && show(() => setScale(SCALES.find((x) => x.name === n)!))}
                >
                  <SelectTrigger aria-label="Scale" className={cn(TITLE_SELECT, "border-l")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent data-title align="start" alignItemWithTrigger={false}>
                    {SCALE_GROUPS.map((g) => (
                      <SelectGroup key={g.name}>
                        <SelectLabel>{g.name}</SelectLabel>
                        {g.scales.map((x) => (
                          <SelectItem key={x.name} value={x.name}>
                            {x.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
              </span>
            </h1>
            {/* The notes have a line of their own under the title. On a wide screen the tempo stands right of the title.
                Narrower, the longest title and the tempo do not fit one line: title, notes and tempo are three lines. */}
            <ol className="flex basis-full flex-wrap gap-1.5 xl:order-last" aria-label="Notes">
              {noteNames(tonic, scale).map((n, i) => (
                <li
                  key={n}
                  data-slot="note-chip"
                  data-root={i === 0 || undefined}
                  className={cn(
                    "rounded-md px-2 py-0.5 font-medium",
                    i === 0 ? "bg-foreground text-background" : "bg-muted text-muted-foreground",
                  )}
                >
                  {n}
                </li>
              ))}
            </ol>
            {/* The tempo is at the top right of the score, where a printed score has its tempo mark. */}
            <div data-slot="tempo" className="ml-auto w-80 max-sm:w-full">
              <p className="text-center leading-none">
                <span className="text-2xl font-semibold tabular-nums">{bpm}</span>{" "}
                <span className="text-xs text-muted-foreground">BPM</span>
              </p>
              <Slider
                className="mt-1 text-foreground"
                min={60}
                max={300}
                step={1}
                value={bpm}
                label="Tempo"
                valueText={(v) => `${v} bpm`}
                onValueChange={(v) => {
                  transport.setSpeed(rate(v));
                }}
                onValueCommitted={(v) => transport.changeSpeed(rate(v))}
              />
              {/* What the page shows: two toggles, as the toggles of the playbar. */}
              {(
                [
                  ["Notation and tab", FileMusicIcon, showScore, setShowScore],
                  ["Fretboard", GuitarIcon, showBoard, setShowBoard],
                ] as const
              ).map(([label, Icon, on, set]) => (
                <Tooltip key={label}>
                  <TooltipTrigger
                    render={
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={label}
                        aria-pressed={on}
                        data-slot="view-toggle"
                        className={cn(ICON_BUTTON, "border")}
                        onClick={() => set(!on)}
                      >
                        <Icon />
                      </Button>
                    }
                  />
                  <TooltipContent>{`${on ? "Hide" : "Show"} ${label.toLowerCase()}`}</TooltipContent>
                </Tooltip>
              ))}
            </div>
          </div>
          <div data-slot="score-gap" className="h-6" />
          {/* Four quarter notes need less room than a bar of a song, so the whole scale fits one row on a wide screen. */}
          {showScore && (
            <Score
              song={song}
              bars={bars}
              notation={notation}
              active={active}
              follow={state === "playing"}
              onSeek={(i) => {
                // A click moves the playhead there and stops: Play starts from it.
                pause();
                setPos(events[i].start);
              }}
              barMin={120}
              tempo={false}
            />
          )}
          {/* The box of the scale on the fretboard of the chord finder. The note that plays has a ring. */}
          {showBoard && (
            <Fretboard label={`The ${rootLabel} ${scale.name} scale on the fretboard. The roots are solid.`}>
              <Neck bare={box.map((n) => n.fret)} />
              {box.map((n) => (
                <NoteDot
                  key={`${n.string},${n.fret}`}
                  s={n.string}
                  f={n.fret}
                  root={n.root}
                  name={nameIn(tonic, scale, TUNING[n.string] + n.fret)}
                  active={tab[active]?.string === n.string && tab[active]?.fret === n.fret}
                />
              ))}
            </Fretboard>
          )}
        </main>
      </div>

      <Transport
        transport={transport}
        label="Scale position"
        valueText={(v) => `Beat ${Math.floor(v / 4) + 1} of ${total / 4}`}
        notation={notation}
        onNotation={setNotation}
        noScore={!showScore}
      />
    </div>
  );
}
