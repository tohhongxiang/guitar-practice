type PlayStarted = boolean;

export type VideoClock = {
  time: () => number;
  play: (seconds: number | null, rate: number) => Promise<PlayStarted>;
  pause: () => void;
  show: (seconds: number) => void;
  setVolume: (level: number) => void;
};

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

const VIDEO_NOT_FOUND = 100;
const EMBED_NOT_ALLOWED = [101, 150];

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

const problem = (code: number) =>
  EMBED_NOT_ALLOWED.includes(code)
    ? "The owner of this video does not let it play on other sites."
    : code === VIDEO_NOT_FOUND
      ? "This video is gone or private."
      : "The video cannot play here.";

export function mountVideo(
  host: HTMLElement,
  id: string,
  { onReady, onError }: { onReady: (clock: VideoClock) => void; onError: (message: string) => void },
) {
  let player: Player | undefined;
  let gone = false;
  let methodsReady = false;
  let rate = 1;
  let last = { video: 0, at: 0, shown: 0 };
  let waiting: ((started: PlayStarted) => void) | undefined;
  const settle = (started: PlayStarted) => {
    waiting?.(started);
    waiting = undefined;
  };

  const clock: VideoClock = {
    time() {
      if (!player) return last.shown;
      const video = player.getCurrentTime();
      const now = performance.now();
      if (player.getPlayerState() !== PLAYING) {
        last = { video, at: now, shown: video };
        return video;
      }
      if (video !== last.video) last = { video, at: now, shown: last.shown };
      const guess = last.video + Math.min(0.5, ((now - last.at) / 1000) * rate);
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
            methodsReady = true;
            if (!gone) onReady(clock);
          },
          onStateChange: ({ data }) => {
            if (data !== PLAYING || !player) return;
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
    if (methodsReady) last.shown = clock.time();
    player?.destroy();
    player = undefined;
    host.replaceChildren();
  };
}
