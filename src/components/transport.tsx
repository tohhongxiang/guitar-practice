"use client";

import {
  ChevronDownIcon,
  ChevronUpIcon,
  GaugeIcon,
  ListMusicIcon,
  type LucideIcon,
  MetronomeIcon,
  CheckIcon,
  EyeIcon,
  MinusIcon,
  PlusIcon,
  RepeatIcon,
  RotateCcwIcon,
  Volume1Icon,
  Volume2Icon,
  VolumeXIcon,
  XIcon,
} from "lucide-react";
import { Drawer } from "@base-ui/react/drawer";
import { useRef, useState, useSyncExternalStore } from "react";
import { type Bar, barName, barNumber, barStarts, type Section } from "@/lib/songs";
import { Button, IconButton, PlayButton } from "@/components/ui/button";
import { POPOVER_GAP, Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Tip } from "@/components/ui/tooltip";
import { capital, cn } from "@/lib/utils";
import { useHotkeys } from "./use-hotkeys";
import { type TransportControls, useCount, usePosition } from "./use-transport";

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2];
const SPEED_ABOVE_SEEK_ROW_REM = 3.75;
const speedPopoverOffset = () =>
  POPOVER_GAP + SPEED_ABOVE_SEEK_ROW_REM * parseFloat(getComputedStyle(document.documentElement).fontSize);

const times = (s: number) => `${Number(s.toFixed(2))}×`;
const FACTOR = {
  name: "Playback speed",
  min: SPEEDS[0],
  max: SPEEDS[SPEEDS.length - 1],
  step: 0.05,
  slide: 0.05,
  show: times,
};
const TEMPO = { name: "Tempo", min: 60, max: 300, step: 5, slide: 1, show: (bpm: number) => `${bpm} bpm` };

const barsOf = (bars: Bar[], { from, to }: Section) =>
  from === to
    ? barName(bars, from)
    : bars[from].pickup
      ? `pickup to ${barName(bars, to)}`
      : `bars ${barNumber(bars, from)}–${barNumber(bars, to)}`;
const barsCaption = (bars: Bar[], { from, to }: Section) =>
  from === to ? capital(barName(bars, from)) : `${barNumber(bars, from)}–${barNumber(bars, to)}`;

const BAR_KEYS: Record<string, number> = { PageUp: 1, PageDown: -1 };
const SHIFT_BAR_KEYS: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function SeekBar({
  transport,
  label,
  valueText,
}: {
  transport: TransportControls;
  label: string;
  valueText: (pos: number) => string;
}) {
  const { song, total, seconds, playing, pause, getPos, setPos, start } = transport;
  const step = Math.max(1 / 4, total / 1000);
  const pos = usePosition(transport, (p) => (playing ? Math.floor(p / step) * step : p));
  const wasPlaying = useRef(false);
  const seek = (v: number) => {
    if (playing) {
      wasPlaying.current = true;
      pause();
    }
    setPos(v);
  };
  const commit = (v: number) => {
    if (wasPlaying.current) start(v);
    wasPlaying.current = false;
  };
  const stepBar = (e: React.KeyboardEvent) => {
    const direction = BAR_KEYS[e.key] ?? (e.shiftKey ? SHIFT_BAR_KEYS[e.key] : undefined);
    if (!direction) return;
    e.preventDefault();
    const starts = barStarts(song.parts[0].played);
    const pos = getPos();
    const to =
      direction > 0 ? (starts.find((s) => s > pos + 1e-6) ?? total) : (starts.findLast((s) => s < pos - 1e-6) ?? 0);
    seek(to);
    commit(to);
  };
  return (
    <div data-slot="seek" className="flex items-center gap-3 text-xs">
      <span className="text-right">{clock(seconds(pos))}</span>
      <Slider
        className="flex-1"
        min={0}
        max={total}
        step={1}
        value={pos}
        label={label}
        valueText={valueText}
        onKeyDownCapture={stepBar}
        onValueChange={seek}
        onValueCommitted={commit}
      />
      <span>−{clock(seconds(total) - seconds(pos))}</span>
    </div>
  );
}

const phoneWidth = () => getComputedStyle(document.documentElement).getPropertyValue("--breakpoint-md");
let sheetQuery: string | undefined;
const sheetMedia = () => window.matchMedia((sheetQuery ??= `(hover: none), (width < ${phoneWidth()})`));
const subscribeSheet = (onChange: () => void) => {
  const mq = sheetMedia();
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const useSheet = () =>
  useSyncExternalStore(
    subscribeSheet,
    () => sheetMedia().matches,
    () => false,
  );

function Sheet({
  trigger,
  title,
  children,
  onKeyDown,
}: {
  trigger: React.ReactElement;
  title: string;
  children: React.ReactNode;
  onKeyDown?: React.KeyboardEventHandler;
}) {
  return (
    <Drawer.Root>
      <Drawer.Trigger render={trigger} />
      <Drawer.Portal>
        <Drawer.Backdrop data-slot="drawer-backdrop" />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end">
          <Drawer.Popup
            data-slot="sheet"
            onKeyDown={onKeyDown}
            className="w-full border-t px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:[transform:translateY(100%)] data-starting-style:[transform:translateY(100%)] data-swiping:select-none"
          >
            <Drawer.Content className="mx-auto flex w-full max-w-md flex-col gap-4">
              <div data-slot="sheet-handle" aria-hidden className="mx-auto h-1 w-10 rounded-full" />
              <Drawer.Title data-slot="sheet-title">{title}</Drawer.Title>
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

export function useOpenControl() {
  const [open, setOpen] = useState<string | null>(null);
  const mouse = (e: React.PointerEvent) => e.pointerType === "mouse";
  return {
    row: { onPointerLeave: (e: React.PointerEvent) => mouse(e) && setOpen(null) },
    plain: { onPointerEnter: (e: React.PointerEvent) => mouse(e) && setOpen(null) },
    control: (name: string) => ({ active: open === name, onActivate: () => setOpen(name) }),
  };
}

export function VolumeControl({
  label,
  value,
  onChange,
  onMute,
  open = false,
  active = false,
  onActivate,
  icon,
  caption,
  "aria-keyshortcuts": keys,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  onMute: () => void;
  open?: boolean;
  active?: boolean;
  onActivate?: () => void;
  icon?: LucideIcon;
  caption?: string;
  "aria-keyshortcuts"?: string;
}) {
  const sheet = useSheet();
  const Icon = icon ?? (value === 0 ? VolumeXIcon : value < 0.5 ? Volume1Icon : Volume2Icon);
  const muteLabel = `${value === 0 ? "Unmute" : "Mute"} ${label}`;
  const channel = caption && (caption.toLowerCase() === label.toLowerCase() ? caption : `${caption}: ${label}`);
  const muteButton = (captioned: boolean) => (
    <IconButton
      label={(captioned && channel) || muteLabel}
      caption={captioned ? caption : undefined}
      aria-pressed={captioned && caption ? value > 0 : undefined}
      aria-keyshortcuts={captioned ? keys : undefined}
      onClick={onMute}
    >
      <Icon />
    </IconButton>
  );
  const slider = (
    <Slider
      min={0}
      max={1}
      step={0.01}
      value={value}
      label={`${label} volume`}
      valueText={(v) => `${Math.round(v * 100)}%`}
      onValueChange={onChange}
    />
  );

  if (sheet && !open)
    return (
      <Sheet
        title={`${caption ?? label} volume`}
        trigger={
          <IconButton
            label={`${channel || label} volume`}
            caption={caption}
            aria-keyshortcuts={keys}
            data-audible={caption ? value > 0 : undefined}
            data-slot="volume"
          >
            <Icon />
          </IconButton>
        }
      >
        <div className="flex items-center gap-3">
          {muteButton(false)}
          <div className="flex-1">{slider}</div>
          <span data-slot="volume-value" className="w-10 text-right text-sm tabular-nums">
            {Math.round(value * 100)}%
          </span>
        </div>
      </Sheet>
    );

  return (
    <div
      data-slot="volume"
      data-open={active || undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && onActivate?.()}
      className="flex items-center rounded-full transition-colors"
    >
      <Tip label={muteLabel}>{muteButton(true)}</Tip>
      <div
        className={cn(
          "w-0 overflow-hidden transition-[width] duration-150 ease-in-out in-[[data-slot=volume]:has(:focus-visible)]:w-24",
          (open || active) && "w-24",
        )}
      >
        <div className="w-24 pr-4 pl-1">{slider}</div>
      </div>
    </div>
  );
}

function PartsMenu({
  transport: { song, volumes, setPartVolume, toggleMute },
  part,
  onPart,
}: {
  transport: TransportControls;
  part: number;
  onPart: (part: number) => void;
}) {
  const parts = song.parts;
  if (parts.length < 2) return null;
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            data-slot="parts-button"
            className="h-10 max-w-full justify-self-start px-4 folds:in-data-folded:hidden @5xl:mb-1"
          >
            <ListMusicIcon />
            <span className="truncate text-ink">{parts[part].name}</span>
            <ChevronUpIcon />
          </Button>
        }
      />
      <PopoverContent side="top" align="start" className="w-80 max-w-[calc(100vw-2rem)] p-2">
        <ul aria-label="Parts" className="max-h-72 overflow-y-auto">
          {parts.map((p, i) => (
            <li key={i} data-slot="part" className="flex items-center gap-1 transition-colors">
              <button
                onClick={() => onPart(i)}
                aria-pressed={i === part}
                className="flex min-w-0 flex-1 items-center rounded-md px-3 py-2 text-left text-sm"
              >
                <span data-slot="part-name" className="line-clamp-2 wrap-anywhere">
                  {p.name}
                </span>
              </button>
              <VolumeControl
                label={p.name}
                value={volumes[i]}
                onChange={(v) => setPartVolume(i, v)}
                onMute={() => toggleMute(i)}
                open
              />
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function SpeedMenu({
  transport: { speed, setSpeed, changeSpeed },
  bpm,
}: {
  transport: TransportControls;
  bpm?: number;
}) {
  const { name, min, max, step, slide, show } = bpm ? TEMPO : FACTOR;
  const per = bpm ?? 1;
  const value = Math.round(speed * per * 100) / 100;
  const change = (v: number) => changeSpeed(Math.round(Math.min(max, Math.max(min, v)) * 100) / 100 / per);
  const slower = () => change(value - step);
  const faster = () => change(value + step);
  const keys: Record<string, () => void> = { "<": slower, ",": slower, ">": faster, ".": faster };
  useHotkeys(keys);
  const onKeyDown = (e: React.KeyboardEvent) => !e.repeat && keys[e.key]?.();
  const sheet = useSheet();
  const trigger = (
    <IconButton label={name} caption={show(value)} aria-pressed={speed !== 1} aria-keyshortcuts="< >">
      <GaugeIcon />
    </IconButton>
  );
  const panel = (
    <>
      <p data-slot="speed-value" className="text-center tabular-nums">
        {show(value)}
      </p>
      <div className="flex items-center gap-3">
        <Button variant="secondary" size="icon" aria-label="Slower" onClick={slower}>
          <MinusIcon />
        </Button>
        <Slider
          min={min}
          max={max}
          step={slide}
          value={value}
          label={name}
          valueText={(v) => (bpm ? show(v) : `${v.toFixed(2)} times`)}
          onValueChange={(v) => setSpeed(v / per)}
          onValueCommitted={change}
        />
        <Button variant="secondary" size="icon" aria-label="Faster" onClick={faster}>
          <PlusIcon />
        </Button>
      </div>
      {!bpm && (
        <div data-slot="speed-presets" className="grid grid-cols-6">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => change(s)}
              aria-pressed={speed === s}
              className="flex flex-col items-center py-1.5 text-xs transition-colors"
            >
              {times(s)}
            </button>
          ))}
        </div>
      )}
    </>
  );
  if (sheet)
    return (
      <Sheet title={name} trigger={trigger} onKeyDown={onKeyDown}>
        {panel}
      </Sheet>
    );
  return (
    <Popover>
      <Tip label={`${name} (${show(value)})`}>
        <PopoverTrigger render={trigger} />
      </Tip>
      <PopoverContent side="top" sideOffset={speedPopoverOffset} className="gap-4 p-4" onKeyDown={onKeyDown}>
        <p className="text-sm">{name}</p>
        {panel}
      </PopoverContent>
    </Popover>
  );
}

export type View = {
  label: string;
  icon: LucideIcon;
  on: boolean;
  shortcut: string;
  onToggle: () => void;
  disabled?: boolean;
};

function ViewMenu({ views }: { views: View[] }) {
  const keys = Object.fromEntries(views.map((v) => [v.shortcut, () => !v.disabled && v.onToggle()]));
  useHotkeys(keys);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const act = keys[e.key.toUpperCase()];
    if (!act) return;
    e.preventDefault();
    act();
  };
  const sheet = useSheet();
  const shown = views.filter((v) => v.on).length;
  const trigger = (
    <IconButton label="View" caption="View" aria-keyshortcuts={views.map((v) => v.shortcut).join(" ")}>
      <EyeIcon />
    </IconButton>
  );
  const list = (
    <ul aria-label="Views" className="flex flex-col">
      {views.map(({ label, icon: Icon, on, shortcut, onToggle, disabled }) => (
        <li key={label}>
          <button
            data-slot="view-option"
            aria-label={label}
            aria-pressed={on}
            aria-keyshortcuts={shortcut}
            disabled={disabled}
            onClick={onToggle}
            className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors disabled:opacity-50"
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className="flex-1">{label}</span>
            <kbd data-slot="view-key" className="text-xs">
              {shortcut}
            </kbd>
            <CheckIcon className={cn("size-4 shrink-0", !on && "invisible")} aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
  if (sheet)
    return (
      <Sheet title="View" trigger={trigger} onKeyDown={onKeyDown}>
        {list}
      </Sheet>
    );
  return (
    <Popover>
      <Tip label={`View (${shown} of ${views.length} shown)`}>
        <PopoverTrigger render={trigger} />
      </Tip>
      <PopoverContent side="top" align="end" className="w-60 p-2" onKeyDown={onKeyDown}>
        {list}
      </PopoverContent>
    </Popover>
  );
}

function CountingPlayButton({
  transport,
  ...props
}: { transport: TransportControls } & Omit<React.ComponentProps<typeof PlayButton>, "count">) {
  const count = useCount(transport);
  return <PlayButton {...props} count={count} />;
}

export function Transport({
  transport,
  part = 0,
  label,
  valueText,
  views,
  noScore = false,
  onPart,
  speedMenu = false,
  videoLoading = false,
}: {
  transport: TransportControls;
  part?: number;
  label: string;
  valueText: (pos: number) => string;
  views: View[];
  noScore?: boolean;
  onPart?: (part: number) => void;
  speedMenu?: boolean | { bpm: number };
  videoLoading?: boolean;
}) {
  const { state, playing, loop, setLoop, section, play, pause, restart, volumes, metronome, setPlayButton } = transport;
  const { bars } = transport.song.parts[0];
  const [folded, setFolded] = useState(false);
  const controls = useOpenControl();
  const toggle = () => {
    if (playing) return pause();
    if (videoLoading) return;
    play();
    setFolded(true);
  };
  useHotkeys({
    Space: toggle,
    R: restart,
    M: () => transport.toggleMute(part),
    C: () => transport.toggleMute("metronome"),
    L: () => setLoop(!loop),

    "[": () => transport.markSection("from"),
    "]": () => transport.markSection("to"),
    Escape: section && transport.clearSection,
  });

  return (
    <footer data-slot="transport" data-folded={folded || undefined} className="@container shrink-0 pt-4">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 @5xl:items-end">
        {onPart && <PartsMenu transport={transport} part={part} onPart={onPart} />}
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-3">
          <CountingPlayButton
            transport={transport}
            ref={setPlayButton}
            playing={playing}
            loading={state === "loading" || videoLoading}
            tip="Play (after a one-bar count-in)"
            aria-keyshortcuts="Space"
            className="z-1 col-span-full row-start-2 justify-self-center"
            disabled={videoLoading}
            onClick={toggle}
          />
          <div data-slot="seek-row" className="col-span-full row-start-1 flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <SeekBar transport={transport} label={label} valueText={valueText} />
            </div>
            <IconButton
              label={folded ? "Show tools" : "Hide tools"}
              aria-expanded={!folded}
              data-slot="fold-button"
              className="hidden folds:inline-flex"
              onClick={() => setFolded((on) => !on)}
            >
              {folded ? <ChevronUpIcon /> : <ChevronDownIcon />}
            </IconButton>
          </div>

          <div
            data-slot="transport-tools"
            className="col-span-full row-start-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center"
          >
            <div {...controls.row} className="flex items-center">
              <IconButton label="Restart" caption="Restart" aria-keyshortcuts="R" {...controls.plain} onClick={restart}>
                <RotateCcwIcon />
              </IconButton>
              <VolumeControl
                label={transport.song.parts[part].name}
                value={volumes[part]}
                onChange={(v) => transport.setPartVolume(part, v)}
                onMute={() => transport.toggleMute(part)}
                caption="Guitar"
                aria-keyshortcuts="M"
                {...controls.control("volume")}
              />
              <VolumeControl
                label="Click"
                icon={MetronomeIcon}
                value={metronome}
                onChange={transport.setMetronome}
                onMute={() => transport.toggleMute("metronome")}
                caption="Click"
                aria-keyshortcuts="C"
                {...controls.control("metronome")}
              />
            </div>

            <span aria-hidden className="size-12" />

            <div data-slot="tools-end" className="flex items-center justify-end">
              <Tip
                label={
                  section
                    ? `${loop ? "Play" : "Loop"} ${barsOf(bars, section)}${loop ? " once" : ""}`
                    : `${loop ? "Stop at the end" : "Loop the song"}. To loop some bars, drag across them in the score, or press [ and ] at their two ends.`
                }
              >
                <IconButton
                  label={section ? `Loop ${barsOf(bars, section)}` : "Loop"}
                  caption={section ? barsCaption(bars, section) : "Loop"}
                  aria-pressed={loop}
                  aria-keyshortcuts="L"
                  onClick={() => setLoop(!loop)}
                >
                  <RepeatIcon />
                </IconButton>
              </Tip>
              {speedMenu && <SpeedMenu transport={transport} bpm={speedMenu === true ? undefined : speedMenu.bpm} />}
              <ViewMenu views={views} />
            </div>
          </div>
        </div>
      </div>
      {loop && !section && !noScore && <p data-slot="loop-hint">Drag across bars to loop them</p>}
      {section && (
        <button
          data-slot="section-tag"
          aria-label={`Clear ${barsOf(bars, section)}`}
          aria-keyshortcuts="Escape"
          onClick={transport.clearSection}
        >
          <span>{capital(barsOf(bars, section))}</span>
          <XIcon aria-hidden />
        </button>
      )}
      <p role="status" className="sr-only">
        {section && `Section: ${barsOf(bars, section)}`}
      </p>
    </footer>
  );
}
