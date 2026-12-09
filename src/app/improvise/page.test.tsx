import { afterEach, beforeEach, expect, test } from "bun:test";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { type AudioStub, stubAudio } from "../../../test/audio";
import { route } from "../../../test/navigation";
import { actSettled, renderSettled } from "../../../test/render";
import ImprovisePage from "./page";

let audio: AudioStub;
beforeEach(() => {
  audio = stubAudio();
  route.search = "";
});
afterEach(() => window.history.replaceState(null, "", "/"));

const press = (name: string) => actSettled(() => fireEvent.click(screen.getByRole("button", { name })));
const pick = async (select: string, option: string) => {
  await act(async () => fireEvent.click(screen.getByRole("combobox", { name: select })));
  const item = await screen.findByRole("option", { name: option });
  await actSettled(() => {
    fireEvent.pointerDown(item, { pointerType: "mouse" });
    fireEvent.click(item);
  });
};
const chord = () => document.querySelector('[data-slot="jam-chord"]')?.textContent;
const steps = () => screen.getAllByRole("listitem").map((li) => li.textContent);
const status = () => document.querySelector('[data-slot="jam-position"] p')?.textContent;
const activeBox = () => document.querySelector('[data-slot="position-box"][data-active]')?.textContent;

test("opens on A minor pentatonic over i–VI–III–VII, in the lowest box, with no seek bar and no Loop button", async () => {
  await renderSettled(<ImprovisePage />);
  expect(screen.getByRole("combobox", { name: "Key" }).textContent).toBe("A");
  expect(screen.getByRole("combobox", { name: "Scale" }).textContent).toBe("Minor pentatonic");
  expect(screen.getByRole("combobox", { name: "Progression" }).textContent).toBe("i–VI–III–VII");
  expect(chord()).toBe("Am");
  expect(steps()).toEqual(["Am", "F", "C", "G"]);
  expect(status()).toBe("Position 4Loop 1 of 8Next: Position 5");
  expect(activeBox()).toBe("4");
  expect(screen.queryByLabelText("Scale position")).toBeNull();
  expect(screen.queryByRole("button", { name: "Loop" })).toBeNull();
});

test("Play counts in one bar, then strums the progression with the click on; the status follows the bars", async () => {
  await renderSettled(<ImprovisePage />);
  await press("Play");
  expect(audio.setVolume.mock.calls).toContainEqual([1, "metronome"]);
  const [hits] = audio.playHits.mock.calls[0];
  expect(hits[0].at).toBeCloseTo(2);
  expect(audio.playClicks.mock.calls[0][0].slice(4).every((c) => c.bus === "metronome")).toBe(true);

  audio.audioTime.mockReturnValue(2 + 5 * 2 + 0.5);
  await waitFor(() => expect(chord()).toBe("F"));
  expect(screen.getByRole("listitem", { current: true }).textContent).toBe("F");
  expect(status()).toBe("Position 4Loop 2 of 8Next: Position 5");

  audio.audioTime.mockReturnValue(2 + 31 * 2 + 0.5);
  await waitFor(() => expect(status()).toBe("Position 4Loop 8 of 8Position 5 in 1 bar"));
  expect(document.querySelector('[data-slot="position-box"][data-next]')?.textContent).toBe("5");

  audio.audioTime.mockReturnValue(2 + 32 * 2 + 0.5);
  await waitFor(() => expect(activeBox()).toBe("5"));
});

test("the arrows and [ ] step through the boxes up the neck and back down, and wrap around", async () => {
  await renderSettled(<ImprovisePage />);
  const order = [activeBox()];
  for (let i = 0; i < 8; i++) {
    await press("Next position");
    order.push(activeBox());
  }
  expect(order).toEqual(["4", "5", "1", "2", "3", "2", "1", "5", "4"]);
  await actSettled(() => fireEvent.keyDown(document.body, { key: "[" }));
  expect(activeBox()).toBe("5");
  await actSettled(() => fireEvent.keyDown(document.body, { key: "]" }));
  expect(activeBox()).toBe("4");
});

test("a jump while playing starts the new box at once, with no count-in", async () => {
  await renderSettled(<ImprovisePage />);
  await press("Play");
  audio.audioTime.mockReturnValue(2.5);
  await press("Next position");
  const [hits] = audio.playHits.mock.calls.at(-1)!;
  expect(hits[0].at).toBeCloseTo(0);
  expect(screen.getByRole("button", { name: "Pause" })).toBeTruthy();
  expect(activeBox()).toBe("5");
});

test("a jump back to an earlier box while playing keeps the click and plays no new count-in", async () => {
  route.search = "loops=1";
  await renderSettled(<ImprovisePage />);
  await press("Next position");
  await press("Play");
  audio.audioTime.mockReturnValue(2.5);
  await press("Previous position");
  const [clicks] = audio.playClicks.mock.calls.at(-1)!;
  expect(clicks.length).toBeGreaterThan(0);
  expect(clicks.every((c) => c.bus === "metronome")).toBe(true);
  expect(clicks[0].at).toBeCloseTo(0);
  expect(activeBox()).toBe("4");
});

test("a new setting stops the sound and keeps the box; the settings go in the URL", async () => {
  await renderSettled(<ImprovisePage />);
  await press("Next position");
  await press("Play");
  const stops = audio.stopAll.mock.calls.length;
  await pick("Loops per position", "2");
  expect(audio.stopAll.mock.calls.length).toBeGreaterThan(stops);
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
  expect(activeBox()).toBe("5");

  await pick("Time", "6/8");
  await pick("Progression", "12-bar blues");
  expect(steps()).toHaveLength(12);
  expect(chord()).toBe("A7");
  await pick("Key", "G");
  await pick("Scale", "Major pentatonic");
  expect(activeBox()).toBe("5");
  expect(steps().slice(0, 4)).toEqual(["G7", "G7", "G7", "G7"]);
  expect(Object.fromEntries(new URLSearchParams(window.location.search))).toEqual({
    key: "G",
    scale: "major-pentatonic",
    progression: "blues",
    time: "6/8",
    loops: "2",
  });
});

test("the URL sets the key, scale, progression, time and loops", async () => {
  route.search = "key=G&scale=major-pentatonic&progression=pop&time=3%2F4&loops=4";
  await renderSettled(<ImprovisePage />);
  expect(steps()).toEqual(["G", "D", "Em", "C"]);
  expect(screen.getByRole("combobox", { name: "Progression" }).textContent).toBe("I–V–vi–IV");
  expect(screen.getByRole("combobox", { name: "Time" }).textContent).toBe("3/4");
  expect(status()).toContain("Loop 1 of 4");
});
