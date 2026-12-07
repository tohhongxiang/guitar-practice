import type * as VexFlow from "vexflow/core";
import type { SongNote } from "@/lib/songs";
import { type Context, type Overlay, textOverlay } from "./score-marks";
import type { VF } from "./score-vexflow";

export type End<N> = { note: N; index: number };
type OnRowBefore = null;
type Between<N> = { from: End<N> | OnRowBefore; to: End<N> };
type FromGraceNote<N> = { from: End<N>; to: End<N> };
type FreeSlides = Pick<SongNote, "slideIn" | "slideOut" | "slideUp">;

export type StaveLink =
  | ({ kind: "curve"; side?: "above" | "below" } & Between<VexFlow.StaveNote>)
  | ({ kind: "slide"; toHigherFret: boolean } & Between<VexFlow.StaveNote>)
  | ({ kind: "grace-curve" | "grace-slide" } & FromGraceNote<VexFlow.StaveNote>)
  | { kind: "free-slides"; at: End<VexFlow.StaveNote>; slides: FreeSlides };

export type TabLink =
  | ({ kind: "curve"; letter?: "H" | "P" } & Between<VexFlow.TabNote>)
  | ({ kind: "slide"; toHigherFret: boolean } & Between<VexFlow.TabNote>)
  | ({ kind: "grace-curve"; fretChars?: number } & FromGraceNote<VexFlow.TabNote>)
  | ({ kind: "grace-slide"; toHigherFret: boolean } & FromGraceNote<VexFlow.TabNote>)
  | { kind: "free-slides"; note: VexFlow.TabNote | VexFlow.GhostNote; stringY: number; slides: FreeSlides };

type FreeSlideShape = { reach: number; dropAtNote: number; dropAtEnd: number };
const FREE_ON_STAVE: FreeSlideShape = { reach: 14, dropAtNote: 0, dropAtEnd: 6 };
const FREE_ON_TAB: FreeSlideShape = { reach: 15, dropAtNote: -5, dropAtEnd: 5 };

const middle = ([left, right]: [number, number]) => (left + right) / 2;
const headEdges = (note: VexFlow.StaveNote): [number, number] => [note.getNoteHeadBeginX(), note.getNoteHeadEndX()];

const tieNotes = ({ from, to }: Between<VexFlow.Note>): VexFlow.TieNotes => ({
  firstNote: from?.note ?? null,
  lastNote: to.note,
  firstIndexes: [(from ?? to).index],
  lastIndexes: [to.index],
});

/** VexFlow measures a tab note by the widest number of its chord, in a face the design replaces (score.css), so the
 * ends it gives a curve or a slide are not at the number. */
function fretEdges(ctx: Context, note: VexFlow.Note, index: number, firstChars?: number): [number, number] {
  const text = ctx.groupOf(note)?.children.filter((child) => child.nodeName === "text")[index];
  if (!text) return [note.getTieLeftX() + 2, note.getTieRightX() - 2];
  const left = Number(text.getAttribute("x"));
  return [left, left + ctx.widthOf(text, firstChars || undefined)];
}

function line(ctx: Context, x0: number, y0: number, x1: number, y1: number) {
  ctx.beginPath().moveTo(x0, y0).lineTo(x1, y1);
  ctx.stroke();
}

function renderTieBetween(ctx: Context, tie: VexFlow.StaveTie, firstX?: number, lastX?: number) {
  tie.setContext(ctx);
  tie.synchronizeIndexes();
  tie.renderTie({
    firstX: firstX ?? tie.getFirstX(),
    lastX: lastX ?? tie.getLastX(),
    firstYs: tie.getFirstYs(),
    lastYs: tie.getLastYs(),
    direction: tie.getDirection(),
  });
}

function freeSlides(
  ctx: Context,
  { slideIn, slideOut, slideUp }: FreeSlides,
  [left, right]: [number, number],
  y: number,
  { reach, dropAtNote, dropAtEnd }: FreeSlideShape,
) {
  ctx.beginPath();
  if (slideIn) ctx.moveTo(left - reach, y + dropAtEnd).lineTo(left - 3, y + dropAtNote);
  if (slideOut) ctx.moveTo(right + 3, y + dropAtNote).lineTo(right + reach, y + dropAtEnd);
  if (slideUp) ctx.moveTo(right + 3, y - dropAtNote).lineTo(right + reach, y - dropAtEnd);
  ctx.stroke();
}

export function drawStaveLink(VF: VF, ctx: Context, link: StaveLink) {
  switch (link.kind) {
    case "curve": {
      const tie = new VF.StaveTie(tieNotes(link));
      if (link.side) tie.setDirection(link.side === "below" ? 1 : -1);
      tie.setContext(ctx).draw();
      return;
    }
    case "slide": {
      const { from, to } = link;
      const [x1, y1] = [to.note.getNoteHeadBeginX() - 2, to.note.getYs()[to.index]];
      const x0 = from ? from.note.getNoteHeadEndX() + 2 : x1 - 20;
      const y0 = from ? from.note.getYs()[from.index] : y1 + (link.toHigherFret ? 4 : -4);
      line(ctx, x0, y0, x1, y1);
      return;
    }
    case "grace-curve": {
      const { from, to } = link;
      const tie = new VF.StaveTie(tieNotes(link));
      const awayFromStem = from.note.getStemDirection();
      const isChord = from.note.getKeys().length > 1;
      tie.setDirection(isChord ? -awayFromStem : awayFromStem);
      renderTieBetween(ctx, tie, middle(headEdges(from.note)), middle(headEdges(to.note)));
      return;
    }
    case "grace-slide": {
      const { from, to } = link;
      line(
        ctx,
        from.note.getNoteHeadEndX() + 1,
        from.note.getYs()[from.index],
        to.note.getNoteHeadBeginX() - 1,
        to.note.getYs()[to.index],
      );
      return;
    }
    case "free-slides": {
      const { note, index } = link.at;
      freeSlides(ctx, link.slides, headEdges(note), note.getYs()[index], FREE_ON_STAVE);
    }
  }
}

export function drawTabLink(VF: VF, ctx: Context, link: TabLink, lettersOverTab: Overlay[]) {
  switch (link.kind) {
    case "curve":
    case "slide": {
      const { from, to } = link;
      const x1 = fretEdges(ctx, to.note, to.index)[0] - 2;
      const x0 = from ? fretEdges(ctx, from.note, from.index)[1] + 2 : x1 - 20;
      const tie =
        link.kind === "curve"
          ? new VF.TabTie(tieNotes(link))
          : new VF.TabSlide(tieNotes(link), link.toHigherFret ? VF.TabSlide.SLIDE_UP : VF.TabSlide.SLIDE_DOWN);
      renderTieBetween(ctx, tie, from ? x0 : undefined, x1);
      if (link.kind === "slide" || !link.letter) return;
      ctx.save().setFont("Academico", 10);
      const half = ctx.measureText(link.letter).width / 2;
      ctx.restore();
      lettersOverTab.push(textOverlay(ctx, link.letter, (x0 + x1) / 2 - half, ["Academico", 10, "normal"]));
      return;
    }
    case "grace-curve": {
      const { from, to } = link;
      const tie = new VF.TabTie(tieNotes(link));
      Object.assign(tie.renderOptions, { cp2: 12, yShift: 5 });
      const fromX = middle(fretEdges(ctx, from.note, from.index));
      renderTieBetween(ctx, tie, fromX, middle(fretEdges(ctx, to.note, to.index, link.fretChars)));
      return;
    }
    case "grace-slide": {
      const { from, to } = link;
      const y = to.note.getYs()[to.index];
      const rise = link.toHigherFret ? 4 : -4;
      line(
        ctx,
        fretEdges(ctx, from.note, from.index)[1] + 1,
        y + rise,
        fretEdges(ctx, to.note, to.index)[0] - 1,
        y - rise,
      );
      return;
    }
    case "free-slides": {
      const [x, half] = [link.note.getAbsoluteX(), link.note.getWidth() / 2];
      ctx.save().setLineWidth(1.75);
      freeSlides(ctx, link.slides, [x - half, x + half], link.stringY, FREE_ON_TAB);
      ctx.restore();
    }
  }
}
