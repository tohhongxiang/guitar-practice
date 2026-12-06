"use client";

import { ExternalLinkIcon, Maximize2Icon, Minimize2Icon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { mountVideo, type VideoClock } from "./youtube";

/**
 * The song's video, pinned over the corner of the score. It stands after the score, so the last row can scroll clear of
 * it, and it can shrink to a small player that plays on, its buttons over the picture. The playbar plays it: a click on
 * the video plays or pauses, as Play does. Its clock comes to `onClock` once it can play, and goes (null) when it is
 * closed or cannot play.
 */
export function VideoPanel({
  id,
  playing,
  onToggle,
  onClock,
  onClose,
}: {
  id: string;
  playing: boolean;
  onToggle: () => void;
  onClock: (clock: VideoClock | null) => void;
  onClose: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [small, setSmall] = useState(false);
  // An error needs the room of the large video for its words, and has no video to make small.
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

  return (
    // A sticky offset counts from inside the padding of the scroller: -bottom-7 is 0.75rem above the foot of the
    // score's scroller, under its pb-10 (player.tsx). In a scroller shorter than the video (a phone held sideways),
    // top-0 wins, and keeps the buttons of the video in reach.
    <aside
      data-slot="video"
      aria-label="Video"
      data-small={compact || undefined}
      className={cn(
        "sticky top-0 -bottom-7 z-10 mt-6 ml-auto flex flex-col",
        compact ? "w-40 max-w-[max(36vw,8rem)]" : "w-80 max-w-[60vw]",
      )}
    >
      {/* The same element in both sizes, so the focus stays on Small video when it is pressed. */}
      <div
        data-slot="video-head"
        className={cn("flex items-center justify-between", compact && "absolute top-1 right-1 z-1")}
      >
        {!compact && <span className="text-sm">Video</span>}
        <div className="flex items-center">
          {/* A link, drawn as the buttons beside it: the data attributes give it their look and their touch size. */}
          <a
            href={`https://www.youtube.com/watch?v=${id}`}
            target="_blank"
            rel="noreferrer"
            aria-label="Open on YouTube"
            data-variant="ghost"
            data-size="icon"
            className="icon-button inline-flex size-8 items-center justify-center"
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
      </div>
      <div data-slot="video-frame" className="relative aspect-video w-full overflow-hidden">
        <div ref={host} className="absolute inset-0" />
        {/* The playbar plays the video: a click on it plays or pauses as Play does, and YouTube's own controls stay
            out of the way. */}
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
            className="absolute inset-0 flex items-center p-2 text-center text-xs"
          >
            {error}
          </p>
        )}
      </div>
    </aside>
  );
}
