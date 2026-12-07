// Draws a score off the page: in a worker where the browser has one with a canvas, else on the page, a little at a
// time (score-here.ts). The page loads the engine itself only for the second.
import type { RowDrawing, ScoreInput } from "./score-render";
import type { Fonts } from "./score-svg";
import type { Reply, Request, Sheet } from "./score-worker";

export type OnRows = (rows: RowDrawing[], done: boolean) => void;

/** The style sheets of the page: the worker reads the fonts of the page from them, and loads the same files, so it
 * measures a text as the page draws it. Only their addresses are read here: the rules of a large sheet take the page
 * a long time to list. */
const pageSheets = (): Sheet[] => [
  // The sheets of the app. A sheet from elsewhere (an extension of the browser) has none of its fonts, and a worker
  // may not read it.
  ...[...document.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"]')]
    .filter(({ href }) => href.startsWith(location.origin))
    .map(({ href }) => ({ href })),
  ...[...document.querySelectorAll("style")].map((style) => ({ href: location.href, css: style.textContent ?? "" })),
];

let stacks: Fonts | undefined;
/** The font stacks that score.css gives the texts of a score, as the page has them: read once, and best where the
 * styles of the page are up to date (a ResizeObserver), so the read does not make the browser work them out. */
export function scoreFonts(score: HTMLElement) {
  if (stacks) return stacks;
  const style = getComputedStyle(score);
  const read = { typed: style.getPropertyValue("--font-score-typed"), pencil: style.getPropertyValue("--font-pencil") };
  // A page whose style sheet has not come yet has no stacks: the next read finds them.
  if (read.typed) stacks = read;
  return read;
}

// A worker that could not draw: a browser whose workers have no fonts or no modules, or a worker whose files did not
// load. The page then draws its scores itself.
let broken = false;
const canWork = () => !broken && typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined";

let worker: Worker | undefined;
let jobs = 0;
const waiting = new Map<number, (reply: Reply) => void>();

function work() {
  if (worker) return worker;
  const started = new Worker(new URL("./score-worker.ts", import.meta.url), { type: "module" });
  started.onmessage = ({ data }: MessageEvent<Reply>) => waiting.get(data.job)?.(data);
  // A worker that did not load: the page draws the scores that wait, and every score after them.
  started.onerror = () => {
    broken = true;
    started.terminate();
    for (const [job, reply] of waiting) reply({ job, rows: [], done: true, failed: true });
  };
  return (worker = started);
}

/** Starts the worker and has it load VexFlow and the fonts, before a score asks for a drawing: a page that always
 * shows a score calls this as it loads, so the worker is ready when the page is. */
export function warmScore() {
  if (canWork() && !worker) work().postMessage({ job: 0, warm: pageSheets() } satisfies Request);
}

/**
 * Draws a score, row by row. `onRows` gets the rows as they are drawn, the last ones with `done`. `onFail` is for a
 * score that could not be drawn, as with no network to load VexFlow. `view` is the bar that the page looks at: a score
 * of one bar a row draws its rows from there on first. Gives `stop`, which stops the drawing, and `look`, which says
 * that the page looks at another bar now.
 */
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
    // The page draws what the worker could not start. A drawing that failed after its first rows has failed.
    broken = true;
    if (drawn) onFail();
    else stop = onPage();
  });
  work().postMessage({ job, look: view, draw: { input, fonts, sheets: pageSheets() } } satisfies Request);
  return { stop: () => stop(), look };
}
