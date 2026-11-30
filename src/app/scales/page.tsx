"use client";

import { FileMusicIcon, GuitarIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { cx, Neck, NoteDot, PositionBox, y } from "@/components/fretboard";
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
  POSITIONS,
  positionFret,
  pretty,
  type Root,
  ROOTS,
  SCALE_GROUPS,
  type ScaleShape,
  scaleKey,
  scalePosition,
  TUNING,
} from "@/lib/music";
import { loadSong, timeline } from "@/lib/songs";
import { cn } from "@/lib/utils";

const STRINGS = "EADGBe";
const PER_BAR = 4;
// The tempo the scale is written at. The tempo slider plays it faster or slower: it is the one tempo control of the page.
const BPM = 120;
const SCALES = SCALE_GROUPS.flatMap((g) => g.scales);
/** The positions of the third select: all five, one after another, or one of the five. */
const POSITION_ITEMS = [
  { value: "all", label: "All positions" },
  ...Array.from({ length: POSITIONS }, (_, n) => ({ value: `${n + 1}`, label: `Position ${n + 1}` })),
];
/** A scale in the URL: "Major (Ionian)" is "major-ionian". */
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
// The selects of the title are the title: its size and its hand.
const TITLE_SELECT =
  "h-auto rounded-none border-0 bg-transparent px-2 py-0.5 font-[inherit] text-[length:inherit] [&_svg:not([class*='size-'])]:size-5";

/** The positions a choice plays, in order: position 2 is [1]. All positions go up the neck from the lowest fret and back
 * down, as one position goes up its box and back down: the top position plays once. */
function positionsOf(root: Root, scale: ScaleShape, position: string) {
  if (position !== "all") return [Number(position) - 1];
  const up = Array.from({ length: POSITIONS }, (_, n) => n).sort(
    (a, b) => positionFret(root.key, scale, a) - positionFret(root.key, scale, b),
  );
  return [...up, ...up.slice(0, -1).reverse()];
}

/** The scale as a song of quarter notes, so the score and the transport of the song page can show and play it. Each
 * position goes up and back down, and the next one follows at once. */
function scaleSong(root: Root, scale: ScaleShape, position: string, loop = false) {
  const notes = positionsOf(root, scale, position).flatMap((n) => {
    const up = scalePosition(root.key, scale, n).map((note) => `${STRINGS[note.string]}${note.fret}:4`);
    return [...up, ...up.slice(0, -1).reverse()];
  });
  // A loop that ends on its first note leaves out the last one, so the note plays once, as at the top of the scale.
  if (loop && notes[0] === notes.at(-1)) notes.pop();
  // The last bar is as short as its notes, with no rests: a loop starts again on the next beat.
  const bars = Array.from({ length: Math.ceil(notes.length / PER_BAR) }, (_, b) => {
    const bar = notes.slice(b * PER_BAR, (b + 1) * PER_BAR);
    return { notes: bar.join(" "), ...(bar.length < PER_BAR && { time: `${bar.length}/4` }) };
  });
  return loadSong({
    slug: "scale",
    title: `${root.label} ${scale.name}`,
    artist: "Scale",
    bpm: BPM,
    key: scaleKey(root.key, scale),
    parts: [{ name: "Guitar", bars }],
  });
}

export default function ScalesPage() {
  // The key, the scale and the position live in the URL (?key=C&scale=minor-pentatonic&position=2), so a reload keeps them.
  const params = useSearchParams();
  const [root, setRoot] = useState(() => ROOTS.find((r) => r.key === params.get("key")) ?? ROOTS[0]);
  const [scale, setScale] = useState(() => SCALES.find((s) => slug(s.name) === params.get("scale")) ?? SCALES[0]);
  const [position, setPosition] = useState(
    () => POSITION_ITEMS.find((p) => p.value === params.get("position"))?.value ?? POSITION_ITEMS[0].value,
  );
  useEffect(() => {
    const next = new URLSearchParams(window.location.search);
    for (const [name, value, first] of [
      ["key", root.key, root === ROOTS[0]],
      ["scale", slug(scale.name), scale === SCALES[0]],
      ["position", position, position === POSITION_ITEMS[0].value],
    ] as const)
      if (first) next.delete(name);
      else next.set(name, value);
    window.history.replaceState(null, "", next.size ? `?${next}` : window.location.pathname);
  }, [root, scale, position]);
  const [notation, setNotation] = useState(true);
  // The fretboard shows first: the score is one click away.
  const [showScore, setShowScore] = useState(false);
  const [showBoard, setShowBoard] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const written = useMemo(() => scaleSong(root, scale, position), [root, scale, position]);
  const looped = useMemo(() => scaleSong(root, scale, position, true), [root, scale, position]);
  // With Loop on, the transport plays the looped song, and the score shows it.
  const transport = useTransport(written, looped);
  const { song } = transport;
  const { bars } = song.parts[0];
  const events = useMemo(() => timeline(bars), [bars]);
  const { pos, total, state, pause, setPos } = transport;
  // The positions in the order they play, each with its box.
  const runs = useMemo(
    () => positionsOf(root, scale, position).map((n) => ({ n, notes: scalePosition(root.key, scale, n) })),
    [root, scale, position],
  );
  // The neck shows all five boxes, also for one position: each place once, though the score plays each box up and
  // back down.
  const box = useMemo(
    () =>
      positionsOf(root, scale, "all")
        .flatMap((n) => scalePosition(root.key, scale, n))
        .filter((note, i, all) => all.findIndex((o) => o.string === note.string && o.fret === note.fret) === i),
    [root, scale],
  );
  const tonic = song.key.replace(/m$/, "");
  const active = events.findLastIndex((e) => e.start <= pos);
  const playing = events[active]?.event.notes[0];
  // The position that plays: each plays its box up and back down, so it holds twice its notes, less one.
  const runEnds = runs.map((_, i) => runs.slice(0, i + 1).reduce((sum, r) => sum + 2 * r.notes.length - 1, 0));
  const playingRun = runEnds.findIndex((end) => active < end);
  // The middle of the box that plays: a board wider than the screen keeps it in view.
  const focusFrets = (runs[playingRun] ?? runs[0]).notes.map((n) => n.fret);
  const focusX = (cx(Math.min(...focusFrets)) + cx(Math.max(...focusFrets))) / 2;
  const rootLabel = pretty(root.label);
  const positionLabel = POSITION_ITEMS.find((p) => p.value === position)!.label;
  // How fast the transport plays the scale, at a tempo.
  const rate = (tempo: number) => tempo / BPM;
  const bpm = Math.round(transport.speed * BPM);

  // A new key, scale or position is stopped, at its first note, with the top of the score in view.
  const show = (change: () => void) => {
    pause();
    setPos(0);
    change();
    scroller.current?.scrollTo({ top: 0 });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <main data-slot="page" className="flex min-h-0 flex-1 flex-col">
        {/* The title, the notes and the tempo stay in place. Only the score and the fretboard scroll, under them. */}
        <div data-slot="scale-head" className="shrink-0 px-(--margin) pt-4 pb-2">
          {/* The title with its notes, then the tempo: beside the title on the line of its text where there is room,
              else on a line of its own under the notes. The room left on the title's line goes after the title, so
              the tempo stands at the right end of that line, and at the left of a line of its own. */}
          <div className="flex flex-wrap items-baseline gap-x-5 gap-y-3">
            <div data-slot="scale-title" className="mr-auto flex max-w-full flex-col gap-2">
              {/* The title is three selects in one box: the key, the scale, then the position. */}
              <h1 data-slot="page-title" className="max-w-full text-3xl font-semibold tracking-tight">
                <span data-slot="title-picker" className="inline-flex max-w-full rounded-lg border">
                  <Select
                    items={ROOTS.map((r) => ({ value: r.key, label: pretty(r.label) }))}
                    value={root.key}
                    onValueChange={(k) => k !== null && show(() => setRoot(ROOTS.find((r) => r.key === k)!))}
                  >
                    <SelectTrigger aria-label="Key" data-field="key" className={TITLE_SELECT}>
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
                    <SelectTrigger aria-label="Scale" data-field="scale" className={cn(TITLE_SELECT, "border-l")}>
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
                  </Select>{" "}
                  <Select
                    items={POSITION_ITEMS}
                    value={position}
                    onValueChange={(p) => p !== null && show(() => setPosition(p))}
                  >
                    <SelectTrigger aria-label="Position" data-field="position" className={cn(TITLE_SELECT, "border-l")}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent data-title align="start" alignItemWithTrigger={false}>
                      {POSITION_ITEMS.map((p) => (
                        <SelectItem key={p.value} value={p.value}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </span>
              </h1>
              <ol className="flex flex-wrap gap-1.5" aria-label="Notes">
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
            </div>
            {/* The tempo is at the top right of the score, where a printed score has its tempo mark. */}
            <div data-slot="tempo" className="w-80 max-sm:w-full">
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
        </div>
        <div
          ref={scroller}
          data-slot="scroller"
          className="flex min-h-0 flex-1 flex-col overflow-y-auto px-(--margin) pb-2"
        >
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
          {/* The box of the position on the fretboard of the chord finder, or all five boxes. The note that plays has a ring. */}
          {showBoard && (
            <Fretboard
              focus={focusX}
              label={`The ${rootLabel} ${scale.name} scale, ${positionLabel.toLowerCase()}, on the fretboard. The roots are solid.`}
            >
              <Neck bare={box.map((n) => n.fret)} />
              {/* An outline around each box that plays, under the notes: all five, or the one position. The box that
                  plays now is drawn last, on top. */}
              {runs
                .filter((r, i) => runs.findIndex((o) => o.n === r.n) === i)
                .map((r) => ({ ...r, on: r.n === runs[playingRun]?.n }))
                .sort((a, b) => Number(a.on) - Number(b.on))
                .map((r) => (
                  <PositionBox key={r.n} notes={r.notes} label={`${r.n + 1}`} active={r.on} />
                ))}
              {/* The notes outside the box that plays are fainter: half as strong with all positions, a tenth with
                  one, which is all that plays. A disc of the paper under a faint note hides the string behind it. */}
              {box.map((n) => {
                const dim = !runs[playingRun]?.notes.some((o) => o.string === n.string && o.fret === n.fret);
                return (
                  <g key={`${n.string},${n.fret}`} data-slot="scale-note" data-dim={dim || undefined}>
                    {dim && <circle cx={cx(n.fret)} cy={y(n.string)} r={13} className="fill-background" />}
                    <g opacity={dim ? (position === "all" ? 0.5 : 0.1) : undefined}>
                      <NoteDot
                        s={n.string}
                        f={n.fret}
                        root={n.root}
                        name={nameIn(tonic, scale, TUNING[n.string] + n.fret)}
                        active={playing?.string === n.string && playing?.fret === n.fret}
                      />
                    </g>
                  </g>
                );
              })}
            </Fretboard>
          )}
        </div>
      </main>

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
