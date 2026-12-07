// The worker that draws scores: the page stays free while VexFlow lays out and draws the rows (score-engine.ts).
import { drawInSlices, type RowDrawing, render, type ScoreInput } from "./score-render";
import { type Fonts, type Measure, measurer, measureWith } from "./score-svg";
import { loadVexFlow, type VF } from "./score-vexflow";

/** A style sheet of the page: its address, and its text if the page has it (a style element). */
export type Sheet = { href: string; css?: string };
/** Draw a score, stop the drawing of one, say which bar the page looks at (`look`: with a drawing, or later with its
 * job alone), or (`warm`) load VexFlow and the fonts before a score asks. */
export type Request = {
  job: number;
  warm?: Sheet[];
  look?: number;
  draw?: { input: ScoreInput; fonts: Fonts; sheets: Sheet[] };
};
/** Rows of a score, the last ones with `done`; or `failed`, for a score that VexFlow did not load for. */
export type Reply = { job: number; rows: RowDrawing[]; done: boolean; failed?: true };

// What a @font-face rule can say of its font, by the name FontFace takes it.
const DESCRIPTORS = {
  "font-weight": "weight",
  "font-style": "style",
  "font-stretch": "stretch",
  "unicode-range": "unicodeRange",
  "size-adjust": "sizeAdjust",
  "ascent-override": "ascentOverride",
  "descent-override": "descentOverride",
  "line-gap-override": "lineGapOverride",
};
// A declaration of a rule: its name, and its value up to a ";" that is not in a url() or a string.
const DECLARATION = /([\w-]+)\s*:\s*((?:url\([^)]*\)|"[^"]*"|'[^']*'|[^;"'])+)/g;

/** The fonts of a style sheet, read from its text: a worker has no style sheets. Each address is written in full,
 * as a worker has no sheet to find a file from. */
export function facesOf(css: string, base: string) {
  const rules = css.replace(/\/\*[^]*?\*\//g, "").matchAll(/@font-face\s*\{([^}]*)\}/g);
  return [...rules].map(([, body]) => {
    const said = new Map([...body.matchAll(DECLARATION)].map(([, name, value]) => [name, value.trim()]));
    const descriptors: Record<string, string> = {};
    for (const [name, key] of Object.entries(DESCRIPTORS)) if (said.has(name)) descriptors[key] = said.get(name) ?? "";
    return {
      family: (said.get("font-family") ?? "").replace(/^["']|["']$/g, ""),
      src: (said.get("src") ?? "").replace(
        /url\((["']?)(.*?)\1\)/g,
        (_, _quote, url) => `url("${new URL(url, base)}")`,
      ),
      descriptors,
    };
  });
}

// The worker itself, as far as this file uses it.
declare const self: {
  fonts: FontFaceSet;
  postMessage(reply: Reply): void;
  onmessage: ((event: MessageEvent<Request>) => void) | null;
};

// How long the worker draws before it gives the page its rows and looks for a message that stops the drawing.
const SLICE = 8;
/** The drawings that go on, each with the bar that its page looks at. */
const jobs = new Map<number, number>();
const channel = new MessageChannel();
const paused: (() => void)[] = [];
channel.port1.onmessage = () => paused.shift()?.();
/** Lets the messages that wait come in. A timer would wait 4 ms each time. */
const pause = () =>
  new Promise<void>((resume) => {
    paused.push(resume);
    channel.port2.postMessage(0);
  });

let tools: Promise<{ VF: VF; measure: Measure }> | undefined;
/** Loads the fonts of the style sheets of the page. A font of the system that is not there is left out, as on the
 * page. A sheet or a font file that does not load fails the load: the worker would measure the texts in another font
 * than the page draws them in. The page then draws the score itself (score-engine.ts). */
async function loadFonts(sheets: Sheet[]) {
  const texts = sheets.map(async ({ href, css }) => facesOf(css ?? (await (await fetch(href)).text()), href));
  const faces = (await Promise.all(texts)).flat();
  await Promise.all(
    faces.map(({ family, src, descriptors }) => {
      const face = new FontFace(family, src, descriptors as FontFaceDescriptors);
      self.fonts.add(face);
      return face.load().catch((error) => {
        if (src.includes("url(")) throw error;
      });
    }),
  );
}

/** VexFlow and the fonts of the page, loaded once. */
const load = (sheets: Sheet[]) =>
  (tools ??= (async () => {
    const [VF] = await Promise.all([loadVexFlow(), loadFonts(sheets)]);
    const pen = new OffscreenCanvas(1, 1).getContext("2d");
    if (!pen) throw new Error("no canvas");
    const measure = measurer(pen);
    measureWith(VF, measure);
    return { VF, measure };
  })().catch((error) => {
    tools = undefined;
    throw error;
  }));

self.onmessage = async ({ data: { job, warm, look, draw } }: MessageEvent<Request>) => {
  // A load that fails here is tried again by the first drawing, which says so if it fails too.
  if (warm) return void load(warm).catch(() => {});
  if (!draw) return void (look === undefined ? jobs.delete(job) : jobs.has(job) && jobs.set(job, look));
  jobs.set(job, look ?? 0);
  const post = (rows: RowDrawing[], done: boolean) => self.postMessage({ job, rows, done });
  try {
    const { VF, measure } = await load(draw.sheets);
    const rows = render(VF, measure, draw.fonts, draw.input, () => jobs.get(job) ?? 0);
    await drawInSlices(rows, SLICE, pause, post, () => !jobs.has(job));
  } catch (error) {
    // The page only says that the score did not load: the reason is for whoever looks into it.
    console.error(error);
    self.postMessage({ job, rows: [], done: true, failed: true });
  }
  jobs.delete(job);
};
