import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { fireEvent, render, waitFor } from "@testing-library/react";
import { SONGS, timeline } from "@/lib/songs";
import { Score } from "./score";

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
  await waitFor(() => expect(container.querySelectorAll("[data-row] svg").length).toBeGreaterThan(1), {
    timeout: 10_000,
  });
  expect(container.textContent).toContain("♩ = 120Soul");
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
