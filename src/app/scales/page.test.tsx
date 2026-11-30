import { beforeEach, expect, test } from "bun:test";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { type AudioStub, stubAudio } from "../../../test/audio";
import { route } from "../../../test/navigation";
import { renderSettled } from "../../../test/render";
import ScalesPage from "./page";

let audio: AudioStub;
beforeEach(() => {
  audio = stubAudio();
});

const notes = () => screen.getAllByRole("listitem").map((li) => li.textContent);
const press = (name: string) => act(async () => fireEvent.click(screen.getByRole("button", { name })));
/** Picks an option of a select of the title: "Key" or "Scale". */
const pick = async (select: string, option: string) => {
  await act(async () => fireEvent.click(screen.getByRole("combobox", { name: select })));
  const item = await screen.findByRole("option", { name: option });
  // A mouse click selects an item only when it starts on the item, as a real click does.
  await act(async () => {
    fireEvent.pointerDown(item, { pointerType: "mouse" });
    fireEvent.click(item);
  });
};

test("shows the chosen key and scale with its notes", async () => {
  await renderSettled(<ScalesPage />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("A Major (Ionian)");
  expect(notes()).toEqual(["A", "B", "C♯", "D", "E", "F♯", "G♯"]);

  await pick("Key", "C");
  await pick("Scale", "Minor pentatonic");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("C Minor pentatonic");
  expect(notes()).toEqual(["C", "E♭", "F", "G", "B♭"]);
  expect(screen.getByRole("combobox", { name: "Scale" }).textContent).toBe("Minor pentatonic");
});

test("a key is spelled the way that needs fewer sharps or flats", async () => {
  await renderSettled(<ScalesPage />);
  await pick("Key", "A♯/B♭");
  expect(notes()).toEqual(["B♭", "C", "D", "E♭", "F", "G", "A"]);
  // C sharp major has seven sharps, D flat major five flats.
  await pick("Key", "C♯/D♭");
  expect(notes()).toEqual(["D♭", "E♭", "F", "G♭", "A♭", "B♭", "C"]);
  // C sharp minor has four sharps, D flat minor eight flats.
  await pick("Scale", "Natural minor (Aeolian)");
  expect(notes()).toEqual(["C♯", "D♯", "E", "F♯", "G♯", "A", "B"]);
});

test("Play counts in four beats, then sends the box up and back down as quarter notes at 120 bpm; Pause silences it", async () => {
  await renderSettled(<ScalesPage />);
  await pick("Scale", "Minor pentatonic");
  await press("Play");

  const [hits, clicks = []] = audio.playHits.mock.calls[0];
  const midis = hits.map((h) => h.midi);
  expect(midis.slice(0, 3)).toEqual([45, 48, 50]);
  expect(midis).toEqual([...midis].reverse());
  // Four beats of count-in at half a second each come first.
  expect(hits.slice(0, 3).map((h) => [h.at, h.length])).toEqual([
    [2, 0.5],
    [2.5, 0.5],
    [3, 0.5],
  ]);
  // The four count-in clicks always sound; the metronome's own clicks follow, on its bus.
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
  await renderSettled(<ScalesPage />);
  await press("Play");
  // Long after the last note.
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
});

test("the tempo slider sets how fast the scale plays, even while it plays", async () => {
  await renderSettled(<ScalesPage />);
  fireEvent.change(screen.getByLabelText("Tempo"), { target: { value: "60" } });
  expect(screen.getByText("60")).toBeTruthy();
  await press("Play");
  // Half the written tempo: a quarter note lasts one second, after four seconds of count-in.
  expect(audio.playHits.mock.calls[0][0].slice(0, 2).map((h) => h.at)).toEqual([4, 5]);

  // Twice the tempo while it plays: it starts again from where it is, at half a second a note.
  await act(async () => fireEvent.change(screen.getByLabelText("Tempo"), { target: { value: "120" } }));
  const [hits] = audio.playHits.mock.calls.at(-1)!;
  expect(hits[1].at - hits[0].at).toBe(0.5);
});

test("the playbar mutes the guitar, turns the metronome on and hides the notation", async () => {
  await renderSettled(<ScalesPage />);
  audio.setVolume.mockClear();
  await press("Guitar");
  await press("Click");
  expect(audio.setVolume.mock.calls).toEqual([
    [0, 0],
    [1, "metronome"],
  ]);
  await press("Show notation");
  expect(screen.getByRole("button", { name: "Show notation" }).getAttribute("aria-pressed")).toBe("false");
});

test("a failed sample download puts the button back", async () => {
  audio.playHits.mockImplementationOnce(() => Promise.reject(new Error("offline")));
  await renderSettled(<ScalesPage />);
  await press("Play");
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

test("the title selects the key and the scale", async () => {
  await renderSettled(<ScalesPage />);
  expect(screen.getByRole("combobox", { name: "Key" }).textContent).toBe("A");
  expect(screen.getByRole("combobox", { name: "Scale" }).textContent).toBe("Major (Ionian)");
});

test("two toggles hide the score and the fretboard; with no score, Notes is disabled", async () => {
  await renderSettled(<ScalesPage />);
  const toggle = (name: string) => screen.getByRole("button", { name });
  expect(toggle("Notation and tab").getAttribute("aria-pressed")).toBe("true");

  expect(screen.queryByLabelText(/on the fretboard/)).not.toBeNull();
  fireEvent.click(toggle("Fretboard"));
  expect(screen.queryByLabelText(/on the fretboard/)).toBeNull();

  expect(document.querySelector('[data-slot="score"]')).not.toBeNull();
  fireEvent.click(toggle("Notation and tab"));
  expect(toggle("Notation and tab").getAttribute("aria-pressed")).toBe("false");
  expect(document.querySelector('[data-slot="score"]')).toBeNull();
  expect((screen.getByRole("button", { name: "Show notation" }) as HTMLButtonElement).disabled).toBe(true);
});

test("the key and the scale are in the URL, so a reload keeps them", async () => {
  route.search = "key=C&scale=minor-pentatonic";
  await renderSettled(<ScalesPage />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("C Minor pentatonic");

  await pick("Scale", "Major (Ionian)");
  expect(window.location.search).toBe("?key=C");
  await pick("Key", "A");
  expect(window.location.search).toBe("");
  await pick("Scale", "Harmonic minor");
  expect(window.location.search).toBe("?scale=harmonic-minor");
  window.history.replaceState(null, "", "/");
});
