import type * as VexFlow from "vexflow/core";

export type Pen = { font: string; measureText(text: string): TextMetrics };
export type Fonts = { typed: string; pencil: string };
type Box = { x0: number; x1: number; top: number; bottom: number };

const escape = (text: string) => text.replace(/[&<"]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&quot;"));

export class SvgNode {
  readonly attrs = new Map<string, string>();
  readonly children: SvgNode[] = [];
  readonly style: { width?: string; height?: string } = {};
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
  hasClass(name: string) {
    return !!this.attrs.get("class")?.split(" ").includes(name);
  }
  toString(): string {
    let out = `<${this.nodeName}`;
    for (const [name, value] of this.attrs) out += ` ${name}="${escape(value)}"`;
    return `${out}>${escape(this.textContent)}${this.children.join("")}</${this.nodeName}>`;
  }
}

const SIZE = /^([\d.]+)(pt|px)?$/;
function px(size: string | undefined) {
  const [, n, unit] = size?.match(SIZE) ?? [];
  return n === undefined ? 0 : unit === "pt" ? (Number(n) * 4) / 3 : Number(n);
}
const WEIGHTS: Record<string, string> = { normal: "400", bold: "700" };

function inherited(node: SvgNode, name: string) {
  for (let n: SvgNode | undefined = node; n; n = n.parent) {
    const value = n.attrs.get(name);
    if (value !== undefined) return value;
  }
}

const TYPED_SIZE = 14;
const TYPED_LETTER_SPACING = -0.04 * TYPED_SIZE;

function inTabNote(text: SvgNode) {
  for (let n = text.parent; n; n = n.parent) if (n.hasClass("vf-tabnote")) return true;
  return false;
}

function restyle(text: SvgNode, fonts: Fonts) {
  const [family, size] = [text.attrs.get("font-family"), text.attrs.get("font-size")];
  const font: Record<string, string> = {};
  const typed = () =>
    Object.assign(font, {
      "font-family": fonts.typed,
      "font-size": `${TYPED_SIZE}px`,
      "letter-spacing": `${TYPED_LETTER_SPACING}px`,
    });
  const pencil = (pixels: number) =>
    Object.assign(font, { "font-family": fonts.pencil, "font-size": `${pixels}px`, "font-weight": "400" });
  if (text.parent?.nodeName === "g" && text.parent.parent?.nodeName === "svg") font["font-family"] = fonts.typed;
  if (family === "Academico") typed();
  if (family === "sans-serif" || family === "serif") pencil(family === "serif" ? 18 : 13);
  if (family === "lyric") pencil(15);
  if (inTabNote(text) && size !== "30pt" && !family?.includes("Bravura")) typed();
  if (family === "sans-serif" && size === "12pt") Object.assign(font, { "font-size": "18px", "font-weight": "500" });
  for (const [name, value] of Object.entries(font)) text.setAttribute(name, value);
}

export function fontOf(text: SvgNode) {
  const family = inherited(text, "font-family") ?? "sans-serif";
  const size = px(inherited(text, "font-size"));
  const weight = inherited(text, "font-weight") ?? "normal";
  const style = inherited(text, "font-style") ?? "normal";
  const spacing = parseFloat(inherited(text, "letter-spacing") ?? "0");
  return { font: `${style} ${WEIGHTS[weight] ?? weight} ${size}px ${family}`, size, spacing };
}

const NUMBER = /-?[\d.]+(?:e-?\d+)?/g;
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
      xs.push(...cubicTurns(x, x + (2 * (n[0] - x)) / 3, tx + (2 * (n[0] - tx)) / 3, tx));
      ys.push(...cubicTurns(y, y + (2 * (n[1] - y)) / 3, ty + (2 * (n[1] - ty)) / 3, ty));
    } else if (command === "A" && Math.abs(Math.hypot(tx - x, ty - y) - 2 * n[0]) < 0.01) {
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
    save() {
      this.stateStack.push({ state: { ...this.state }, attributes: { ...this.attributes } });
      return this;
    }
    restore() {
      const saved = this.stateStack.pop();
      if (saved) Object.assign(this, saved);
      return this;
    }
    fillText(text: string, x: number, y: number) {
      super.fillText(text, x, y);
      if (text) restyle(this.lastText(), this.fonts);
      return this;
    }
    measureText(text: string) {
      const node = new SvgNode("text");
      node.textContent = text;
      this.applyAttributes(node as unknown as SVGElement, this.attributes);
      node.parent = this.parent as unknown as SvgNode;
      restyle(node, this.fonts);
      const m = this.measure(fontOf(node).font, text);
      const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
      return { x: 0, y: -m.actualBoundingBoxAscent, width: this.widthOf(node), height };
    }
    open(cls?: string) {
      return this.openGroup(cls) as unknown as SvgNode;
    }
    markup() {
      return String(this.svg);
    }
    groupOf(note: VexFlow.Element) {
      return this.byId.get(String(note.getAttribute("id")));
    }
    lastText() {
      return (this.parent as unknown as SvgNode).lastChild as SvgNode;
    }
    widthOf(text: SvgNode, chars = text.textContent.length) {
      const { font, spacing } = fontOf(text);
      return this.measure(font, text.textContent.slice(0, chars)).width + spacing * chars;
    }
    sizeOf(text: SvgNode) {
      return fontOf(text).size;
    }
    ink(group: SvgNode): Box[] {
      const boxes: Box[] = [];
      for (const el of group.all("path", "rect", "text")) {
        const at = (name: string) => Number(el.attrs.get(name) ?? 0);
        if (el.nodeName === "text") {
          const m = this.measure(fontOf(el).font, el.textContent);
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
const classes = new WeakMap<typeof VexFlow, ContextClass>();

export function rowContext(VF: typeof VexFlow, measure: Measure, fonts: Fonts): RowContext {
  let Context = classes.get(VF);
  if (!Context) classes.set(VF, (Context = contextClass(VF)));
  return new Context(measure, fonts);
}
