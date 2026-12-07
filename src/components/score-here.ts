// Draws a score on the page, for a browser with no worker that can measure text: a few milliseconds at a time.
import type { OnRows } from "./score-engine";
import { drawInSlices, render, type ScoreInput } from "./score-render";
import { type Fonts, type Measure, measurer, measureWith } from "./score-svg";
import { loadVexFlow } from "./score-vexflow";

let measure: Measure | undefined;

export async function drawHere(
  input: ScoreInput,
  fonts: Fonts,
  onRows: OnRows,
  stopped: () => boolean,
  view: () => number,
) {
  const VF = await loadVexFlow();
  // The fonts that the layout measures: those of VexFlow, and those the design draws the texts in.
  const used = ["30px Bravura", "14px Academico", "bold 14px Academico", `14px ${fonts.typed}`, `18px ${fonts.pencil}`];
  await Promise.all([...used.map((font) => document.fonts.load(font).catch(() => {})), document.fonts.ready]);
  if (!measure) {
    const pen = document.createElement("canvas").getContext("2d");
    if (!pen) throw new Error("no canvas");
    measure = measurer(pen);
    measureWith(VF, measure);
  }
  const pause = () => new Promise<void>((resume) => setTimeout(resume));
  await drawInSlices(render(VF, measure, fonts, input, view), 8, pause, onRows, stopped);
}
