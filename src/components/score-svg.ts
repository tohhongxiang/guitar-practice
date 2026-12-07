// A row of the score with no page: VexFlow's SVG context writes to these nodes, and a row is their text. The sizes
// that the page would give (the width of a text in the font of the design, the box of a path) are found here, with a
// canvas, so a row can be drawn in a worker.
import type * as VexFlow from "vexflow/core";

/** The 2D context of a canvas, as far as a text is measured with it. */
export type Pen = { font: string; measureText(text: string): TextMetrics };
/** The font stacks of the design that score.css gives the texts of a score. */
export type Fonts = { typed: string; pencil: string };
type Box = { x0: number; x1: number; top: number; bottom: number };

const escape = (text: string) => text.replace(/[&<"]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&quot;"));

export class SvgNode {
  readonly attrs = new Map<string, string>();
  readonly children: SvgNode[] = [];
  readonly style: { fontSize?: string; width?: string; height?: string } = {};
  parent?: SvgNode;
  textContent = "";
  constructor(readonly nodeName: string) {}

  setAttribute(name: string, value: unknown) {
    this.attrs.set(name, String(value));
  }
  setAttributeNS(_namespace: null, name: string, value: unknown) {
    this.setAttribute(name, value);
  }
  getAttribute(name: string) {
    return this.attrs.get(name) ?? null;
  }
  appendChild(child: SvgNode) {
    child.parent = this;
    this.children.push(child);
    return child;
  }
  removeChild(child: SvgNode) {
    this.children.splice(this.children.indexOf(child), 1);
    child.parent = undefined;
    return child;
  }
  remove() {
    this.parent?.removeChild(this);
  }
  get lastChild(): SvgNode | null {
    return this.children.at(-1) ?? null;
  }
  /** The nodes under this one that have one of the names, in the order they are drawn. */
  all(...names: string[]) {
    const found: SvgNode[] = [];
    const visit = (node: SvgNode) => {
      for (const child of node.children) {
        if (names.includes(child.nodeName)) found.push(child);
        visit(child);
      }
    };
    visit(this);
    return found;
  }
  /** Whether the node has a class, as VexFlow names it: "vf-tabnote". */
  hasClass(name: string) {
    return !!this.attrs.get("class")?.split(" ").includes(name);
  }
  toString(): string {
    let out = `<${this.nodeName}`;
    for (const [name, value] of this.attrs) out += ` ${name}="${escape(value)}"`;
    // Only the size of a text is a style: VexFlow also sets a width and a height with no unit, which no browser takes.
    if (this.style.fontSize) out += ` style="font-size:${this.style.fontSize}"`;
    return `${out}>${escape(this.textContent)}${this.children.join("")}</${this.nodeName}>`;
  }
}

const SIZE = /^([\d.]+)(pt|px)?$/;
/** A font size of an SVG attribute, in px. */
function px(size: string | undefined) {
  const [, n, unit] = size?.match(SIZE) ?? [];
  return n === undefined ? 0 : unit === "pt" ? (Number(n) * 4) / 3 : Number(n);
}
const WEIGHTS: Record<string, string> = { normal: "400", bold: "700" };

/** The value a node has for an attribute that its children inherit: its own, or that of the nearest group around. */
function inherited(node: SvgNode, name: string) {
  for (let n: SvgNode | undefined = node; n; n = n.parent) {
    const value = n.attrs.get(name);
    if (value !== undefined) return value;
  }
}

/** The font the page draws a text in: its SVG attributes, changed as score.css changes them. The rules here are the
 * rules of score.css for the texts of a score, in the order of their weight: a change there is a change here. */
export function fontOf(text: SvgNode, fonts: Fonts) {
  let family = inherited(text, "font-family") ?? "sans-serif";
  let size = px(inherited(text, "font-size"));
  let weight = inherited(text, "font-weight") ?? "normal";
  const style = inherited(text, "font-style") ?? "normal";
  let spacing = 0;
  const [ownFamily, ownSize] = [text.attrs.get("font-family"), text.attrs.get("font-size")];
  // svg > g > text
  if (text.parent?.nodeName === "g" && text.parent.parent?.nodeName === "svg") family = fonts.typed;
  const typed = () => {
    family = fonts.typed;
    size = 14;
    spacing = -0.04 * 14;
  };
  if (ownFamily === "Academico") typed();
  if (ownFamily === "sans-serif" || ownFamily === "serif") {
    family = fonts.pencil;
    size = ownFamily === "serif" ? 18 : 13;
    weight = "400";
  }
  if (ownFamily === "lyric") {
    family = fonts.pencil;
    size = 15;
    weight = "400";
  }
  // .vf-tabnote text:not([font-size="30pt"], [font-family*="Bravura"])
  let inTabNote = false;
  for (let n = text.parent; n && !inTabNote; n = n.parent) inTabNote = n.hasClass("vf-tabnote");
  if (inTabNote && ownSize !== "30pt" && !ownFamily?.includes("Bravura")) typed();
  if (ownFamily === "sans-serif" && ownSize === "12pt") {
    size = 18;
    weight = "500";
  }
  if (text.style.fontSize) size = parseFloat(text.style.fontSize);
  return { font: `${style} ${WEIGHTS[weight] ?? weight} ${size}px ${family}`, size, spacing };
}

const NUMBER = /-?[\d.]+(?:e-?\d+)?/g;
/** Where a curve from `a` to `d` with the control points `b` and `c` turns, on one axis: its values there. */
function cubicTurns(a: number, b: number, c: number, d: number) {
  const [p, q, r] = [-a + 3 * b - 3 * c + d, 2 * (a - 2 * b + c), b - a];
  const at = (t: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
  const roots =
    Math.abs(p) < 1e-9
      ? Math.abs(q) < 1e-9
        ? []
        : [-r / q]
      : [1, -1].map((sign) => (-q + sign * Math.sqrt(Math.max(0, q * q - 4 * p * r))) / (2 * p));
  return roots.filter((t) => t > 0 && t < 1).map(at);
}

/** The box of a path as VexFlow's context writes it: lines, curves, and the arcs of a whole circle. Nothing for a
 * path that draws nothing. */
export function pathBox(d: string): Box | null {
  const xs: number[] = [];
  const ys: number[] = [];
  let [x, y] = [0, 0];
  for (const [, command, rest] of d.matchAll(/([MLCQAZ])([^MLCQAZ]*)/g)) {
    const n = (rest.match(NUMBER) ?? []).map(Number);
    if (command === "Z") continue;
    const [tx, ty] = [n[n.length - 2], n[n.length - 1]];
    if (command === "C") {
      xs.push(...cubicTurns(x, n[0], n[2], tx));
      ys.push(...cubicTurns(y, n[1], n[3], ty));
    } else if (command === "Q") {
      // A quadratic curve is a cubic one with both control points two thirds of the way to its own.
      xs.push(...cubicTurns(x, x + (2 * (n[0] - x)) / 3, tx + (2 * (n[0] - tx)) / 3, tx));
      ys.push(...cubicTurns(y, y + (2 * (n[1] - y)) / 3, ty + (2 * (n[1] - ty)) / 3, ty));
    } else if (command === "A" && Math.abs(Math.hypot(tx - x, ty - y) - 2 * n[0]) < 0.01) {
      // Half of a circle, as the context draws a whole one: the two halves give the box of the circle.
      const [cx, cy, r] = [(x + tx) / 2, (y + ty) / 2, n[0]];
      xs.push(cx - r, cx + r);
      ys.push(cy - r, cy + r);
    }
    xs.push(tx);
    ys.push(ty);
    [x, y] = [tx, ty];
  }
  const box = { x0: Math.min(...xs), x1: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  return xs.length && (box.x1 > box.x0 || box.bottom > box.top) ? box : null;
}

/** Measures texts with a canvas, each text of a font once. */
export function measurer(pen: Pen) {
  const fonts = new Map<string, Map<string, TextMetrics>>();
  let current = "";
  return (font: string, text: string) => {
    let texts = fonts.get(font);
    if (!texts) fonts.set(font, (texts = new Map()));
    let metrics = texts.get(text);
    if (!metrics) {
      if (current !== font) pen.font = current = font;
      texts.set(text, (metrics = pen.measureText(text)));
    }
    return metrics;
  };
}
export type Measure = ReturnType<typeof measurer>;

/** VexFlow measures every glyph and text with the 2D context of one canvas: this gives it one that measures a text
 * of a font once. */
export function measureWith(VF: typeof VexFlow, measure: Measure) {
  let font = "";
  const pen = {
    set font(value: string) {
      font = value;
    },
    measureText: (text: string) => measure(font, text),
  };
  VF.Element.setTextMeasurementCanvas({ getContext: () => pen } as unknown as OffscreenCanvas);
}

function contextClass(VF: typeof VexFlow) {
  return class RowContext extends VF.SVGContext {
    /** The group of each note and stave, by the id VexFlow gave it. */
    readonly byId = new Map<string, SvgNode>();

    constructor(
      readonly measure: Measure,
      readonly fonts: Fonts,
    ) {
      super(new SvgNode("div") as unknown as HTMLElement);
    }
    create<K extends keyof SVGElementTagNameMap>(name: K) {
      return new SvgNode(name) as unknown as SVGElementTagNameMap[K];
    }
    openGroup(cls?: string, id?: string) {
      const group = super.openGroup(cls, id);
      if (id) this.byId.set(id, group as unknown as SvgNode);
      return group;
    }
    // VexFlow keeps the state of the context as deep copies. The state is flat: plain copies are the same, faster.
    save() {
      this.stateStack.push({ state: { ...this.state }, attributes: { ...this.attributes } });
      return this;
    }
    restore() {
      const saved = this.stateStack.pop();
      if (saved) Object.assign(this, saved);
      return this;
    }
    /** Opens a group, as openGroup does, and gives its node. */
    open(cls?: string) {
      return this.openGroup(cls) as unknown as SvgNode;
    }
    /** The row as the text of an SVG. */
    markup() {
      return String(this.svg);
    }
    /** The group that VexFlow drew a note in, if it drew it. */
    groupOf(note: VexFlow.Element) {
      return this.byId.get(String(note.getAttribute("id")));
    }
    /** The text drawn last. */
    lastText() {
      return (this.parent as unknown as SvgNode).lastChild as SvgNode;
    }
    /** The width of a text as the page draws it, or of its first `chars` characters. */
    widthOf(text: SvgNode, chars = text.textContent.length) {
      const { font, spacing } = fontOf(text, this.fonts);
      return this.measure(font, text.textContent.slice(0, chars)).width + spacing * chars;
    }
    /** The size of a text as the page draws it, in px. */
    sizeOf(text: SvgNode) {
      return fontOf(text, this.fonts).size;
    }
    /** Where each part of a group's drawing reaches: its x-range, top and bottom. */
    ink(group: SvgNode): Box[] {
      const boxes: Box[] = [];
      for (const el of group.all("path", "rect", "text")) {
        // VexFlow leaves out an attribute that is 0.
        const at = (name: string) => Number(el.attrs.get(name) ?? 0);
        if (el.nodeName === "text") {
          // SVG boxes text by its font's full height, several times a music glyph's: measure the glyph itself.
          const m = this.measure(fontOf(el, this.fonts).font, el.textContent);
          const [x, y] = [at("x"), at("y")];
          boxes.push({
            x0: x,
            x1: x + m.width,
            top: y - m.actualBoundingBoxAscent,
            bottom: y + m.actualBoundingBoxDescent,
          });
        } else if (el.nodeName === "path") {
          const box = pathBox(el.attrs.get("d") ?? "");
          if (box) boxes.push(box);
        } else {
          const [x, y, width, height] = [at("x"), at("y"), at("width"), at("height")];
          if (width || height) boxes.push({ x0: x, x1: x + width, top: y, bottom: y + height });
        }
      }
      return boxes;
    }
  };
}
type ContextClass = ReturnType<typeof contextClass>;
export type RowContext = InstanceType<ContextClass>;
// One class for each VexFlow: a class made for each row would be new code for the engine each time.
const classes = new WeakMap<typeof VexFlow, ContextClass>();

/** A context that draws a row: VexFlow's SVG context on nodes of its own. */
export function rowContext(VF: typeof VexFlow, measure: Measure, fonts: Fonts): RowContext {
  let Context = classes.get(VF);
  if (!Context) classes.set(VF, (Context = contextClass(VF)));
  return new Context(measure, fonts);
}
