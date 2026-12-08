import { afterAll, beforeAll, expect } from "bun:test";
import { render, waitFor } from "@testing-library/react";
import { Score } from "@/components/score";
import { type BarEntry, loadSong } from "@/lib/songs";

const textWidth = (text: string | null) => (text ?? "").length * 6;

export function drawnWidth(text: Element) {
  const fret = !!text.closest(".vf-tabnote");
  const size =
    parseFloat((text as SVGElement).style.fontSize) ||
    (fret ? 14 : text.getAttribute("font-family") === "lyric" ? 15 : 18);
  return (text.textContent ?? "").length * ((6 * size) / 16 - (fret ? 0.56 : 0));
}

export function stubMeasurements() {
  const stubbed: [object, string][] = [
    [globalThis, "ResizeObserver"],
    [HTMLCanvasElement.prototype, "getContext"],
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
        measureText(text: string) {
          return {
            width: (textWidth(text) * Number(/([\d.]+)px/.exec(this.font)?.[1] ?? 16)) / 16,
            actualBoundingBoxAscent: 8,
            actualBoundingBoxDescent: 2,
            fontBoundingBoxAscent: 9,
            fontBoundingBoxDescent: 3,
          };
        },
      }),
    });
    Object.defineProperty(document, "fonts", { configurable: true, value: { load: async () => [] } });
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: () => {} });
  });
}

export const at = (note: number) => ({ playhead: still, noteAt: () => note });
const still = { getPos: () => 0, getLead: () => null, subscribe: () => () => {} };

export async function drawBars(
  bars: BarEntry[],
  {
    notation = true,
    tab = true,
    showLyrics = true,
    key = "C",
    lyrics,
  }: {
    notation?: boolean;
    tab?: boolean;
    showLyrics?: boolean;
    key?: string;
    lyrics?: { words: string; places: string[] };
  } = {},
): Promise<HTMLElement> {
  const song = loadSong({
    slug: "t",
    title: "T",
    artist: "A",
    bpm: 100,
    key,
    ...(lyrics && { words: lyrics.words, lyrics: lyrics.places }),
    parts: [{ name: "Guitar", bars }],
  });
  const { container } = render(
    <Score
      song={song}
      bars={song.parts[0].bars}
      notation={notation}
      tab={tab}
      lyrics={showLyrics}
      {...at(-1)}
      follow={false}
      onSeek={() => {}}
      section={null}
      onSection={() => {}}
      onClear={() => {}}
    />,
  );
  await waitFor(() => expect(container.querySelector("[data-slot=score-skeleton]") === null).toBe(true), {
    timeout: 10_000,
  });
  return container;
}
