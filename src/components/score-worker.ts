import { drawInSlices, type RowDrawing, render, type ScoreInput } from "./score-render";
import { type Fonts, type Measure, measurer, measureWith } from "./score-svg";
import { loadVexFlow, type VF } from "./score-vexflow";

export type Sheet = { href: string; css?: string };
export type Request = {
  job: number;
  warm?: Sheet[];
  look?: number;
  draw?: { input: ScoreInput; fonts: Fonts; sheets: Sheet[] };
};
export type Reply = { job: number; rows: RowDrawing[]; done: boolean; failed?: true };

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
const DECLARATION = /([\w-]+)\s*:\s*((?:url\([^)]*\)|"[^"]*"|'[^']*'|[^;"'])+)/g;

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

declare const self: {
  fonts: FontFaceSet;
  postMessage(reply: Reply): void;
  onmessage: ((event: MessageEvent<Request>) => void) | null;
};

const SLICE = 8;
const jobs = new Map<number, number>();
const channel = new MessageChannel();
const paused: (() => void)[] = [];
channel.port1.onmessage = () => paused.shift()?.();
const yieldWithoutTimerClamp = () =>
  new Promise<void>((resume) => {
    paused.push(resume);
    channel.port2.postMessage(0);
  });

let tools: Promise<{ VF: VF; measure: Measure }> | undefined;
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
  if (warm) return void load(warm).catch(() => {});
  if (!draw) return void (look === undefined ? jobs.delete(job) : jobs.has(job) && jobs.set(job, look));
  jobs.set(job, look ?? 0);
  const post = (rows: RowDrawing[], done: boolean) => self.postMessage({ job, rows, done });
  try {
    const { VF, measure } = await load(draw.sheets);
    const rows = render(VF, measure, draw.fonts, draw.input, () => jobs.get(job) ?? 0);
    await drawInSlices(rows, SLICE, yieldWithoutTimerClamp, post, () => !jobs.has(job));
  } catch (error) {
    console.error(error);
    self.postMessage({ job, rows: [], done: true, failed: true });
  }
  jobs.delete(job);
};
