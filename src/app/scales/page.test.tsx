import { beforeEach, expect, test } from "bun:test";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { type AudioStub, stubAudio } from "../../../test/audio";
import ScalesPage from "./page";

let audio: AudioStub;
beforeEach(() => {
  audio = stubAudio();
});

const notes = () => screen.getAllByRole("listitem").map((li) => li.textContent);

test("shows the chosen key and scale with its notes", () => {
  render(<ScalesPage />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("A Major (Ionian)");
  expect(notes()).toEqual(["A", "B", "C♯", "D", "E", "F♯", "G♯"]);

  fireEvent.click(screen.getByRole("button", { name: "C" }));
  fireEvent.click(screen.getByRole("button", { name: "Minor pentatonic" }));
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("C Minor pentatonic");
  expect(notes()).toEqual(["C", "E♭", "F", "G", "B♭"]);
  expect(screen.getByRole("button", { name: "Minor pentatonic" }).getAttribute("aria-current")).toBe("true");
});

test("flat keys are spelled with flats, one of each letter", () => {
  render(<ScalesPage />);
  fireEvent.click(screen.getByRole("button", { name: "A♯/B♭" }));
  expect(notes()).toEqual(["B♭", "C", "D", "E♭", "F", "G", "A"]);
});

test("Play sends the box up and back down as quarter notes at 120 bpm, Stop silences it", async () => {
  render(<ScalesPage />);
  fireEvent.click(screen.getByRole("button", { name: "Minor pentatonic" }));
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play scale" })));

  const [midis, gap, length] = audio.play.mock.calls[0];
  expect(midis.slice(0, 3)).toEqual([45, 48, 50]);
  expect(midis).toEqual([...midis].reverse());
  expect([gap, length]).toEqual([0.5, 0.55]);

  const stopsBefore = audio.stopAll.mock.calls.length;
  fireEvent.click(screen.getByRole("button", { name: "Stop" }));
  expect(audio.stopAll.mock.calls.length).toBe(stopsBefore + 1);
  expect(screen.getByRole("button", { name: "Play scale" })).toBeTruthy();
});

test("a failed sample download puts the button back", async () => {
  audio.play.mockImplementationOnce(() => Promise.reject(new Error("offline")));
  render(<ScalesPage />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play scale" })));
  expect(screen.getByRole("button", { name: "Play scale" })).toBeTruthy();
});
