// A YouTube video as the clock of the playbar: the IFrame Player API, loaded on first use.

/** What the playbar needs of a video: when it is, and to play it from a time at a rate, or stop it. */
export type VideoClock = {
  /** Seconds into the video. It moves on between the player's own updates, so the playhead runs smoothly. */
  time: () => number;
  /** Plays from `seconds` (or from where it is, with null) at `rate`. True once it plays; false if it was paused or
   * played again before that, or cannot play. */
  play: (seconds: number | null, rate: number) => Promise<boolean>;
  pause: () => void;
  /** Shows the frame at a time, without playing. */
  show: (seconds: number) => void;
  setVolume: (level: number) => void;
};

// The parts of the IFrame Player API used here.
type Player = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  setPlaybackRate(rate: number): void;
  setVolume(volume: number): void;
  destroy(): void;
};
type PlayerOptions = {
  videoId: string;
  host?: string;
  width?: string;
  height?: string;
  playerVars?: Record<string, number | string>;
  events?: {
    onReady?: () => void;
    onStateChange?: (e: { data: number }) => void;
    onError?: (e: { data: number }) => void;
  };
};
type YT = { Player: new (el: HTMLElement, options: PlayerOptions) => Player };
declare global {
  interface Window {
    YT?: YT;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const PLAYING = 1;
const PAUSED = 2;

let api: Promise<YT> | undefined;
function loadApi() {
  api ??= new Promise<YT>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const before = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      before?.();
      if (window.YT) resolve(window.YT);
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      api = undefined;
      script.remove();
      reject(new Error("The YouTube player did not load"));
    };
    document.head.append(script);
  });
  return api;
}

/** Why a video cannot play, from the player's error code. */
const problem = (code: number) =>
  code === 101 || code === 150
    ? "The owner of this video does not let it play on other sites."
    : code === 100
      ? "This video is gone or private."
      : "The video cannot play here.";

/**
 * Puts the video in `host` and returns its clock once it is ready, or why it cannot play. The returned function takes
 * the video away. `onError` also comes on a later error, as one from a video that does not let other sites play it.
 */
export function mountVideo(
  host: HTMLElement,
  id: string,
  { onReady, onError }: { onReady: (clock: VideoClock) => void; onError: (message: string) => void },
) {
  let player: Player | undefined;
  let gone = false;
  // The player has its methods only once it is ready.
  let ready = false;
  let rate = 1;
  // The last time read, and when on the page's clock: between two updates of the player, time moves on from it.
  let last = { video: 0, at: 0, shown: 0 };
  let waiting: ((ok: boolean) => void) | undefined;
  const settle = (ok: boolean) => {
    waiting?.(ok);
    waiting = undefined;
  };

  const clock: VideoClock = {
    time() {
      // A video that is gone stays where it was.
      if (!player) return last.shown;
      const video = player.getCurrentTime();
      const now = performance.now();
      if (player.getPlayerState() !== PLAYING) {
        last = { video, at: now, shown: video };
        return video;
      }
      if (video !== last.video) last = { video, at: now, shown: last.shown };
      const guess = last.video + Math.min(0.5, ((now - last.at) / 1000) * rate);
      // On from the last update at the rate. Never back by a little, as an update can come a little behind the time
      // shown; a jump, as a seek, is taken as it is.
      last.shown = guess < last.shown && last.shown - guess < 0.5 ? last.shown : guess;
      return last.shown;
    },
    play(seconds, r) {
      if (!player) return Promise.resolve(false);
      settle(false);
      rate = r;
      player.setPlaybackRate(r);
      if (seconds !== null) {
        player.seekTo(Math.max(0, seconds), true);
        last = { video: seconds, at: performance.now(), shown: seconds };
      }
      if (seconds === null && player.getPlayerState() === PLAYING) return Promise.resolve(true);
      player.playVideo();
      return new Promise((resolve) => (waiting = resolve));
    },
    pause() {
      settle(false);
      player?.pauseVideo();
    },
    show(seconds) {
      // A video that has not played yet would start at a seek: it waits for Play.
      if (player?.getPlayerState() === PAUSED) player.seekTo(Math.max(0, seconds), true);
    },
    setVolume(level) {
      player?.setVolume(Math.round(level * 100));
    },
  };

  const el = document.createElement("div");
  host.append(el);
  loadApi().then(
    (YT) => {
      if (gone) return;
      player = new YT.Player(el, {
        videoId: id,
        host: "https://www.youtube-nocookie.com",
        width: "100%",
        height: "100%",
        playerVars: { playsinline: 1, rel: 0, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3 },
        events: {
          onReady: () => {
            ready = true;
            if (!gone) onReady(clock);
          },
          onStateChange: ({ data }) => {
            if (data !== PLAYING || !player) return;
            // The time moves on from here, not from the seek: the video can take a while to start.
            const video = player.getCurrentTime();
            last = { video, at: performance.now(), shown: video };
            settle(true);
          },
          onError: ({ data }) => {
            settle(false);
            if (!gone) onError(problem(data));
          },
        },
      });
    },
    (e: Error) => !gone && onError(e.message),
  );
  return () => {
    gone = true;
    settle(false);
    if (ready) last.shown = clock.time();
    player?.destroy();
    player = undefined;
    host.replaceChildren();
  };
}
