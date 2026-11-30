import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { loadSong, SONGS, timeline } from "@/lib/songs";
import { Score } from "./score";
import { fitWidths } from "./score-render";

const textWidth = (text: string | null) => (text ?? "").length * 6;
const stubbed: [object, string][] = [
  [globalThis, "ResizeObserver"],
  [HTMLCanvasElement.prototype, "getContext"],
  [SVGElement.prototype, "getBBox"],
  [document, "fonts"],
  [HTMLElement.prototype, "scrollIntoView"],
];
const originals = stubbed.map(([target, key]) => Object.getOwnPropertyDescriptor(target, key));
afterAll(() =>
  stubbed.forEach(([target, key], i) => {
    const original = originals[i];
    if (original) Object.defineProperty(target, key, original);
    else Reflect.deleteProperty(target, key);
  }),
);

beforeAll(() => {
  Object.assign(globalThis, {
    ResizeObserver: class {
      constructor(private report: (entries: { contentRect: { width: number } }[]) => void) {}
      observe() {
        this.report([{ contentRect: { width: 1100 } }]);
      }
      disconnect() {}
    },
  });
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    configurable: true,
    value: () => ({
      font: "",
      measureText: (text: string) => ({
        width: textWidth(text),
        actualBoundingBoxAscent: 8,
        actualBoundingBoxDescent: 2,
        fontBoundingBoxAscent: 9,
        fontBoundingBoxDescent: 3,
      }),
    }),
  });
  Object.defineProperty(SVGElement.prototype, "getBBox", {
    configurable: true,
    value(this: SVGElement) {
      return { x: 0, y: -8, width: textWidth(this.textContent), height: 10 };
    },
  });
  Object.defineProperty(document, "fonts", { configurable: true, value: { load: async () => [] } });
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: () => {} });
});

const song = SONGS.find((s) => s.slug === "on-broadway") ?? SONGS[0];
const bars = song.parts[0].bars;

test("draws the part in rows, marks the playing note and seeks to the note clicked", async () => {
  const onSeek = mock<(index: number) => void>(() => {});
  const { container, rerender } = render(
    <Score song={song} bars={bars} notation active={-1} follow={false} onSeek={onSeek} />,
  );
  // The first drawing goes row by row: it is whole when the skeleton is gone.
  await waitFor(
    () => {
      expect(container.querySelectorAll("[data-row] svg").length).toBeGreaterThan(1);
      // A boolean: a failed check that prints the whole skeleton, on every change of the page, never ends.
      expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(true);
    },
    { timeout: 10_000 },
  );
  expect(container.textContent).toContain("♩︎ = 120Soul");
  expect(container.querySelector(".vf-active")).toBeNull();

  const notes = timeline(bars);
  const first = notes.findIndex(({ event }) => event.notes.length > 0);
  rerender(<Score song={song} bars={bars} notation active={first} follow={false} onSeek={onSeek} />);
  expect(container.querySelectorAll(".vf-active").length).toBeGreaterThan(0);

  const row = container.querySelector("[data-row]");
  if (!row) throw new Error("no rows drawn");
  fireEvent.click(row, { clientX: 0 });
  expect(onSeek).toHaveBeenCalledWith(0);
}, 30_000);

test("a grace note's slur joins the chord note on its own string", async () => {
  const graced = loadSong({
    slug: "grace",
    title: "Grace",
    artist: "Test",
    bpm: 100,
    key: "C",
    parts: [{ name: "Guitar", bars: ["e(3)5+A2:16"] }],
  });
  const { container } = render(
    <Score song={graced} bars={graced.parts[0].bars} notation active={-1} follow={false} onSeek={() => {}} />,
  );
  const slurs = () => [...container.querySelectorAll(".vf-stavetie path")];
  await waitFor(() => expect(slurs().length).toBe(2), { timeout: 10_000 });
  for (const slur of slurs()) {
    // "M x y Q cx cy x y ...": the slur's two ends.
    const [, from, , , , to] = (slur.getAttribute("d") ?? "").match(/-?[\d.]+/g)!.map(Number);
    expect(Math.abs(from - to)).toBeLessThan(15);
  }
}, 30_000);

test("fitWidths widens a crowded bar and keeps the others even", () => {
  expect(fitWidths([100, 300, 100, 100], 800)).toEqual([
    166.66666666666666, 300, 166.66666666666666, 166.66666666666666,
  ]);
  expect(fitWidths([100, 100], 400)).toEqual([200, 200]);
  // Too little room for all: each bar keeps its part of the need.
  expect(fitWidths([300, 100], 200)).toEqual([150, 50]);
});
