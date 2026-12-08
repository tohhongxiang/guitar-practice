import type * as VexFlow from "vexflow/core";

export type VF = typeof VexFlow;

const X_NOTEHEAD = "\uE0A9";
const SHORTHAND = /^\s*(?:(italic|oblique)\s+)?(?:(bold|normal|\d{3})\s+)?([\d.]+[a-z%]+)\s+(.+?)\s*$/;

let vexflow: Promise<VF> | undefined;
export const loadVexFlow = () =>
  (vexflow ??= (async () => {
    const VF = await import("vexflow/core");
    VF.VexFlow.setFonts("Bravura", "Academico");
    Object.assign(VF.MetricsDefaults.TabNote.text, { fontSize: 10.5, fontWeight: "bold" });
    for (const text of [
      VF.MetricsDefaults.TabNote.text,
      VF.MetricsDefaults.Annotation,
      VF.MetricsDefaults.Bend,
      VF.MetricsDefaults.TabTie,
    ])
      Object.assign(text, { fontFamily: "Academico" });
    VF.Metrics.clear();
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
    const parseWithDom = VF.Font.fromCSSString;
    VF.Font.fromCSSString = (shorthand: string) => {
      const [, style = "normal", weight = "normal", size, family] = shorthand.match(SHORTHAND) ?? [];
      return family ? { family: family.split(/\s*,\s*/).join(", "), size, weight, style } : parseWithDom(shorthand);
    };
    const place = VF.TabNote.prototype.getModifierStartXY;
    VF.TabNote.prototype.getModifierStartXY = function (this: VexFlow.TabNote, position: number, index: number) {
      const at = place.call(this, position, index);
      const { ABOVE, BELOW } = VF.Modifier.Position;
      return position === ABOVE || position === BELOW ? { ...at, x: this.getAbsoluteX() } : at;
    };
    const toElement = VF.TabNote.tabToElement;
    VF.TabNote.tabToElement = (fret: string) => {
      const el = toElement(fret);
      if (fret === "X") el.setText(X_NOTEHEAD);
      return el;
    };
    return VF;
  })().catch((error) => {
    vexflow = undefined;
    throw error;
  }));
