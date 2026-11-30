import { beforeEach, expect, test } from "bun:test";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { type AudioStub, stubAudio } from "../../../test/audio";
import FinderPage from "./page";

let audio: AudioStub;
beforeEach(() => {
  audio = stubAudio();
});

const fret = (string: string, f: number) =>
  screen.getByRole("button", { name: `${string} string, ${f === 0 ? "open" : `fret ${f}`}` });
const chordName = () => screen.queryByRole("heading", { level: 2 })?.textContent;
// Dm7 at the fifth fret: A5 D7 G5 B6 e5.
const placeDm7 = () =>
  [fret("A", 5), fret("D", 7), fret("G", 5), fret("B", 6), fret("e", 5)].forEach((b) => fireEvent.click(b));

test("starts empty and asks for notes", () => {
  render(<FinderPage />);
  expect(chordName()).toBeUndefined();
  expect(screen.getByText("Click a string at a fret to place a note. Two notes or more name a chord.")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Play/ }).hasAttribute("disabled")).toBe(true);

  fireEvent.click(fret("A", 5));
  expect(screen.getByText("Place at least two notes to name a chord.")).toBeTruthy();
});

test("placed notes name the chord and list its other names", () => {
  render(<FinderPage />);
  placeDm7();
  expect(chordName()).toBe("Dm7");
  expect(screen.getByText(/Also called/).textContent).toBe("Also called F6/D");
  expect(fret("A", 5).getAttribute("aria-pressed")).toBe("true");
});

test("clicking a fret moves the string's note, clicking it again mutes the string", () => {
  render(<FinderPage />);
  placeDm7();
  fireEvent.click(fret("A", 3));
  expect(fret("A", 3).getAttribute("aria-pressed")).toBe("true");
  expect(fret("A", 5).getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(fret("A", 3));
  expect(fret("A", 3).getAttribute("aria-pressed")).toBe("false");
  expect(chordName()).toBe("F/A");
});

test("Enter and Space toggle a fret from the keyboard", () => {
  render(<FinderPage />);
  fireEvent.keyDown(fret("E", 0), { key: "Enter" });
  expect(fret("E", 0).getAttribute("aria-pressed")).toBe("true");
  fireEvent.keyDown(fret("E", 0), { key: " " });
  expect(fret("E", 0).getAttribute("aria-pressed")).toBe("false");
});

test("Play strums the placed notes low to high; Clear empties the board", () => {
  render(<FinderPage />);
  placeDm7();
  fireEvent.click(screen.getByRole("button", { name: /Play/ }));
  expect(audio.strum.mock.calls).toEqual([[[50, 57, 60, 65, 69]]]);

  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(chordName()).toBeUndefined();
  expect(screen.getByText("Click a string at a fret to place a note. Two notes or more name a chord.")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Play/ }).hasAttribute("disabled")).toBe(true);
});

test("notes that make no chord say so", () => {
  render(<FinderPage />);
  fireEvent.click(fret("E", 0));
  fireEvent.click(fret("A", 1));
  expect(screen.getByText("These notes don't make a named chord.")).toBeTruthy();
});

test("the board is one stop of the Tab key, and the arrow keys move from cell to cell", () => {
  render(<FinderPage />);
  // The cells of the board that the Tab key reaches, by name.
  const stops = () =>
    [...document.querySelectorAll('rect[tabindex="0"]')].map((cell) => cell.getAttribute("aria-label"));
  expect(stops()).toEqual(["E string, open"]);
  expect(fret("E", 0).getAttribute("aria-describedby")).toBe(screen.getByText(/^The arrow keys move/).id);

  act(() => fret("E", 0).focus());
  fireEvent.keyDown(fret("E", 0), { key: "ArrowRight" });
  expect(document.activeElement).toBe(fret("E", 1));
  fireEvent.keyDown(fret("E", 1), { key: "ArrowUp" });
  expect(document.activeElement).toBe(fret("A", 1));
  expect(stops()).toEqual(["A string, fret 1"]);
  // At an edge of the board the focus stays.
  fireEvent.keyDown(fret("A", 1), { key: "ArrowLeft" });
  fireEvent.keyDown(fret("A", 0), { key: "ArrowLeft" });
  expect(document.activeElement).toBe(fret("A", 0));
});
