"use client";

import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  GaugeIcon,
  ListMusicIcon,
  LoaderIcon,
  type LucideIcon,
  MinusIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  Volume1Icon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Part, Song } from "@/lib/songs";
import { cn } from "@/lib/utils";

// "icon-button" is a plain class, a hook for the design themes. Its data-caption shows as a label under it (globals.css),
// because a touch screen shows no tooltip.
export const ICON_BUTTON =
  "icon-button size-10 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground aria-pressed:text-primary aria-pressed:hover:text-primary aria-pressed:[&_svg]:stroke-[2.75] [&_svg:not([class*='size-'])]:size-5";

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2];
const SPEED_MIN = SPEEDS[0];
const SPEED_MAX = SPEEDS[SPEEDS.length - 1];
const SPEED_STEP = 0.05;

/** A speed as it is written everywhere: "1×", "0.75×". */
const times = (s: number) => `${Number(s.toFixed(2))}×`;
const clampSpeed = (s: number) => Math.round(Math.min(SPEED_MAX, Math.max(SPEED_MIN, s)) * 100) / 100;

/** Links between a song's versions, the first being the default; nothing for a song with only one. */
export function VersionSwitch({ versions, current }: { versions: Song[]; current: Song }) {
  if (versions.length < 2) return null;
  return (
    <nav aria-label="Versions" data-slot="versions" className="mt-3 flex flex-wrap gap-1">
      {versions.map(({ slug, version }, i) => (
        <Link
          key={version}
          href={i ? `/songs/${slug}/${version}` : `/songs/${slug}`}
          aria-current={version === current.version ? "page" : undefined}
          className="rounded-md px-3 py-1 text-sm capitalize transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-[current=page]:bg-muted aria-[current=page]:font-semibold"
        >
          {version.replaceAll("-", " ")}
        </Link>
      ))}
    </nav>
  );
}

export function Tip({ label, children }: { label: string; children: React.ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** Seconds as m:ss. */
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The position slider, with the time played on its left and the time left on its right. */
export function SeekBar({
  pos,
  total,
  label,
  valueText,
  elapsed,
  remaining,
  playing,
  pause,
  setPos,
  resume,
}: {
  pos: number;
  total: number;
  label: string;
  valueText: (pos: number) => string;
  /** Seconds played, and seconds left. */
  elapsed: number;
  remaining: number;
  playing: boolean;
  pause: () => void;
  setPos: (pos: number) => void;
  /** Starts again from where a drag ended, when the drag began during playback. */
  resume: (pos: number) => void;
}) {
  const wasPlaying = useRef(false);
  return (
    <div data-slot="seek" className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
      <span className="w-9 text-right">{clock(elapsed)}</span>
      <Slider
        className="flex-1 text-foreground"
        min={0}
        max={total}
        step={1}
        value={pos}
        label={label}
        valueText={valueText}
        onValueChange={(v) => {
          if (playing) {
            wasPlaying.current = true;
            pause();
          }
          setPos(v);
        }}
        onValueCommitted={(v) => {
          if (wasPlaying.current) resume(v);
          wasPlaying.current = false;
        }}
      />
      <span className="w-9">−{clock(remaining)}</span>
    </div>
  );
}

/** The round play and pause button. It shows the count-in number or a spinner in place of the icon. */
export function PlayButton({
  playing,
  loading = false,
  count = null,
  tip = "Play",
  disabled = false,
  onClick,
}: {
  playing: boolean;
  loading?: boolean;
  count?: number | null;
  tip?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Tip label={playing ? "Pause" : tip}>
      <Button
        aria-label={playing ? "Pause" : "Play"}
        onClick={onClick}
        disabled={disabled}
        data-slot="play-button"
        className="size-12 rounded-full bg-primary text-primary-foreground hover:scale-105 hover:bg-primary active:scale-95 [&_svg:not([class*='size-'])]:size-5"
      >
        {count ? (
          <span className="text-lg font-bold tabular-nums">{count}</span>
        ) : loading ? (
          <LoaderIcon className="animate-spin" />
        ) : playing ? (
          <PauseIcon className="fill-current" />
        ) : (
          <PlayIcon className="translate-x-px fill-current" />
        )}
      </Button>
    </Tip>
  );
}

// A touch screen has no hover, so there a volume button opens its slider in a popover.
const touchQuery = "(hover: none)";
const subscribeTouch = (onChange: () => void) => {
  const mq = window.matchMedia(touchQuery);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const useTouch = () =>
  useSyncExternalStore(
    subscribeTouch,
    () => window.matchMedia(touchQuery).matches,
    () => false,
  );

/**
 * Which volume control of a row is open. A control opens when the mouse reaches it and stays open until the mouse
 * reaches another control of the row or leaves the row. Closing on leave would slide the next control away from
 * under the mouse, as the open slider shrinks.
 */
export function useOpenControl() {
  const [open, setOpen] = useState<string | null>(null);
  const mouse = (e: React.PointerEvent) => e.pointerType === "mouse";
  return {
    row: { onPointerLeave: (e: React.PointerEvent) => mouse(e) && setOpen(null) },
    /** For a button with no slider, such as Restart: reaching it closes the open slider. */
    plain: { onPointerEnter: (e: React.PointerEvent) => mouse(e) && setOpen(null) },
    control: (name: string) => ({ active: open === name, onActivate: () => setOpen(name) }),
  };
}

export function VolumeControl({
  label,
  value,
  onChange,
  open = false,
  active = false,
  onActivate,
  icon,
  caption,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  /** Always open, as in the parts menu. */
  open?: boolean;
  /** Open while the mouse is on it or next to it (see useOpenControl). */
  active?: boolean;
  onActivate?: () => void;
  icon?: LucideIcon;
  /** The label under the button, in the transport. */
  caption?: string;
}) {
  const unmuted = useRef(1);
  const touch = useTouch();
  const Icon = icon ?? (value === 0 ? VolumeXIcon : value < 0.5 ? Volume1Icon : Volume2Icon);
  const muteLabel = `${value === 0 ? "Unmute" : "Mute"} ${label}`;
  // In the transport the button is the on/off switch of a channel, as Loop is: its name is the channel, pressed when it sounds.
  const channel = caption && (caption.toLowerCase() === label.toLowerCase() ? caption : `${caption}: ${label}`);
  const mute = (
    <Button
      variant="ghost"
      size="icon"
      aria-label={channel || muteLabel}
      aria-pressed={caption ? value > 0 : undefined}
      data-caption={caption}
      className={ICON_BUTTON}
      onClick={() => {
        if (value > 0) unmuted.current = value;
        onChange(value > 0 ? 0 : unmuted.current);
      }}
    >
      <Icon />
    </Button>
  );
  const slider = (
    <Slider
      className="text-foreground"
      min={0}
      max={1}
      step={0.01}
      value={value}
      label={`${label} volume`}
      valueText={(v) => `${Math.round(v * 100)}%`}
      onValueChange={onChange}
    />
  );

  if (touch && !open)
    return (
      <Popover>
        <PopoverTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              // It opens a slip, so it is not a toggle: the mute button on the slip is. The name starts with the word
              // under the button, so a speech command can say what the eye reads (WCAG 2.5.3).
              aria-label={`${channel || label} volume`}
              data-audible={caption ? value > 0 : undefined}
              data-slot="volume"
              data-caption={caption}
              className={ICON_BUTTON}
            >
              <Icon />
            </Button>
          }
        />
        <PopoverContent side="top" className="w-64 flex-row items-center gap-2 p-2 pr-4">
          {mute}
          {caption && (
            <span data-slot="volume-label" className="hidden" aria-hidden>
              {caption} {Math.round(value * 100)}%
            </span>
          )}
          <div className="flex-1">{slider}</div>
        </PopoverContent>
      </Popover>
    );

  return (
    <div
      data-slot="volume"
      data-open={open || active || undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && onActivate?.()}
      className="group/volume flex items-center rounded-full transition-colors data-open:bg-muted has-focus-visible:bg-muted"
    >
      <Tip label={muteLabel}>{mute}</Tip>
      <div
        className={cn(
          "w-0 overflow-hidden transition-[width] duration-150 ease-in-out group-has-focus-visible/volume:w-24",
          (open || active) && "w-24",
        )}
      >
        {/* Hidden here; a design theme can show it on the slider's slip. The slider says its own value to a screen reader. */}
        {caption && (
          <span data-slot="volume-label" className="hidden" aria-hidden>
            {caption} {Math.round(value * 100)}%
          </span>
        )}
        <div className="w-24 pr-4 pl-1">{slider}</div>
      </div>
    </div>
  );
}

/** The button that folds the transport to its seek bar and Play button. It shows on a phone only. */
export function FoldButton({ folded, onClick }: { folded: boolean; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label="All player controls"
      aria-expanded={!folded}
      data-slot="fold-button"
      className={cn(ICON_BUTTON, "aria-expanded:bg-transparent md:hidden")}
      onClick={onClick}
    >
      {folded ? <ChevronUpIcon /> : <ChevronDownIcon />}
    </Button>
  );
}

export function PartsMenu({
  parts,
  part,
  onPart,
  volumes,
  onVolume,
  className,
}: {
  className?: string;
  parts: Part[];
  part: number;
  onPart: (part: number) => void;
  volumes: number[];
  onVolume: (part: number, level: number) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            data-slot="parts-button"
            className={cn(
              "h-10 max-w-full justify-self-start rounded-full px-4 text-muted-foreground hover:text-foreground @5xl:col-start-1 @5xl:row-start-1 @5xl:mb-1",
              className,
            )}
          >
            <ListMusicIcon />
            <span className="truncate text-foreground">{parts[part].name}</span>
            <ChevronUpIcon />
          </Button>
        }
      />
      <PopoverContent side="top" align="start" className="w-80 p-2">
        <ul aria-label="Parts" className="max-h-72 overflow-y-auto">
          {parts.map((p, i) => (
            <li key={i} className="flex items-center gap-1">
              <button
                onClick={() => onPart(i)}
                aria-pressed={i === part}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-2 text-left text-sm transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-pressed:font-semibold"
              >
                <CheckIcon className={cn("size-4 shrink-0", i !== part && "invisible")} />
                <span className="truncate">{p.name}</span>
              </button>
              <VolumeControl label={p.name} value={volumes[i]} onChange={(v) => onVolume(i, v)} open />
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function SpeedMenu({
  speed,
  onSlide,
  onChange,
}: {
  speed: number;
  onSlide: (speed: number) => void;
  onChange: (speed: number) => void;
}) {
  const change = (s: number) => onChange(clampSpeed(s));
  return (
    <Popover>
      <Tip label={`Playback speed (${times(speed)})`}>
        <PopoverTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              aria-label="Playback speed"
              aria-pressed={speed !== 1}
              data-caption={times(speed)}
              className={ICON_BUTTON}
            >
              <GaugeIcon />
            </Button>
          }
        />
      </Tip>
      <PopoverContent side="top" align="end" className="w-80 gap-4 p-4">
        <p className="text-sm font-medium">Playback speed</p>
        <p className="text-center text-2xl font-semibold tabular-nums">{times(speed)}</p>
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="icon"
            className="rounded-full"
            aria-label="Slower"
            onClick={() => change(speed - SPEED_STEP)}
          >
            <MinusIcon />
          </Button>
          <Slider
            min={SPEED_MIN}
            max={SPEED_MAX}
            step={SPEED_STEP}
            value={speed}
            label="Playback speed"
            valueText={(v) => `${v.toFixed(2)} times`}
            onValueChange={onSlide}
            onValueCommitted={change}
          />
          <Button
            variant="secondary"
            size="icon"
            className="rounded-full"
            aria-label="Faster"
            onClick={() => change(speed + SPEED_STEP)}
          >
            <PlusIcon />
          </Button>
        </div>
        <div className="grid grid-cols-6 gap-1.5">
          {SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => change(s)}
              aria-pressed={speed === s}
              className="flex flex-col items-center rounded-full bg-muted py-1.5 text-xs font-medium transition-colors hover:bg-foreground/15 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-pressed:bg-foreground aria-pressed:text-background"
            >
              {times(s)}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
