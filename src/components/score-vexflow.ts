// Loads VexFlow once, with what the score changes in it: its fonts, and where it puts the marks of a tab note. The
// fonts themselves are those of the page (score.css): VexFlow only names them.
import type * as VexFlow from "vexflow/core";

export type VF = typeof VexFlow;

const SHORTHAND = /^\s*(?:(italic|oblique)\s+)?(?:(bold|normal|\d{3})\s+)?([\d.]+[a-z%]+)\s+(.+?)\s*$/;

let vexflow: Promise<VF> | undefined;
export const loadVexFlow = () =>
  (vexflow ??= (async () => {
    const VF = await import("vexflow/core");
    VF.VexFlow.setFonts("Bravura", "Academico");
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
    // VexFlow asks for the font and the style of each thing it makes, and makes a deep copy of each answer. The
    // answers are flat: a plain copy is the same, in a tenth of the time. A third of a drawing went on these copies.
    const copied = <T extends object>(find: (key: string) => T) => {
      const found = new Map<string, T>();
      return (key: string) => {
        let value = found.get(key);
        if (!value) found.set(key, (value = find(key)));
        return { ...value };
      };
    };
    VF.Metrics.getFontInfo = copied(VF.Metrics.getFontInfo.bind(VF.Metrics));
    VF.Metrics.getStyle = copied(VF.Metrics.getStyle.bind(VF.Metrics));
    // VexFlow reads a font shorthand with an element of the page, which a worker does not have. The shorthands are
    // its own (Font.toCSSString): style, weight, size, families. A browser gives the families back with ", " between.
    const parse = VF.Font.fromCSSString;
    VF.Font.fromCSSString = (shorthand: string) => {
      const [, style = "normal", weight = "normal", size, family] = shorthand.match(SHORTHAND) ?? [];
      return family ? { family: family.split(/\s*,\s*/).join(", "), size, weight, style } : parse(shorthand);
    };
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
    return VF;
  })().catch((error) => {
    // A load that failed (no network, or a deploy that took the old files away) is tried again next time.
    vexflow = undefined;
    throw error;
  }));
