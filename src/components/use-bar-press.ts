import { type RefObject, useEffect, useRef, useState } from "react";
import type { Section } from "@/lib/songs";
import { scroller } from "@/lib/utils";

export type BarBox = { row: HTMLElement; x: number; width: number };
export type Drawn = { ids: string[]; x: number; row: HTMLElement; bar: number };

type Point = { x: number; y: number };
type Press = { bar: number; start: Point; now: Point; view: HTMLElement; drag: boolean };

const outside = (v: number, from: number, to: number) => Math.max(from - v, 0, v - to);

const nearest = <T>(items: T[], far: (item: T) => number) =>
  items.map((item) => ({ item, far: far(item) })).reduce((a, b) => (b.far < a.far ? b : a)).item;

function barUnder(boxes: BarBox[], { x, y }: Point) {
  const row = nearest([...new Set(boxes.map((box) => box.row))], (row) => {
    const { top, bottom } = row.getBoundingClientRect();
    return outside(y, top, bottom);
  });
  const left = row.getBoundingClientRect().left;
  const inRow = boxes.filter((box) => box.row === row);
  return boxes.indexOf(nearest(inRow, (box) => outside(x - left, box.x, box.x + box.width)));
}

function sectionTo(boxes: BarBox[], { bar, view }: Press, { x, y }: Point): Section {
  const { top, bottom } = view.getBoundingClientRect();
  const other = barUnder(boxes, { x, y: Math.min(Math.max(y, top), bottom) });
  return { from: Math.min(bar, other), to: Math.max(bar, other) };
}

const DRAG = { mouse: 6, touch: 12 };
const isDrag = (pointerType: string, dx: number, dy: number) =>
  pointerType === "touch" ? Math.abs(dx) >= DRAG.touch : Math.hypot(dx, dy) >= DRAG.mouse;
const SCROLL_EDGE = 40;
const SCROLL_STEP = 8;

export function useBarPress(
  boxes: BarBox[],
  notes: RefObject<Drawn[]>,
  onSeek: (index: number) => void,
  onSection: (section: Section) => void,
) {
  const held = useRef<Press | null>(null);
  const [draft, setDraft] = useState<Section | null>(null);
  const dragging = draft !== null;

  useEffect(() => {
    if (!dragging) return;
    let raf = requestAnimationFrame(function frame() {
      const press = held.current;
      if (press) {
        const { start, now, view } = press;
        const { top, bottom } = view.getBoundingClientRect();
        if (now.y < top + SCROLL_EDGE && start.y - now.y > SCROLL_EDGE) view.scrollTop -= SCROLL_STEP;
        if (now.y > bottom - SCROLL_EDGE && now.y - start.y > SCROLL_EDGE) view.scrollTop += SCROLL_STEP;
        const next = sectionTo(boxes, press, now);
        setDraft((d) => (d?.from === next.from && d.to === next.to ? d : next));
      }
      raf = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [dragging, boxes]);

  const end = (e: React.PointerEvent) => {
    const press = held.current;
    if (press && e.type === "pointerup") {
      const pointerNow = { x: e.clientX, y: e.clientY };
      if (press.drag) onSection(sectionTo(boxes, press, pointerNow));
      else {
        const { row } = boxes[barUnder(boxes, pointerNow)];
        const inRow = notes.current.filter((note) => note.row === row);
        const x = pointerNow.x - row.getBoundingClientRect().left;
        onSeek(notes.current.indexOf(nearest(inRow, (note) => Math.abs(note.x - x))));
      }
    }
    held.current = null;
    setDraft(null);
  };

  return {
    draft,
    handlers: {
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        if (!e.isPrimary || e.button !== 0 || !boxes.length) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const start = { x: e.clientX, y: e.clientY };
        held.current = { bar: barUnder(boxes, start), start, now: start, view: scroller(e.currentTarget), drag: false };
      },
      onPointerMove: (e: React.PointerEvent) => {
        const press = held.current;
        if (!press) return;
        press.now = { x: e.clientX, y: e.clientY };
        if (press.drag) return;
        const [dx, dy] = [press.now.x - press.start.x, press.now.y - press.start.y];
        if (!isDrag(e.pointerType, dx, dy)) return;
        press.drag = true;
        setDraft({ from: press.bar, to: press.bar });
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  };
}
