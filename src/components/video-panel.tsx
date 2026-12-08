"use client";

import { ExternalLinkIcon, Maximize2Icon, Minimize2Icon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { mountVideo, type VideoClock } from "./youtube";

export function VideoPanel({
  id,
  playing,
  onToggle,
  onClock,
  onClose,
  onHeight,
}: {
  id: string;
  playing: boolean;
  onToggle: () => void;
  onClock: (clock: VideoClock | null) => void;
  onClose: () => void;
  onHeight: (px: number) => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [small, setSmall] = useState(false);
  const compact = small && !error;

  useEffect(() => {
    if (!host.current) return;
    setError(null);
    const unmount = mountVideo(host.current, id, {
      onReady: onClock,
      onError: (message) => {
        setError(message);
        onClock(null);
      },
    });
    return () => {
      unmount();
      onClock(null);
    };
  }, [id, onClock]);

  useEffect(() => {
    if (!panel.current) return;
    const ro = new ResizeObserver(([e]) => onHeight(e.borderBoxSize[0].blockSize));
    ro.observe(panel.current);
    return () => {
      ro.disconnect();
      onHeight(0);
    };
  }, [onHeight]);

  return (
    <aside
      ref={panel}
      data-slot="video"
      aria-label="Video"
      data-overlay={!error || undefined}
      className={cn(
        "absolute right-(--margin) bottom-[calc(--spacing(3)+var(--video-lift,0px))] z-10 flex min-w-32 flex-col",
        error
          ? "max-h-[calc(100cqh-0.75rem-var(--video-lift,0px))] w-80 max-w-[60vw]"
          : compact
            ? "w-40 max-w-[min(max(36vw,8rem),calc((100cqh-2.25rem-var(--video-lift,0px))*16/9))]"
            : "w-80 max-w-[min(60vw,calc((100cqh-2.25rem-var(--video-lift,0px))*16/9))]",
      )}
    >
      <div
        data-slot="video-head"
        className={cn("flex items-center justify-end", !error && "absolute top-1 right-1 z-1")}
      >
        <a
          href={`https://www.youtube.com/watch?v=${id}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Open on YouTube"
          data-variant="ghost"
          data-size="icon"
          className="icon-button inline-flex size-8 shrink-0 items-center justify-center"
        >
          <ExternalLinkIcon />
        </a>
        {!error && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Small video"
            aria-pressed={small}
            onClick={() => setSmall((on) => !on)}
            className="icon-button"
          >
            {small ? <Maximize2Icon /> : <Minimize2Icon />}
          </Button>
        )}
        <Button variant="ghost" size="icon" aria-label="Close video" onClick={onClose} className="icon-button">
          <XIcon />
        </Button>
      </div>
      <div
        data-slot="video-frame"
        className={cn("relative w-full overflow-hidden", error ? "flex min-h-0 flex-1 flex-col" : "aspect-video")}
      >
        <div ref={host} className="absolute inset-0" />
        {!error ? (
          <button
            aria-label={playing ? "Pause" : "Play"}
            tabIndex={-1}
            onClick={onToggle}
            className="absolute inset-0 cursor-pointer"
          />
        ) : (
          <p
            data-slot="video-error"
            role="status"
            className="relative flex min-h-0 items-center justify-center overflow-y-auto p-2 text-center text-xs"
          >
            {error}
          </p>
        )}
      </div>
    </aside>
  );
}
