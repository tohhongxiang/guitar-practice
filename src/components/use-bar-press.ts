import { type RefObject, useEffect, useRef, useState } from "react";
import type { Section } from "@/lib/songs";
import { scroller } from "@/lib/utils";
import type { BarBox, Drawn } from "./score-render";

type Point = { x: number; y: number };

/** How far a value is outside a range. */
const outside = (v: number, from: number, to: number) => Math.max(from - v, 0, v - to);

/** The item that is the least far. */
const nearest = <T>(items: T[], far: (item: T) => number) =>
  items.map((item) => ({ item, far: far(item) })).reduce((a, b) => (b.far < a.far ? b : a)).item;

/** The bar under a point of the screen: in the row at its height, the bar at its x. Outside them, the nearest one. */
function barUnder(boxes: BarBox[], { x, y }: Point) {
  const row = nearest([...new Set(boxes.map((box) => box.row))], (row) => {
    const { top, bottom } = row.getBoundingClientRect();
    return outside(y, top, bottom);
  });
  const left = row.getBoundingClientRect().left;
  const inRow = boxes.filter((box) => box.row === row);
  return boxes.indexOf(nearest(inRow, (box) => outside(x - left, box.x, box.x + box.width)));
}

/** The section from one bar to the bar under a point of the screen. */
function sectionTo(boxes: BarBox[], bar: number, at: Point): Section {
  const other = barUnder(boxes, at);
  return { from: Math.min(bar, other), to: Math.max(bar, other) };
}

// A press that moves this far is a drag. A finger moves more than a mouse before it means to drag.
const DRAG = { mouse: 6, touch: 12 };
// While a drag is this near the top or the foot of the view, the page scrolls this far a frame.
const SCROLL_EDGE = 40;
const SCROLL_STEP = 8;

/**
 * A press on the bars of a score. A press that stays is a click: the playhead goes to the note nearest to it. A press
 * that moves is a drag across bars: it marks a section. Gives the section while a drag draws it, and the pointer
 * handlers for the element that holds the rows.
 */
export function useBarPress(
  boxes: BarBox[],
  notes: RefObject<Drawn[]>,
  onSeek: (index: number) => void,
  onSection: (section: Section) => void,
) {
  // The press: its bar, where it began, where the pointer is now, the box that scrolls the score, and whether it is a
  // drag. A ref, not state: the end of a fast drag can come before the next render.
  const press = useRef<(Point & { bar: number; at: Point; view: HTMLElement; drag: boolean }) | null>(null);
  const [draft, setDraft] = useState<Section | null>(null);
  const dragging = draft !== null;

  // While a drag is on, each frame draws the section to the bar under the pointer. Where the pointer went up to the
  // top of the view, or down to its foot, the page scrolls on: a drag reaches bars that are out of view (on a phone,
  // more than two). A drag along the top row in view, which drifts a little, does not scroll.
  useEffect(() => {
    if (!dragging) return;
    let raf = requestAnimationFrame(function frame() {
      const from = press.current;
      if (from) {
        const { top, bottom } = from.view.getBoundingClientRect();
        if (from.at.y < top + SCROLL_EDGE && from.y - from.at.y > SCROLL_EDGE) from.view.scrollTop -= SCROLL_STEP;
        if (from.at.y > bottom - SCROLL_EDGE && from.at.y - from.y > SCROLL_EDGE) from.view.scrollTop += SCROLL_STEP;
        const next = sectionTo(boxes, from.bar, from.at);
        setDraft((d) => (d?.from === next.from && d.to === next.to ? d : next));
      }
      raf = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [dragging, boxes]);

  const end = (e: React.PointerEvent) => {
    const from = press.current;
    if (from && e.type === "pointerup") {
      const at = { x: e.clientX, y: e.clientY };
      // To the bar under the pointer now: the frames have not drawn the last move of a fast drag.
      if (from.drag) onSection(sectionTo(boxes, from.bar, at));
      else {
        // The note nearest to the click, in the row of the bar under it.
        const { row } = boxes[barUnder(boxes, at)];
        const inRow = notes.current.filter((note) => note.row === row);
        const x = at.x - row.getBoundingClientRect().left;
        onSeek(notes.current.indexOf(nearest(inRow, (note) => Math.abs(note.x - x))));
      }
    }
    press.current = null;
    setDraft(null);
  };

  return {
    draft,
    handlers: {
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        if (!e.isPrimary || e.button !== 0 || !boxes.length) return;
        // The score keeps the pointer, so the press ends here wherever the pointer goes.
        e.currentTarget.setPointerCapture(e.pointerId);
        const at = { x: e.clientX, y: e.clientY };
        press.current = { ...at, at, bar: barUnder(boxes, at), view: scroller(e.currentTarget), drag: false };
      },
      onPointerMove: (e: React.PointerEvent) => {
        const from = press.current;
        if (!from) return;
        from.at = { x: e.clientX, y: e.clientY };
        if (from.drag) return;
        const [dx, dy] = [from.at.x - from.x, from.at.y - from.y];
        // Of a finger only the way to the side counts: up and down, it scrolls the page.
        if (e.pointerType === "touch" ? Math.abs(dx) < DRAG.touch : Math.hypot(dx, dy) < DRAG.mouse) return;
        from.drag = true;
        setDraft({ from: from.bar, to: from.bar });
      },
      onPointerUp: end,
      onPointerCancel: end,
    },
  };
}
