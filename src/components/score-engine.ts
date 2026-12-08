import type { RowDrawing, ScoreInput } from "./score-render";
import type { Fonts } from "./score-svg";
import type { Reply, Request, Sheet } from "./score-worker";

export type OnRows = (rows: RowDrawing[], done: boolean) => void;

const pageSheets = (): Sheet[] => [
  ...[...document.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"]')]
    .filter(({ href }) => href.startsWith(location.origin))
    .map(({ href }) => ({ href })),
  ...[...document.querySelectorAll("style")].map((style) => ({ href: location.href, css: style.textContent ?? "" })),
];

let stacks: Fonts | undefined;
export function scoreFonts(score: HTMLElement) {
  if (stacks) return stacks;
  const style = getComputedStyle(score);
  const read = { typed: style.getPropertyValue("--font-score-typed"), pencil: style.getPropertyValue("--font-pencil") };
  if (read.typed) stacks = read;
  return read;
}

let broken = false;
const canWork = () => !broken && typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined";

let worker: Worker | undefined;
let jobs = 0;
const waiting = new Map<number, (reply: Reply) => void>();

function work() {
  if (worker) return worker;
  const started = new Worker(new URL("./score-worker.ts", import.meta.url), { type: "module" });
  started.onmessage = ({ data }: MessageEvent<Reply>) => waiting.get(data.job)?.(data);
  started.onerror = () => {
    broken = true;
    started.terminate();
    for (const [job, reply] of waiting) reply({ job, rows: [], done: true, failed: true });
  };
  return (worker = started);
}

export function warmScore() {
  if (canWork() && !worker) work().postMessage({ job: 0, warm: pageSheets() } satisfies Request);
}

export function drawScore(input: ScoreInput, score: HTMLElement, onRows: OnRows, onFail: () => void, view = 0) {
  const fonts = scoreFonts(score);
  const onPage = () => {
    let stopped = false;
    import("./score-here")
      .then(({ drawHere }) =>
        drawHere(
          input,
          fonts,
          onRows,
          () => stopped,
          () => view,
        ),
      )
      .catch(() => stopped || onFail());
    return () => {
      stopped = true;
    };
  };
  const job = canWork() ? ++jobs : 0;
  const look = (bar: number) => {
    if (bar !== view && waiting.has(job)) worker?.postMessage({ job, look: bar } satisfies Request);
    view = bar;
  };
  if (!job) return { stop: onPage(), look };
  let stop = () => {
    if (waiting.delete(job)) worker?.postMessage({ job } satisfies Request);
  };
  let drawn = false;
  waiting.set(job, ({ rows, done, failed }) => {
    if (done) waiting.delete(job);
    if (!failed) {
      drawn = true;
      return onRows(rows, done);
    }
    broken = true;
    if (drawn) onFail();
    else stop = onPage();
  });
  work().postMessage({ job, look: view, draw: { input, fonts, sheets: pageSheets() } } satisfies Request);
  return { stop: () => stop(), look };
}
