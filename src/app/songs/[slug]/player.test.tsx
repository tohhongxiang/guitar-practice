import { beforeEach, expect, test } from "bun:test";
import { act, fireEvent, screen } from "@testing-library/react";
import { CARDS, FILES, SONGS } from "@/lib/library";
import { barStarts } from "@/lib/songs";
import { type AudioStub, stubAudio } from "../../../../test/audio";
import { Player, VersionSwitch } from "./player";
import { actSettled, renderSettled } from "../../../../test/render";

/** The files of a song, as the page gives them to the player. */
const withVideo = (slug: string) => {
  const files = FILES.find((f) => f.slug === slug);
  if (!files) throw new Error(`no song "${slug}"`);
  return files;
};
/** The same with no video: the video opens by default and plays in place of the guitar, which these tests play. */
const filesOf = (slug: string) => {
  const files = withVideo(slug);
  const versions = Object.fromEntries(Object.entries(files.versions).map(([v, f]) => [v, { ...f, sync: undefined }]));
  return { ...files, versions };
};

let audio: AudioStub;
beforeEach(() => {
  audio = stubAudio();
});

const song = SONGS.find((s) => s.slug === "still-into-you");
if (!song) throw new Error("still-into-you is missing");
const sixteenth = 60 / song.bpm / 4;
const beats = song.parts[0].bars.length * 4;

test("Play counts in four beats, then plays every part with a metronome beat to the end", async () => {
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play" })));

  expect(audio.playHits.mock.calls).toHaveLength(1);
  const [hits] = audio.playHits.mock.calls[0];
  const [clicks] = audio.playClicks.mock.calls[0];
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

test("Play folds the transport and keeps the focus, and the chevron opens the transport again", async () => {
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  const fold = screen.getByRole("button", { name: "Hide tools" });
  expect(fold.getAttribute("aria-expanded")).toBe("true");
  const play = screen.getByRole("button", { name: "Play" });
  act(() => play.focus());
  await act(async () => fireEvent.click(play));
  expect(fold.getAttribute("aria-expanded")).toBe("false");
  expect(fold.getAttribute("aria-label")).toBe("Show tools");
  // Play is one element in every layout, so the keys stay on it.
  expect(document.activeElement).toBe(play);
  fireEvent.click(fold);
  expect(fold.getAttribute("aria-expanded")).toBe("true");
});

test("Pause stops the sound and shows Play again", async () => {
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play" })));
  const stops = audio.stopAll.mock.calls.length;
  fireEvent.click(await screen.findByRole("button", { name: "Pause" }));
  expect(audio.stopAll.mock.calls.length).toBe(stops + 1);
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

test("a failed sample download leaves the player paused", async () => {
  audio.playHits.mockImplementationOnce(() => Promise.reject(new Error("offline")));
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play" })));
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();
});

test("parts start at full volume with the metronome off, and leaving stops the sound", async () => {
  const { unmount } = await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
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
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Play" })));
  expect(screen.getByRole("button", { name: "Pause" }).querySelector(".animate-spin")).toBeTruthy();
});

test("muting the shown part sets its level to zero", async () => {
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  audio.setVolume.mockClear();
  fireEvent.click(screen.getByRole("button", { name: `Guitar: ${song.parts[0].name}` }));
  expect(audio.setVolume.mock.calls).toEqual([
    [0, 0],
    [1, 1],
  ]);
});

test("the keys of the playbar play, mute, loop and mark a section, and each tool shows its key", async () => {
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  const press = (key: string, target: Element = document.body) => fireEvent.keyDown(target, { key });
  await act(async () => press(" "));
  expect(audio.playHits).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Pause" }).getAttribute("aria-keyshortcuts")).toBe("Space");
  press(" ");
  expect(screen.getByRole("button", { name: "Play" })).toBeTruthy();

  audio.setVolume.mockClear();
  press("m");
  press("c");
  expect(audio.setVolume.mock.calls).toEqual([
    [0, 0],
    [1, 1],
    [1, "metronome"],
  ]);
  press("l");
  expect(screen.getByRole("button", { name: "Loop" }).getAttribute("aria-pressed")).toBe("true");
  press("l");
  press("n");
  press("t");
  // The tab cannot go too: the score needs one of the two.
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: "View" })));
  expect(screen.getByRole("button", { name: "Notation" }).getAttribute("aria-pressed")).toBe("false");
  expect(screen.getByRole("button", { name: "Tab" }).getAttribute("aria-pressed")).toBe("true");
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: "View" })));
  press(">");
  expect(screen.getByRole("button", { name: "Playback speed" }).getAttribute("data-caption")).toBe("1.05×");
  press(",");
  expect(screen.getByRole("button", { name: "Playback speed" }).getAttribute("data-caption")).toBe("1×");

  // The two ends of a section, at the bar of the playhead. Loop names the bars, and Escape clears them.
  press("]");
  const loop = screen.getByRole("button", { name: "Loop bar 1" });
  expect(loop.getAttribute("aria-pressed")).toBe("true");
  expect(loop.getAttribute("data-caption")).toBe("Bar 1");
  expect(screen.getByRole("status").textContent).toBe("Section: bar 1");
  press("Escape");
  expect(screen.getByRole("button", { name: "Loop" })).toBeTruthy();
  // The tag over the playbar clears the section, as the button in the score does (clearSection). The focus on it goes
  // to Play. Escape on another control leaves the focus there.
  expect(screen.queryByRole("button", { name: "Clear bar 1" })).toBeNull();
  press("]");
  const tag = screen.getByRole("button", { name: "Clear bar 1" });
  act(() => tag.focus());
  await act(async () => void fireEvent.click(tag));
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Play" }));
  expect(screen.queryByRole("button", { name: "Clear bar 1" })).toBeNull();
  // Escape on the tag acts as a click does.
  press("]");
  act(() => screen.getByRole("button", { name: "Clear bar 1" }).focus());
  await act(async () => press("Escape"));
  expect(document.activeElement).toBe(screen.getByRole("button", { name: "Play" }));
  press("]");
  await actSettled(() => loop.focus());
  press("Escape");
  expect(document.activeElement).toBe(loop);

  // A held key acts once, and its repeats do not scroll the page.
  const held = audio.playHits.mock.calls.length;
  expect(fireEvent.keyDown(document.body, { key: " ", repeat: true })).toBe(false);
  expect(audio.playHits.mock.calls.length).toBe(held);

  // A key with Ctrl is the browser's, and a key typed into a field is text.
  const plays = audio.playHits.mock.calls.length;
  fireEvent.keyDown(document.body, { key: "r", ctrlKey: true });
  const field = document.body.appendChild(document.createElement("input"));
  press(" ", field);
  press("l", field);
  field.remove();
  expect(audio.playHits.mock.calls.length).toBe(plays);
  expect(screen.getByRole("button", { name: "Loop" }).getAttribute("aria-pressed")).toBe("false");
});

test("Page Up, Page Down and an arrow with Shift move the playhead to the start of the next or the previous bar", async () => {
  // Starry Night has a bar of 2/4 among its bars of 4/4.
  const starry = SONGS.find((s) => s.slug === "starry-night");
  if (!starry) throw new Error("starry-night is missing");
  const starts = barStarts(starry.parts[0].played);
  const short = starts.findIndex((s, i) => starts[i + 1] - s === 8);
  expect(short).toBeGreaterThan(0);
  await renderSettled(<Player files={filesOf(starry.slug)} songs={CARDS} />);
  const seek = screen.getAllByLabelText("Song position").find((e) => e.hasAttribute("aria-valuenow"));
  if (!seek) throw new Error("no seek bar");
  const at = () => Number(seek.getAttribute("aria-valuenow"));
  for (let i = 1; i <= short + 2; i++) {
    act(() => void fireEvent.keyDown(seek, { key: i % 2 ? "PageUp" : "ArrowRight", shiftKey: i % 2 === 0 }));
    expect(at()).toBe(starts[i]);
  }
  act(() => void fireEvent.keyDown(seek, { key: "PageDown" }));
  expect(at()).toBe(starts[short + 1]);
  // A plain arrow still moves a sixteenth.
  act(() => void fireEvent.keyDown(seek, { key: "ArrowLeft" }));
  expect(at()).toBe(starts[short + 1] - 1);
  act(() => void fireEvent.keyDown(seek, { key: "PageDown" }));
  expect(at()).toBe(starts[short]);
});

test("a pickup is named in words on the seek bar and in a section", async () => {
  const wild = SONGS.find((s) => s.slug === "born-to-be-wild");
  if (!wild?.parts[0].bars[0].pickup) throw new Error("born-to-be-wild has no pickup");
  await renderSettled(<Player files={filesOf(wild.slug)} songs={CARDS} />);
  const seek = screen.getAllByLabelText("Song position").find((e) => e.hasAttribute("aria-valuenow"));
  if (!seek) throw new Error("no seek bar");
  const count = wild.parts[0].bars.length - 1;
  expect(seek.getAttribute("aria-valuetext")).toBe(`Pickup of ${count} bars`);
  const press = (key: string) => fireEvent.keyDown(document.body, { key });
  press("]");
  expect(screen.getByRole("button", { name: "Loop pickup" }).getAttribute("data-caption")).toBe("Pickup");
  expect(screen.getByRole("status").textContent).toBe("Section: pickup");
  act(() => void fireEvent.keyDown(seek, { key: "PageUp" }));
  expect(seek.getAttribute("aria-valuetext")).toBe(`Bar 1 of ${count} bars`);
  press("]");
  expect(screen.getByRole("button", { name: "Loop pickup to bar 1" }).getAttribute("data-caption")).toBe("0–1");
  expect(screen.getByRole("button", { name: "Clear pickup to bar 1" }).textContent).toBe("Pickup to bar 1");
});

test("Space plays from a button that a click left the focus on, and presses a button that Tab went to", async () => {
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  const loop = screen.getByRole("button", { name: "Loop" });
  fireEvent.pointerDown(loop);
  act(() => loop.focus());
  await act(async () => fireEvent.keyDown(loop, { key: " " }));
  expect(audio.playHits).toHaveBeenCalledTimes(1);
  // The button gave the focus up: the key does not press it too.
  expect(document.activeElement).toBe(document.body);
  fireEvent.keyDown(document.body, { key: " " });

  fireEvent.keyDown(document.body, { key: "Tab" });
  await actSettled(() => loop.focus());
  // The page does not take the key: the browser presses the button.
  expect(fireEvent.keyDown(loop, { key: " " })).toBe(true);
  expect(audio.playHits).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(loop);
  // A key that is not the button's own still acts.
  fireEvent.keyDown(loop, { key: "l" });
  expect(loop.getAttribute("aria-pressed")).toBe("true");
});

test("a select that Tab went to keeps its letters, and the other keys of the page act there", async () => {
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  const select = document.body.appendChild(document.createElement("button"));
  select.setAttribute("role", "combobox");
  fireEvent.keyDown(document.body, { key: "Tab" });
  const loop = screen.getByRole("button", { name: "Loop" });
  expect(fireEvent.keyDown(select, { key: "l" })).toBe(true);
  expect(loop.getAttribute("aria-pressed")).toBe("false");
  fireEvent.keyDown(select, { key: ">" });
  expect(screen.getByRole("button", { name: "Playback speed" }).getAttribute("data-caption")).toBe("1.05×");
  select.remove();
});

test("the URL picks the shown part, and picking a part writes it to the URL", async () => {
  window.history.replaceState(null, "", "?part=guitar-2");
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  fireEvent.click(screen.getByRole("button", { name: song.parts[1].name }));
  fireEvent.click(await screen.findByRole("button", { name: song.parts[0].name, pressed: false }));
  expect(window.location.search).toBe("");
  fireEvent.click(screen.getAllByRole("button", { name: song.parts[1].name }).at(-1) as HTMLElement);
  expect(window.location.search).toBe("?part=guitar-2");
  window.history.replaceState(null, "", "/");
});

test("a part the song lacks shows the first one", async () => {
  window.history.replaceState(null, "", "?part=banjo");
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  expect(screen.getByRole("button", { name: `Guitar: ${song.parts[0].name}` })).toBeTruthy();
  window.history.replaceState(null, "", "/");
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

/** A YouTube player that never gets ready: happy-dom loads no outside scripts, and logs an error for the real one.
 * Like a real one that is not ready, it cannot tell its time or state. */
class StubPlayer {
  static made = 0;
  constructor() {
    StubPlayer.made++;
  }
  playVideo() {}
  pauseVideo() {}
  seekTo() {}
  getCurrentTime(): number {
    throw new TypeError("The player is not ready");
  }
  getPlayerState(): number {
    throw new TypeError("The player is not ready");
  }
  setPlaybackRate() {}
  setVolume() {}
  destroy() {}
}

test("the video shows by default when the song has one, and the lyrics do not", async () => {
  window.YT = { Player: StubPlayer };
  const { unmount } = await renderSettled(<Player files={withVideo(song.slug)} songs={CARDS} />);
  expect(screen.getByRole("complementary", { name: "Video" })).toBeTruthy();
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: "View" })));
  expect(screen.getByRole("button", { name: "Video" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: "Lyrics" }).getAttribute("aria-pressed")).toBe("false");
  unmount();
  await renderSettled(<Player files={filesOf(song.slug)} songs={CARDS} />);
  expect(screen.queryByRole("complementary", { name: "Video" })).toBeNull();
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: "View" })));
  expect(screen.queryByRole("button", { name: "Video" })).toBeNull();
  delete window.YT;
});

test("the video stands over the corner of the score, with room for it under the score, and shrinks and grows again with the same player", async () => {
  window.YT = { Player: StubPlayer };
  // A panel 200px tall, as the browser measures it.
  const Observer = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    constructor(private report: ResizeObserverCallback) {}
    observe(el: Element) {
      if (el.matches("[data-slot=video]"))
        this.report([{ borderBoxSize: [{ blockSize: 200 }] } as unknown as ResizeObserverEntry], this as never);
    }
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  try {
    await renderSettled(<Player files={withVideo(song.slug)} songs={CARDS} />);
    const panel = screen.getByRole("complementary", { name: "Video" });
    const main = screen.getByRole("main");
    const room = () => main.querySelector<HTMLElement>("[data-slot=video-room]");
    expect(room()?.style.height).toContain("200px");
    // A link, as a screen reader should name it: it opens a new tab.
    expect(screen.getByRole("link", { name: "Open on YouTube" }).getAttribute("target")).toBe("_blank");
    const made = StubPlayer.made;
    expect(made).toBeGreaterThan(0);
    const host = panel.querySelector("[data-slot=video-frame] > div");
    // Over the corner of the score's scroller, not in it: the score's layout cannot move it.
    expect(panel.previousElementSibling?.getAttribute("data-page")).toBe("song");
    // No title, in either size: the buttons lie over the picture.
    expect(panel.hasAttribute("data-overlay")).toBe(true);
    expect(panel.textContent).not.toContain("Video");
    const small = screen.getByRole("button", { name: "Small video" });
    small.focus();
    await act(async () => void fireEvent.click(small));
    expect(small.getAttribute("aria-pressed")).toBe("true");
    expect(panel.className).toContain("w-40");
    // The same buttons, so the focus stays on them.
    expect(screen.getByRole("button", { name: "Small video" })).toBe(small);
    expect(document.activeElement).toBe(small);
    await act(async () => void fireEvent.click(small));
    expect(small.getAttribute("aria-pressed")).toBe("false");
    expect(panel.className).toContain("w-80");
    expect(panel.hasAttribute("data-overlay")).toBe(true);
    expect(panel.querySelector("[data-slot=video-frame] > div")).toBe(host);
    expect(StubPlayer.made).toBe(made);
    // Closed, the video leaves no room behind.
    await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Close video" })));
    expect(room()).toBeNull();
  } finally {
    globalThis.ResizeObserver = Observer;
    delete window.YT;
  }
});
