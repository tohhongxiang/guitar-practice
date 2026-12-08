import { beforeEach, expect, test } from "bun:test";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { type AudioStub, stubAudio } from "../../../test/audio";
import { route } from "../../../test/navigation";
import { actSettled, renderSettled } from "../../../test/render";
import ScalesPage from "./page";

let audio: AudioStub;
beforeEach(() => {
  audio = stubAudio();
  route.search = "";
});

const notes = () => screen.getAllByRole("listitem").map((li) => li.textContent);
const press = (name: string) => actSettled(() => fireEvent.click(screen.getByRole("button", { name })));
const pick = async (select: string, option: string) => {
  await act(async () => fireEvent.click(screen.getByRole("combobox", { name: select })));
  const item = await screen.findByRole("option", { name: option });
  await actSettled(() => {
    fireEvent.pointerDown(item, { pointerType: "mouse" });
    fireEvent.click(item);
  });
};

test("shows the chosen key and scale with its notes", async () => {
  await renderSettled(<ScalesPage />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("A Major (Ionian) All positions");
  expect(notes()).toEqual(["A", "B", "C♯", "D", "E", "F♯", "G♯"]);

  await pick("Key", "C");
  await pick("Scale", "Minor pentatonic");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("C Minor pentatonic All positions");
  expect(notes()).toEqual(["C", "E♭", "F", "G", "B♭"]);
  expect(screen.getByRole("combobox", { name: "Scale" }).textContent).toBe("Minor pentatonic");
});

test("a key is spelled the way that needs fewer sharps or flats", async () => {
  await renderSettled(<ScalesPage />);
  await pick("Key", "A♯/B♭");
  expect(notes()).toEqual(["B♭", "C", "D", "E♭", "F", "G", "A"]);
  await pick("Key", "C♯/D♭");
  expect(notes()).toEqual(["D♭", "E♭", "F", "G♭", "A♭", "B♭", "C"]);
  await pick("Scale", "Natural minor (Aeolian)");
  expect(notes()).toEqual(["C♯", "D♯", "E", "F♯", "G♯", "A", "B"]);
});

test("Play counts in four beats, then sends the box up and back down as quarter notes at 120 bpm; Pause silences it", async () => {
  route.search = "position=1";
  await renderSettled(<ScalesPage />);
  await pick("Scale", "Minor pentatonic");
  await press("Play");

  const [hits] = audio.playHits.mock.calls[0];
  const [clicks] = audio.playClicks.mock.calls[0];
  const midis = hits.map((h) => h.midi);
  expect(midis.slice(0, 3)).toEqual([45, 48, 50]);
  expect(midis).toEqual([...midis].reverse());
  expect(hits.slice(0, 3).map((h) => [h.at, h.length])).toEqual([
    [2, 0.5],
    [2.5, 0.5],
    [3, 0.5],
  ]);
  expect(clicks.slice(0, 4).map((c) => c.at)).toEqual([0, 0.5, 1, 1.5]);
  expect(clicks.slice(4).every((c) => c.bus === "metronome")).toBe(true);
  expect(audio.setVolume.mock.calls).toContainEqual([0, "metronome"]);

  const stops = audio.stopAll.mock.calls.length;
  await press("Pause");
  expect(audio.stopAll.mock.calls.length).toBe(stops + 1);
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

test("Restart stops at the first note, and a new key stops the sound", async () => {
  await renderSettled(<ScalesPage />);
  await press("Play");
  let stops = audio.stopAll.mock.calls.length;
  await press("Restart");
  expect(audio.stopAll.mock.calls.length).toBe(stops + 1);
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  expect(screen.getByLabelText("Scale position").getAttribute("aria-valuenow")).toBe("0");

  await press("Play");
  stops = audio.stopAll.mock.calls.length;
  await pick("Key", "C");
  expect(audio.stopAll.mock.calls.length).toBe(stops + 1);
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

test("the scale stops at its end, or starts again with Loop on", async () => {
  route.search = "position=1";
  await renderSettled(<ScalesPage />);
  await press("Play");
  audio.audioTime.mockReturnValue(1000);
  expect(await screen.findByRole("button", { name: "Play" })).toBeTruthy();
  expect(audio.playHits.mock.calls).toHaveLength(1);

  audio.audioTime.mockReturnValue(0);
  await press("Loop");
  expect(screen.getByRole("button", { name: "Loop" }).getAttribute("aria-pressed")).toBe("true");
  await press("Play");
  audio.audioTime.mockReturnValue(1000);
  await waitFor(() => expect(audio.playHits.mock.calls.length).toBeGreaterThan(2));
  expect(screen.getByRole("button", { name: "Pause" })).toBeTruthy();
  const [played, again] = audio.playHits.mock.calls.slice(1, 3).map(([hits]) => hits.map((h) => h.midi));
  expect(played.at(-1)).not.toBe(played[0]);
  expect(again).toEqual(played);
  expect(screen.getByLabelText("Scale position").getAttribute("max")).toBe(`${32 * 4}`);
  await press("Loop");
  expect(screen.getByLabelText("Scale position").getAttribute("max")).toBe(`${33 * 4}`);
});

test("Loop on while the scale plays schedules the rest again, without the last note", async () => {
  route.search = "position=1";
  await renderSettled(<ScalesPage />);
  await press("Play");
  const [full] = audio.playHits.mock.calls[0];
  await press("Loop");
  const [rest] = audio.playHits.mock.calls.at(-1)!;
  expect(audio.playHits.mock.calls).toHaveLength(2);
  expect(rest.map((h) => h.midi)).toEqual(full.slice(0, -1).map((h) => h.midi));
});

test("All positions comes back down the neck to its first note, so a loop leaves out the last note too", async () => {
  await renderSettled(<ScalesPage />);
  await press("Loop");
  await press("Play");
  audio.audioTime.mockReturnValue(1000);
  await waitFor(() => expect(audio.playHits.mock.calls.length).toBeGreaterThan(1));
  const [played, again] = audio.playHits.mock.calls.slice(0, 2).map(([hits]) => hits.map((h) => h.midi));
  expect(played.at(-1)).not.toBe(played[0]);
  expect([...played, played[0]]).toEqual([...played, played[0]].reverse());
  expect(again).toEqual(played);
});

const tempoSlider = async () => {
  const slider = () => screen.queryByLabelText("Tempo", { selector: "input" });
  if (!slider()) await press("Tempo");
  return slider()!;
};
const tempoCaption = () => screen.getByRole("button", { name: "Tempo" }).getAttribute("data-caption");

test("the tempo menu of the playbar sets how fast the scale plays, in bpm, even while it plays", async () => {
  await renderSettled(<ScalesPage />);
  expect(tempoCaption()).toBe("120 bpm");
  fireEvent.change(await tempoSlider(), { target: { value: "60" } });
  expect(tempoCaption()).toBe("60 bpm");
  await press("Play");
  expect(audio.playHits.mock.calls[0][0].slice(0, 2).map((h) => h.at)).toEqual([4, 5]);

  const slider = await tempoSlider();
  await act(async () => fireEvent.change(slider, { target: { value: "120" } }));
  const [hits] = audio.playHits.mock.calls.at(-1)!;
  expect(hits[1].at - hits[0].at).toBe(0.5);
});

test("the playbar mutes the guitar, turns the metronome on and hides the notation, but not the tab too", async () => {
  await renderSettled(<ScalesPage />);
  audio.setVolume.mockClear();
  await press("Guitar");
  await press("Click");
  expect(audio.setVolume.mock.calls).toEqual([
    [0, 0],
    [1, "metronome"],
  ]);
  await press("Notation and tab");
  await press("View");
  await press("Notation");
  expect(screen.getByRole("button", { name: "Notation" }).getAttribute("aria-pressed")).toBe("false");
  expect((screen.getByRole("button", { name: "Tab" }) as HTMLButtonElement).disabled).toBe(true);
});

test("a failed sample download puts the button back", async () => {
  audio.playHits.mockImplementationOnce(() => Promise.reject(new Error("offline")));
  await renderSettled(<ScalesPage />);
  await press("Play");
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

test("the title selects the key, the scale and the position", async () => {
  await renderSettled(<ScalesPage />);
  expect(screen.getByRole("combobox", { name: "Key" }).textContent).toBe("A");
  expect(screen.getByRole("combobox", { name: "Scale" }).textContent).toBe("Major (Ionian)");
  expect(screen.getByRole("combobox", { name: "Position" }).textContent).toBe("All positions");
});

test("a position plays its box up and back down with no rests; All positions plays the five boxes up the neck", async () => {
  await renderSettled(<ScalesPage />);
  await pick("Scale", "Minor pentatonic");
  await pick("Position", "Position 2");
  expect(screen.getByLabelText(/position 2, on the fretboard/)).toBeTruthy();
  await press("Play");
  let midis = audio.playHits.mock.calls[0][0].map((h) => h.midi);
  expect(midis.slice(0, 3)).toEqual([48, 50, 52]);
  expect(midis).toEqual([...midis].reverse());
  expect(midis).toHaveLength(23);
  expect([...document.querySelectorAll('[data-slot="position-box"]')].map((b) => b.textContent)).toEqual(["2"]);
  expect(document.querySelectorAll('[data-slot="scale-note"]:not([data-dim])')).toHaveLength(12);
  expect(document.querySelectorAll('[data-slot="scale-note"][data-dim]').length).toBeGreaterThan(0);
  expect(screen.getByLabelText("Scale position").getAttribute("max")).toBe(`${23 * 4}`);

  await pick("Position", "All positions");
  await press("Play");
  midis = audio.playHits.mock.calls.at(-1)![0].map((h) => h.midi);
  expect(midis).toHaveLength(9 * 23);
  expect(midis).toEqual([...midis].reverse());
  expect(screen.getByLabelText("Scale position").getAttribute("max")).toBe(`${9 * 23 * 4}`);
  expect(midis.slice(0, 2)).toEqual([40, 43]);
  expect(midis.slice(23, 25)).toEqual([43, 45]);
  expect(midis.slice(46, 48)).toEqual([45, 48]);
  const boxes = document.querySelectorAll('[data-slot="position-box"]');
  expect([...boxes].map((b) => b.textContent).sort()).toEqual(["1", "2", "3", "4", "5"]);
  expect(document.querySelector('[data-slot="position-box"][data-active]')?.textContent).toBe("4");
  const dots = document.querySelectorAll('[data-slot="scale-note"]');
  expect(document.querySelectorAll('[data-slot="scale-note"]:not([data-dim])')).toHaveLength(12);
  expect(dots.length).toBeGreaterThan(12);
});

test("two toggles show the score and hide the fretboard; with no score, the views of the score are disabled", async () => {
  await renderSettled(<ScalesPage />);
  const toggle = (name: string) => screen.getByRole("button", { name });
  const notesDisabled = () => (screen.getByRole("button", { name: "Notation" }) as HTMLButtonElement).disabled;

  expect(screen.queryByLabelText(/on the fretboard/)).not.toBeNull();
  fireEvent.click(toggle("Fretboard"));
  expect(screen.queryByLabelText(/on the fretboard/)).toBeNull();

  expect(toggle("Notation and tab").getAttribute("aria-pressed")).toBe("false");
  expect(document.querySelector('[data-slot="score"]')).toBeNull();
  await press("View");
  expect(notesDisabled()).toBe(true);
  fireEvent.click(toggle("Notation and tab"));
  expect(toggle("Notation and tab").getAttribute("aria-pressed")).toBe("true");
  expect(document.querySelector('[data-slot="score"]')).not.toBeNull();
  if (!screen.queryByRole("button", { name: "Notation" })) await press("View");
  expect(notesDisabled()).toBe(false);
});

test("the key, the scale and the position are in the URL, so a reload keeps them", async () => {
  route.search = "key=C&scale=minor-pentatonic&position=3";
  await renderSettled(<ScalesPage />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("C Minor pentatonic Position 3");
  await pick("Position", "All positions");

  await pick("Scale", "Major (Ionian)");
  expect(window.location.search).toBe("?key=C");
  await pick("Key", "A");
  expect(window.location.search).toBe("");
  await pick("Scale", "Harmonic minor");
  expect(window.location.search).toBe("?scale=harmonic-minor");
  await pick("Position", "Position 1");
  expect(window.location.search).toBe("?scale=harmonic-minor&position=1");
  window.history.replaceState(null, "", "/");
});

test("the keys of the speed move the tempo in steps, inside the tempos of the slider", async () => {
  await renderSettled(<ScalesPage />);
  fireEvent.keyDown(document.body, { key: ">" });
  fireEvent.keyDown(document.body, { key: "." });
  expect(tempoCaption()).toBe("130 bpm");
  for (let i = 0; i < 20; i++) fireEvent.keyDown(document.body, { key: "<" });
  expect(tempoCaption()).toBe("60 bpm");
});

test("two clicks on a view toggle before the page renders again are two toggles", async () => {
  await renderSettled(<ScalesPage />);
  const board = () => screen.getByRole("button", { name: "Fretboard" });
  await act(async () => {
    fireEvent.click(board());
    fireEvent.click(board());
  });
  expect(board().getAttribute("aria-pressed")).toBe("true");
});
