// How the bars of a score share its rows. On its own: the page draws the skeleton of a score with it, and does not
// load the engine that draws the score (score-render.ts) for that.

/** The room for the number of the first bar of a row, left of its staves. */
export const BAR_NUMBER_ROOM = 8;
// The room for the clef and the key signature at the start of a row.
const LEAD = { notation: 100, tab: 40 };

/** As many even bars to a row as fit, never more than the piece has, so a short piece fills the width. */
export function rowLayout(width: number, notation: boolean, barMin: number, barCount: number) {
  const lead = notation ? LEAD.notation : LEAD.tab;
  const perRow = Math.max(1, Math.min(barCount, Math.floor((width - lead) / barMin)));
  return { lead, perRow, evenW: (width - BAR_NUMBER_ROOM - lead - 1) / perRow };
}
