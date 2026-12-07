import { beforeEach, expect, test } from "bun:test";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { CHORDS } from "@/lib/chord-shapes";
import { positionMidi } from "@/lib/music";
import { type AudioStub, stubAudio } from "../../../test/audio";
import ChordsPage from "./page";

let audio: AudioStub;
beforeEach(() => {
  audio = stubAudio();
});

const count = () => screen.getByText(/^\d+ chords$/).textContent;
const shown = () => [
  ...new Set(screen.getAllByRole("button", { name: /^Play / }).map((b) => b.getAttribute("aria-label")?.split(",")[0])),
];

test("filters by root, strums a voicing, and Clear filters brings every chord back", () => {
  render(<ChordsPage />);
  expect(count()).toBe(`${CHORDS.length} chords`);
  expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();

  fireEvent.click(within(screen.getByRole("group", { name: "Root" })).getByRole("button", { name: "C♯/D♭" }));
  const cSharp = CHORDS.filter((c) => c.key === "C#");
  expect(count()).toBe(`${cSharp.length} chords`);
  // The page draws the rows in batches of 24; the rest come as the list scrolls.
  expect(shown()).toEqual(cSharp.slice(0, 24).map((c) => `Play ${c.name}`));

  fireEvent.click(screen.getByRole("button", { name: "Play C#m, voicing 2" }));
  const minor = cSharp.find((c) => c.name === "C#m");
  expect(audio.strum.mock.calls).toEqual([[minor ? positionMidi(minor.positions[1]) : []]]);

  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect(count()).toBe(`${CHORDS.length} chords`);
}, 30_000);
