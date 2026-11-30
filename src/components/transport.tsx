"use client";

import {
  ChevronDownIcon,
  ChevronUpIcon,
  GaugeIcon,
  ListMusicIcon,
  LoaderIcon,
  type LucideIcon,
  MetronomeIcon,
  MinusIcon,
  MusicIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  RepeatIcon,
  RotateCcwIcon,
  Volume1Icon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react";
import { Drawer } from "@base-ui/react/drawer";
import { useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { TransportControls } from "./use-transport";

// "icon-button" is a hook for the design (transport.css), which shows its data-caption as a label under it.
export const ICON_BUTTON =
  "icon-button size-10 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground aria-pressed:text-primary aria-pressed:hover:text-primary aria-pressed:[&_svg]:stroke-[2.75] [&_svg:not([class*='size-'])]:size-5";

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2];
const SPEED_MIN = SPEEDS[0];
const SPEED_MAX = SPEEDS[SPEEDS.length - 1];
const SPEED_STEP = 0.05;

/** A speed as it is written everywhere: "1×", "0.75×". */
const times = (s: number) => `${Number(s.toFixed(2))}×`;
const clampSpeed = (s: number) => Math.round(Math.min(SPEED_MAX, Math.max(SPEED_MIN, s)) * 100) / 100;

/** A tooltip over a control. With no label, the control alone: its caption already says what the tooltip would. */
function Tip({ label, children }: { label?: string; children: React.ReactElement }) {
  if (!label) return children;
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/** Seconds as m:ss. */
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The position slider, with the time played on its left and the time left on its right. */
function SeekBar({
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
  tip,
  disabled = false,
  onClick,
}: {
  playing: boolean;
  loading?: boolean;
  count?: number | null;
  /** The tooltip while it is stopped. None where the word under the button says "Play". */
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

// A touch screen has no hover, and a phone has no room beside a button: there a volume or the speed opens a sheet.
const PHONE = "(max-width: 47.99rem)";
const sheetQuery = `(hover: none), ${PHONE}`;
const subscribeSheet = (onChange: () => void) => {
  const mq = window.matchMedia(sheetQuery);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};
const useSheet = () =>
  useSyncExternalStore(
    subscribeSheet,
    () => window.matchMedia(sheetQuery).matches,
    () => false,
  );

/** A sheet that rises from the foot of the screen, with one control of the transport in it. */
function Sheet({
  trigger,
  title,
  children,
}: {
  trigger: React.ReactElement;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Drawer.Root>
      <Drawer.Trigger render={trigger} />
      <Drawer.Portal>
        <Drawer.Backdrop data-slot="drawer-backdrop" />
        <Drawer.Viewport className="fixed inset-0 z-50 flex items-end">
          <Drawer.Popup
            data-slot="sheet"
            className="w-full border-t bg-background px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-foreground shadow-xl outline-none [transform:translateY(var(--drawer-swipe-movement-y))] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] data-ending-style:[transform:translateY(100%)] data-starting-style:[transform:translateY(100%)] data-swiping:select-none"
          >
            <Drawer.Content className="mx-auto flex w-full max-w-md flex-col gap-4">
              <div
                data-slot="sheet-handle"
                aria-hidden
                className="mx-auto h-1 w-10 rounded-full bg-muted-foreground/30"
              />
              <Drawer.Title data-slot="sheet-title" className="text-base font-semibold">
                {title}
              </Drawer.Title>
              {children}
            </Drawer.Content>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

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
  const sheet = useSheet();
  const Icon = icon ?? (value === 0 ? VolumeXIcon : value < 0.5 ? Volume1Icon : Volume2Icon);
  const muteLabel = `${value === 0 ? "Unmute" : "Mute"} ${label}`;
  // In the transport the button is the on/off switch of a channel, as Loop is: its name is the channel, pressed when it sounds.
  const channel = caption && (caption.toLowerCase() === label.toLowerCase() ? caption : `${caption}: ${label}`);
  // In a sheet the button has no word under it: the title of the sheet names it.
  const muteButton = (captioned: boolean) => (
    <Button
      variant="ghost"
      size="icon"
      aria-label={(captioned && channel) || muteLabel}
      aria-pressed={captioned && caption ? value > 0 : undefined}
      data-caption={captioned ? caption : undefined}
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

  if (sheet && !open)
    return (
      <Sheet
        title={`${caption ?? label} volume`}
        trigger={
          <Button
            variant="ghost"
            size="icon"
            // It opens a sheet, so it is not a toggle: the mute button in the sheet is. The name starts with the word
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
      >
        <div className="flex items-center gap-3">
          {muteButton(false)}
          <div className="flex-1">{slider}</div>
          <span data-slot="volume-value" className="w-10 text-right text-sm text-muted-foreground tabular-nums">
            {Math.round(value * 100)}%
          </span>
        </div>
      </Sheet>
    );

  return (
    <div
      data-slot="volume"
      // Only a slider opened by the pointer or the keys gets the wash: an always-open one, as in the parts menu, has none.
      data-open={active || undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && onActivate?.()}
      className="group/volume flex items-center rounded-full transition-colors data-open:bg-muted has-focus-visible:bg-muted"
    >
      <Tip label={muteLabel}>{muteButton(true)}</Tip>
      <div
        className={cn(
          "w-0 overflow-hidden transition-[width] duration-150 ease-in-out group-has-focus-visible/volume:w-24",
          (open || active) && "w-24",
        )}
      >
        <div className="w-24 pr-4 pl-1">{slider}</div>
      </div>
    </div>
  );
}

/** The button that folds the transport to its seek bar and Play button. It shows on a phone only. */
function FoldButton({ folded, onClick }: { folded: boolean; onClick: () => void }) {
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

/** Picks the part on show, with a volume for each part. Nothing for a song with one part. */
function PartsMenu({
  transport: { song, volumes, setPartVolume },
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
            // A folded transport on a phone hides it with the other tools.
            className="h-10 max-w-full justify-self-start rounded-full px-4 text-muted-foreground hover:text-foreground max-md:in-data-folded:hidden @5xl:col-start-1 @5xl:row-start-1 @5xl:mb-1"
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
            <li
              key={i}
              data-slot="part"
              className="flex items-center gap-1 rounded-md transition-colors hover:bg-muted"
            >
              <button
                onClick={() => onPart(i)}
                aria-pressed={i === part}
                className="flex min-w-0 flex-1 items-center rounded-md px-3 py-2 text-left text-sm focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none aria-pressed:font-semibold"
              >
                <span data-slot="part-name" className="truncate">
                  {p.name}
                </span>
              </button>
              <VolumeControl label={p.name} value={volumes[i]} onChange={(v) => setPartVolume(i, v)} open />
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function SpeedMenu({ transport: { speed, setSpeed, changeSpeed } }: { transport: TransportControls }) {
  const change = (s: number) => changeSpeed(clampSpeed(s));
  const sheet = useSheet();
  const trigger = (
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
  );
  const panel = (
    <>
      <p data-slot="speed-value" className="text-center text-2xl font-semibold tabular-nums">
        {times(speed)}
      </p>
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
          onValueChange={setSpeed}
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
      <div data-slot="speed-presets" className="grid grid-cols-6 gap-1.5">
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
    </>
  );
  if (sheet)
    return (
      <Sheet title="Playback speed" trigger={trigger}>
        {panel}
      </Sheet>
    );
  return (
    <Popover>
      <Tip label={`Playback speed (${times(speed)})`}>
        <PopoverTrigger render={trigger} />
      </Tip>
      <PopoverContent side="top" align="end" className="w-80 gap-4 p-4">
        <p data-slot="speed-title" className="text-sm font-medium">
          Playback speed
        </p>
        {panel}
      </PopoverContent>
    </Popover>
  );
}

/**
 * The playbar at the foot of a page: the seek bar, then Restart, the guitar and click volumes, Play, Loop and Notes.
 * On a phone it folds to its seek bar and Play.
 */
export function Transport({
  transport,
  part = 0,
  label,
  valueText,
  notation,
  onNotation,
  noScore = false,
  onPart,
  speedMenu = false,
}: {
  transport: TransportControls;
  /** The part on show: the Guitar volume is its volume. */
  part?: number;
  /** The name of the seek bar, and the position it reads out. */
  label: string;
  valueText: (pos: number) => string;
  notation: boolean;
  onNotation: (notation: boolean) => void;
  /** The page hides its score: Notes has nothing to show or hide, so it is disabled. */
  noScore?: boolean;
  /** Picks the part on show: with it, a song with several parts has a parts menu. */
  onPart?: (part: number) => void;
  /** A speed menu, for a page with no tempo control of its own. */
  speedMenu?: boolean;
}) {
  const { pos, total, count, state, playing, loop, setLoop, start, pause, setPos, volumes, metronome } = transport;
  const [folded, setFolded] = useState(false);
  const controls = useOpenControl();

  const play = playing
    ? pause
    : () => {
        start(pos >= total ? 0 : pos);
        // On a phone the music needs the room: the transport folds. Its chevron opens it again.
        if (matchMedia(PHONE).matches) setFolded(true);
      };
  const playButton = (
    <PlayButton
      playing={playing}
      loading={state === "loading"}
      count={count}
      tip="Play (after a four-beat count-in)"
      onClick={play}
    />
  );

  return (
    <footer
      data-slot="transport"
      data-folded={folded || undefined}
      className="@container shrink-0 border-t px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] max-md:data-folded:pt-3 max-md:data-folded:pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div className="grid gap-3 @5xl:grid-cols-[1fr_minmax(0,40rem)_1fr] @5xl:items-end">
        {onPart && <PartsMenu transport={transport} part={part} onPart={onPart} />}
        <div className="flex w-full flex-col gap-3 @5xl:col-start-2">
          <div className="flex items-center gap-2">
            {folded && <div className="md:hidden">{playButton}</div>}
            <div className="min-w-0 flex-1">
              <SeekBar
                pos={pos}
                total={total}
                label={label}
                valueText={valueText}
                elapsed={transport.elapsed}
                remaining={transport.remaining}
                playing={playing}
                pause={pause}
                setPos={setPos}
                resume={start}
              />
            </div>
            <FoldButton folded={folded} onClick={() => setFolded(!folded)} />
          </div>

          <div
            data-slot="transport-tools"
            className={cn("grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center", folded && "max-md:hidden")}
          >
            <div {...controls.row} className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Restart"
                data-caption="Restart"
                className={ICON_BUTTON}
                {...controls.plain}
                onClick={() => {
                  // Back to the start, stopped: Play starts it.
                  pause();
                  setPos(0);
                }}
              >
                <RotateCcwIcon />
              </Button>
              <VolumeControl
                label={transport.song.parts[part].name}
                value={volumes[part]}
                onChange={(v) => transport.setPartVolume(part, v)}
                caption="Guitar"
                {...controls.control("volume")}
              />
              <VolumeControl
                label="Click"
                icon={MetronomeIcon}
                value={metronome}
                onChange={transport.setMetronome}
                caption="Click"
                {...controls.control("metronome")}
              />
            </div>

            {playButton}

            <div className="flex items-center justify-end gap-3">
              <Tip label={loop ? "Stop at the end" : undefined}>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Loop"
                  data-caption="Loop"
                  aria-pressed={loop}
                  className={ICON_BUTTON}
                  onClick={() => setLoop(!loop)}
                >
                  <RepeatIcon />
                </Button>
              </Tip>
              {speedMenu && <SpeedMenu transport={transport} />}
              <Tip label={notation ? "Hide notation" : "Show notation"}>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Show notation"
                  data-caption="Notes"
                  aria-pressed={notation}
                  disabled={noScore}
                  className={ICON_BUTTON}
                  onClick={() => onNotation(!notation)}
                >
                  <MusicIcon />
                </Button>
              </Tip>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
