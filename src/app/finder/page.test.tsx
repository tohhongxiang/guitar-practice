import { beforeEach, expect, test } from "bun:test";
import { fireEvent, render, screen } from "@testing-library/react";
import { type AudioStub, stubAudio } from "../../../test/audio";
import FinderPage from "./page";

let audio: AudioStub;
beforeEach(() => {
  audio = stubAudio();
});

const fret = (string: string, f: number) =>
  screen.getByRole("button", { name: `${string} string, ${f === 0 ? "open" : `fret ${f}`}` });
const chordName = () => screen.queryByRole("heading", { level: 2 })?.textContent;

test("starts on Dm7 and lists its other names", () => {
  render(<FinderPage />);
  expect(chordName()).toBe("Dm7");
  expect(screen.getByText(/Also called/).textContent).toBe("Also called F6/D");
  expect(fret("A", 5).getAttribute("aria-pressed")).toBe("true");
});

test("clicking a fret moves the string's note, clicking it again mutes the string", () => {
  render(<FinderPage />);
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
  fireEvent.click(screen.getByRole("button", { name: /Play/ }));
  expect(audio.strum.mock.calls).toEqual([[[50, 57, 60, 65, 69]]]);

  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  expect(chordName()).toBeUndefined();
  expect(screen.getByText("Place at least two notes to name a chord.")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Play/ }).hasAttribute("disabled")).toBe(true);
});

test("notes that make no chord say so", () => {
  render(<FinderPage />);
  fireEvent.click(screen.getByRole("button", { name: "Clear" }));
  fireEvent.click(fret("E", 0));
  fireEvent.click(fret("A", 1));
  expect(screen.getByText("These notes don't make a named chord.")).toBeTruthy();
});
