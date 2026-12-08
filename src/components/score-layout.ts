export const BAR_NUMBER_ROOM = 8;
const LEAD = { notation: 100, tab: 40 };

export function rowLayout(width: number, notation: boolean, barMin: number, barCount: number) {
  const lead = notation ? LEAD.notation : LEAD.tab;
  const perRow = Math.max(1, Math.min(barCount, Math.floor((width - lead) / barMin)));
  return { lead, perRow, evenW: (width - BAR_NUMBER_ROOM - lead - 1) / perRow };
}
