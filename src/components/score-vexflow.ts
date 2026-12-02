// Loads VexFlow once, with what the score changes in it: its fonts, and where it puts the marks of a tab note.
import type * as VexFlow from "vexflow/bravura";

export type VF = typeof VexFlow;

let vexflow: Promise<VF> | undefined;
export const loadVexFlow = () =>
  (vexflow ??= (async () => {
    const VF = await import("vexflow/bravura");
    Object.assign(VF.MetricsDefaults.TabNote.text, { fontSize: 10.5, fontWeight: "bold" });
    // Plain text in Academico alone: with VexFlow's "Bravura,Academico", Firefox sizes it by Bravura and cuts
    // the bottom off some of it. The dead-note X is a Bravura glyph and keeps the default.
    for (const text of [
      VF.MetricsDefaults.TabNote.text,
      VF.MetricsDefaults.Annotation,
      VF.MetricsDefaults.Bend,
      VF.MetricsDefaults.TabTie,
    ])
      Object.assign(text, { fontFamily: "Academico" });
    VF.Metrics.clear();
    // VexFlow sets a mark over or under a tab note half the note's width right of the middle of its number.
    const place = VF.TabNote.prototype.getModifierStartXY;
    VF.TabNote.prototype.getModifierStartXY = function (this: VexFlow.TabNote, position: number, index: number) {
      const at = place.call(this, position, index);
      const { ABOVE, BELOW } = VF.Modifier.Position;
      return position === ABOVE || position === BELOW ? { ...at, x: this.getAbsoluteX() } : at;
    };
    // VexFlow draws a dead note's "X" fret as a double sharp; use the X notehead the notation shows instead.
    const toElement = VF.TabNote.tabToElement;
    VF.TabNote.tabToElement = (fret: string) => {
      const el = toElement(fret);
      if (fret === "X") el.setText("\uE0A9");
      return el;
    };
    // The fonts of the page too: the chord names are measured in the font of the design.
    await Promise.all([document.fonts.load("30px Bravura"), document.fonts.ready]);
    return VF;
  })().catch((error) => {
    // A load that failed (no network, or a deploy that took the old files away) is tried again next time.
    vexflow = undefined;
    throw error;
  }));
