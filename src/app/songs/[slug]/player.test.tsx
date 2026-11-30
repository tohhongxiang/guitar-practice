import { beforeEach, expect, test } from "bun:test";
import { act, fireEvent, screen } from "@testing-library/react";
import { SONGS } from "@/lib/songs";
import { type AudioStub, stubAudio } from "../../../../test/audio";
import { route } from "../../../../test/navigation";
import { Player, VersionSwitch } from "./player";
import { renderSettled } from "../../../../test/render";

let audio: AudioStub;
beforeEach(() => {
  audio = stubAudio();
});

const song = SONGS.find((s) => s.slug === "still-into-you");
if (!song) throw new Error("still-into-you is missing");
const sixteenth = 60 / song.bpm / 4;
const beats = song.parts[0].bars.length * 4;

test("Play counts in four beats, then plays every part with a metronome beat to the end", async () => {
  await renderSettled(<Player slug={song.slug} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play" })));

  expect(audio.playHits.mock.calls).toHaveLength(1);
  const [hits, clicks = []] = audio.playHits.mock.calls[0];
  expect(new Set(hits.map((h) => h.part))).toEqual(new Set([0, 1]));
  expect(Math.min(...hits.map((h) => h.at))).toBeGreaterThanOrEqual(16 * sixteenth);

  expect(clicks.slice(0, 4)).toEqual([0, 1, 2, 3].map((i) => ({ at: i * 4 * sixteenth, accent: i === 0 })));
  const metronome = clicks.slice(4);
  expect(metronome).toHaveLength(beats);
  expect(metronome.every((c) => c.bus === "metronome")).toBe(true);
  expect(metronome.filter((c) => c.accent)).toHaveLength(beats / 4);

  expect(await screen.findByRole("button", { name: "Pause" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Pause" }).textContent).toBe("1");
});

test("on a phone, Play folds the transport, and the chevron opens it again", async () => {
  const matchMedia = window.matchMedia;
  window.matchMedia = ((q: string) => ({
    matches: q === "(max-width: 47.99rem)",
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof matchMedia;
  try {
    await renderSettled(<Player slug={song.slug} />);
    const fold = screen.getByRole("button", { name: "All player controls" });
    expect(fold.getAttribute("aria-expanded")).toBe("true");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play" })));
    expect(fold.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(fold);
    expect(fold.getAttribute("aria-expanded")).toBe("true");
  } finally {
    window.matchMedia = matchMedia;
  }
});

test("Pause stops the sound and shows Play again", async () => {
  await renderSettled(<Player slug={song.slug} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play" })));
  const stops = audio.stopAll.mock.calls.length;
  fireEvent.click(await screen.findByRole("button", { name: "Pause" }));
  expect(audio.stopAll.mock.calls.length).toBe(stops + 1);
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

test("a failed sample download leaves the player paused", async () => {
  audio.playHits.mockImplementationOnce(() => Promise.reject(new Error("offline")));
  await renderSettled(<Player slug={song.slug} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play" })));
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

test("parts start at full volume with the metronome off, and leaving stops the sound", async () => {
  const { unmount } = await renderSettled(<Player slug={song.slug} />);
  expect(audio.setVolume.mock.calls).toEqual([
    [1, 0],
    [1, 1],
    [0, "metronome"],
  ]);
  unmount();
  expect(audio.stopAll).toHaveBeenCalled();
});

test("a play overtaken by a pause or another play leaves the player as that one set it", async () => {
  audio.playHits.mockResolvedValueOnce(null);
  await renderSettled(<Player slug={song.slug} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play" })));
  expect(screen.getByRole("button", { name: "Pause" }).querySelector(".animate-spin")).toBeTruthy();
});

test("muting the shown part sets its level to zero", async () => {
  await renderSettled(<Player slug={song.slug} />);
  audio.setVolume.mockClear();
  fireEvent.click(screen.getByRole("button", { name: `Guitar: ${song.parts[0].name}` }));
  expect(audio.setVolume.mock.calls).toEqual([
    [0, 0],
    [1, 1],
  ]);
});

test("the URL picks the shown part, and picking a part writes it to the URL", async () => {
  route.search = "part=guitar-2";
  await renderSettled(<Player slug={song.slug} />);
  fireEvent.click(screen.getByRole("button", { name: song.parts[1].name }));
  fireEvent.click(await screen.findByRole("button", { name: song.parts[0].name, pressed: false }));
  expect(window.location.search).toBe("");
  fireEvent.click(screen.getAllByRole("button", { name: song.parts[1].name }).at(-1) as HTMLElement);
  expect(window.location.search).toBe("?part=guitar-2");
  window.history.replaceState(null, "", "/");
});

test("a part the song lacks shows the first one", async () => {
  route.search = "part=banjo";
  await renderSettled(<Player slug={song.slug} />);
  expect(screen.getByRole("button", { name: `Guitar: ${song.parts[0].name}` })).toBeTruthy();
});

test("versions link to each other, the default one at the song's own address", async () => {
  const studio = SONGS[0];
  const easy = { ...studio, version: "easy" };
  await renderSettled(<VersionSwitch versions={[studio, easy]} current={easy} />);
  expect(screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
    ["studio", `/songs/${studio.slug}`],
    ["easy", `/songs/${studio.slug}/easy`],
  ]);
  expect(screen.getByRole("link", { name: "easy" }).getAttribute("aria-current")).toBe("page");
});

test("a song with one version has no switch", async () => {
  await renderSettled(<VersionSwitch versions={[SONGS[0]]} current={SONGS[0]} />);
  expect(screen.queryByRole("navigation")).toBeNull();
});
