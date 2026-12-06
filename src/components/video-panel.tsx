"use client";

import { ExternalLinkIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/button";
import { mountVideo, type VideoClock } from "./youtube";

/**
 * The song's video, pinned over the corner of the score. The playbar plays it: a click on the video plays or pauses,
 * as Play does. Its clock comes to `onClock` once it can play, and goes (null) when it is closed or cannot play.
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
    <aside
      data-slot="video"
      aria-label="Video"
      className="absolute right-3 bottom-3 z-10 flex w-80 max-w-[60vw] flex-col"
    >
      <div data-slot="video-head" className="flex items-center justify-between">
        <span className="text-sm">Video</span>
        <div className="flex items-center">
          <a
            href={`https://www.youtube.com/watch?v=${id}`}
            target="_blank"
            rel="noreferrer"
            aria-label="Open on YouTube"
            className="icon-button inline-flex size-8 items-center justify-center"
          >
            <ExternalLinkIcon className="size-4" />
          </a>
          <IconButton label="Close video" onClick={onClose} className="size-8">
            <XIcon />
          </IconButton>
        </div>
      </div>
      <div data-slot="video-frame" className="relative aspect-video w-full overflow-hidden">
        <div ref={host} className="absolute inset-0" />
        {/* The playbar plays the video: a click on it plays or pauses as Play does, and YouTube's own controls stay
            out of the way. */}
        {!error && (
          <button
            aria-label={playing ? "Pause" : "Play"}
            tabIndex={-1}
            onClick={onToggle}
            className="absolute inset-0 cursor-pointer"
          />
        )}
        {error && (
          <p
            data-slot="video-error"
            role="status"
            className="absolute inset-0 flex items-center p-4 text-center text-sm"
          >
            {error}
          </p>
        )}
      </div>
    </aside>
  );
}
