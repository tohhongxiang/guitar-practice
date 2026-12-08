"use client";

import { FileMusicIcon, GuitarIcon, ListMusicIcon } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { boxSpan, cx, FAINT, Neck, NoteDot, PositionBox, y } from "@/components/fretboard";
import { Fretboard } from "@/components/fretboard-frame";
import { Score } from "@/components/score";
import { Transport, type View } from "@/components/transport";
import { IconButton } from "@/components/ui/button";
import { Select, SelectValue } from "@/components/ui/select";
import { Tip } from "@/components/ui/tooltip";
import { usePosition, useTransport } from "@/components/use-transport";
import {
  nameIn,
  noteNames,
  POSITIONS,
  positionFret,
  pretty,
  type Root,
  ROOT_OPTIONS,
  ROOTS,
  SCALE_GROUPS,
  SCALES,
  type ScaleShape,
  STRING_NAMES,
  scaleKey,
  scalePosition,
  TUNING,
} from "@/lib/music";
import { along, eventAt, loadSong, timeline } from "@/lib/songs";
import { replaceQuery } from "@/lib/query";

const PER_BAR = 4;
const BPM = 120;
const ONE_POSITION_FAINT = 0.1;
const SCALE_OPTIONS = SCALE_GROUPS.flatMap((g) =>
  g.scales.map((s) => ({ value: s.name, label: s.name, group: g.name })),
);
const POSITION_ITEMS = [
  { value: "all", label: "All positions" },
  ...Array.from({ length: POSITIONS }, (_, n) => ({ value: `${n + 1}`, label: `Position ${n + 1}` })),
];
const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function positionsOf(root: Root, scale: ScaleShape, position: string) {
  if (position !== "all") return [Number(position) - 1];
  const up = Array.from({ length: POSITIONS }, (_, n) => n).sort(
    (a, b) => positionFret(root.key, scale, a) - positionFret(root.key, scale, b),
  );
  return [...up, ...up.slice(0, -1).reverse()];
}

function scaleSong(root: Root, scale: ScaleShape, position: string, loop = false) {
  const notes = positionsOf(root, scale, position).flatMap((n) => {
    const up = scalePosition(root.key, scale, n).map((note) => `${STRING_NAMES[note.string]}${note.fret}:4`);
    return [...up, ...up.slice(0, -1).reverse()];
  });
  if (loop && notes[0] === notes.at(-1)) notes.pop();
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

function WidestKeySpacer() {
  return ROOT_OPTIONS.map((k) => (
    <span
      key={k.value}
      aria-hidden
      data-label={k.label}
      className="invisible col-start-1 row-start-1 before:content-[attr(data-label)] max-md:hidden"
    />
  ));
}

export default function ScalesPage() {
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
    replaceQuery(next);
  }, [root, scale, position]);
  const [notation, setNotation] = useState(true);
  const [tab, setTab] = useState(true);
  const [showScore, setShowScore] = useState(false);
  const [showBoard, setShowBoard] = useState(true);
  const [viewToggled, setViewToggled] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const written = useMemo(() => scaleSong(root, scale, position), [root, scale, position]);
  const looped = useMemo(() => scaleSong(root, scale, position, true), [root, scale, position]);
  const transport = useTransport(written, looped);
  const { song } = transport;
  const { bars } = song.parts[0];
  const events = useMemo(() => timeline(bars), [bars]);
  const { total, state, pause, setPos } = transport;
  const runs = useMemo(
    () => positionsOf(root, scale, position).map((n) => ({ n, notes: scalePosition(root.key, scale, n) })),
    [root, scale, position],
  );
  const neckNotes = useMemo(
    () =>
      positionsOf(root, scale, "all")
        .flatMap((n) => scalePosition(root.key, scale, n))
        .filter((note, i, all) => all.findIndex((o) => o.string === note.string && o.fret === note.fret) === i),
    [root, scale],
  );
  const tonic = song.key.replace(/m$/, "");
  const noteAt = (pos: number) => eventAt(events, pos);
  const active = usePosition(transport, noteAt);
  const playing = events[active]?.event.notes[0];
  const runEnds = runs.map((_, i) => runs.slice(0, i + 1).reduce((sum, r) => sum + 2 * r.notes.length - 1, 0));
  const playingRun = runEnds.findIndex((end) => active < end);
  const focus = boxSpan((runs[playingRun] ?? runs[0]).notes.map((n) => n.fret));
  const rootLabel = pretty(root.label);
  const positionLabel = POSITION_ITEMS.find((p) => p.value === position)!.label;

  const restartWith = (change: () => void) => {
    pause();
    setPos(0);
    change();
    for (const box of [scroller.current, scroller.current?.parentElement]) box?.scrollTo({ top: 0 });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <main data-slot="page" data-page="scales" className="flex min-h-0 flex-1 flex-col">
        <div data-slot="scale-head" className="shrink-0 px-(--margin) pt-4 pb-2">
          <div data-slot="scale-title" className="grid items-center gap-x-5 gap-y-2">
            <h1 data-slot="page-title" className="max-w-full">
              <span data-slot="title-picker" className="inline-flex max-w-full border">
                <Select
                  aria-label="Key"
                  data-field="key"
                  options={ROOT_OPTIONS}
                  value={root.key}
                  onChange={(k) => restartWith(() => setRoot(ROOTS.find((r) => r.key === k)!))}
                  inTitle
                >
                  <span className="grid">
                    <WidestKeySpacer />
                    <SelectValue className="col-start-1 row-start-1" />
                  </span>
                </Select>{" "}
                <Select
                  aria-label="Scale"
                  data-field="scale"
                  options={SCALE_OPTIONS}
                  value={scale.name}
                  onChange={(n) => restartWith(() => setScale(SCALES.find((x) => x.name === n)!))}
                  inTitle
                />{" "}
                <Select
                  aria-label="Position"
                  data-field="position"
                  options={POSITION_ITEMS}
                  value={position}
                  onChange={(p) => restartWith(() => setPosition(p))}
                  inTitle
                />
              </span>
            </h1>
            <ol className="flex flex-wrap gap-1.5" aria-label="Notes">
              {noteNames(tonic, scale).map((n, i) => (
                <li key={n} data-slot="note-chip" data-root={i === 0 || undefined}>
                  {n}
                </li>
              ))}
            </ol>
            <div data-slot="scale-views" className="flex gap-2">
              {(
                [
                  ["Notation and tab", FileMusicIcon, showScore, setShowScore],
                  ["Fretboard", GuitarIcon, showBoard, setShowBoard],
                ] as const
              ).map(([label, Icon, on, set]) => (
                <Tip key={label} label={`${on ? "Hide" : "Show"} ${label.toLowerCase()}`}>
                  <IconButton
                    label={label}
                    aria-pressed={on}
                    className="border"
                    onClick={() => {
                      setViewToggled(true);
                      set((shown) => !shown);
                    }}
                  >
                    <Icon />
                  </IconButton>
                </Tip>
              ))}
            </div>
          </div>
        </div>
        <div
          ref={scroller}
          data-slot="scroller"
          data-toggled={viewToggled || undefined}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto px-(--margin) pb-2"
        >
          {showScore && (
            <Score
              song={song}
              bars={bars}
              notation={notation}
              tab={tab}
              playhead={transport}
              noteAt={noteAt}
              passed={(pos) => along(events, pos)}
              follow={state === "playing"}
              section={transport.section}
              onSection={transport.setSection}
              onClear={transport.clearSection}
              onSeek={(i) => {
                pause();
                setPos(events[i].start);
              }}
              barMin={120}
              tempo={false}
            />
          )}
          {showBoard && (
            <Fretboard
              focus={focus}
              label={`The ${rootLabel} ${scale.name} scale, ${positionLabel.toLowerCase()}, on the fretboard. The roots are solid.`}
            >
              <Neck bare={neckNotes.map((n) => n.fret)} />
              {runs
                .filter((r, i) => runs.findIndex((o) => o.n === r.n) === i)
                .map((r) => ({ ...r, on: r.n === runs[playingRun]?.n }))
                .sort((a, b) => Number(a.on) - Number(b.on))
                .map((r) => (
                  <PositionBox key={r.n} notes={r.notes} label={`${r.n + 1}`} active={r.on} />
                ))}
              {neckNotes.map((n) => {
                const dim = !runs[playingRun]?.notes.some((o) => o.string === n.string && o.fret === n.fret);
                return (
                  <g key={`${n.string},${n.fret}`} data-slot="scale-note" data-dim={dim || undefined}>
                    {dim && <circle cx={cx(n.fret)} cy={y(n.string)} r={13} className="fill-paper" />}
                    <g opacity={dim ? (position === "all" ? FAINT : ONE_POSITION_FAINT) : undefined}>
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
        views={
          [
            {
              label: "Notation",
              icon: FileMusicIcon,
              on: notation,
              shortcut: "N",
              disabled: !showScore || (notation && !tab),
              onToggle: () => setNotation((on) => !on),
            },
            {
              label: "Tab",
              icon: ListMusicIcon,
              on: tab,
              shortcut: "T",
              disabled: !showScore || (tab && !notation),
              onToggle: () => setTab((on) => !on),
            },
          ] satisfies View[]
        }
        noScore={!showScore}
        speedMenu={{ bpm: BPM }}
      />
    </div>
  );
}
