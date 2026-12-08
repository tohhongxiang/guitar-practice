import { beforeEach, expect, test } from "bun:test";
import { act, renderHook, waitFor } from "@testing-library/react";
import { loadSong } from "@/lib/songs";
import { type AudioStub, stubAudio } from "../../test/audio";
import { usePosition, useTransport } from "./use-transport";

let audio: AudioStub;
beforeEach(() => {
  audio = stubAudio();
});

// Four bars of one whole note, at 16 sixteenths a second.
const bars = ["e0:16", "e1:16", "e2:16", "e3:16"];
const source = { slug: "test", title: "Test", artist: "Test", bpm: 240, key: "C" };
const song = loadSong({ ...source, parts: [{ name: "Guitar", bars }] });
const section = { from: 1, to: 2 };

/** Lets the frame loop of the transport see the audio clock. */
const frames = () => act(() => new Promise<void>((done) => setTimeout(done, 60)));

test("mute drops the level to zero and unmute brings back the level it had", () => {
  const { result } = renderHook(() => useTransport(song));
  act(() => result.current.setPartVolume(0, 0.4));
  act(() => result.current.toggleMute(0));
  expect(result.current.volumes).toEqual([0]);
  act(() => result.current.toggleMute(0));
  expect(result.current.volumes).toEqual([0.4]);
});

test("unmuting something that started muted turns it fully up", () => {
  const { result } = renderHook(() => useTransport(song));
  expect(result.current.metronome).toBe(0);
  act(() => result.current.toggleMute("metronome"));
  expect(result.current.metronome).toBe(1);
});

test("a section turns Loop on, stops at its first bar, and each of its passes has a count-in", async () => {
  const { result } = renderHook(() => useTransport(song));
  act(() => result.current.setSection(section));
  expect(result.current).toMatchObject({ section, loop: true, playing: false });
  expect(result.current.getPos()).toBe(16);

  await act(async () => result.current.play());
  const [hits] = audio.playHits.mock.calls[0];
  const [clicks] = audio.playClicks.mock.calls[0];
  // Only the two bars of the section, after the four beats of the count-in.
  expect(hits.map((h) => h.at * 16)).toEqual([16, 32]);
  expect(clicks.filter((c) => !c.bus)).toHaveLength(4);
  expect(clicks.filter((c) => c.bus)).toHaveLength(8);

  // The audio clock passes the end of the section: the next pass starts at its first bar, with a count-in.
  audio.audioTime.mockReturnValue(3.1);
  audio.playHits.mockResolvedValue(3.1);
  await frames();
  expect(audio.playHits.mock.calls).toHaveLength(2);
  const [again] = audio.playHits.mock.calls[1];
  const [counted] = audio.playClicks.mock.calls[1];
  expect(again.map((h) => h.at * 16)).toEqual([16, 32]);
  expect(counted.filter((c) => !c.bus)).toHaveLength(4);
  expect(result.current.playing).toBe(true);
});

test("the playhead shows what the speakers play, and a pass ends by what is scheduled", async () => {
  const { result } = renderHook(() => useTransport(song));
  await act(async () => result.current.play());
  audio.audioTime.mockReturnValue(2);
  await waitFor(() => expect(result.current.getPos()).toBeGreaterThan(0));
  const scheduled = result.current.getPos();
  // The speakers play 0.1 s behind: 1.6 sixteenths.
  audio.heardTime.mockReturnValue(1.9);
  await waitFor(() => expect(result.current.getPos()).toBeCloseTo(scheduled - 1.6));
  // A pause stays where the speakers were.
  act(() => result.current.pause());
  expect(result.current.getPos()).toBeCloseTo(scheduled - 1.6);
  await act(async () => result.current.play());
  audio.audioTime.mockReturnValue(20);
  await waitFor(() => expect(result.current.playing).toBe(false));
});

test("Play counts the beats of the count-in: two dotted quarters in 6/8", async () => {
  const sixEight = loadSong({ ...source, parts: [{ name: "Guitar", bars: [{ notes: "e0:12", time: "6/8" }] }] });
  const { result } = renderHook(() => useTransport(sixEight));
  await act(async () => result.current.play());
  // A dotted quarter is 0.375 s, so the music starts at 0.75 s.
  const counts = [];
  for (const time of [0.1, 0.3, 0.4, 0.7, 0.8]) {
    audio.audioTime.mockReturnValue(time);
    await frames();
    counts.push(result.current.count);
  }
  expect(counts).toEqual([1, 1, 2, 2, null]);
});

test("Play from a rest counts in a bar and on through the rest, with a lead where the count-in is", async () => {
  const rest = loadSong({ ...source, parts: [{ name: "Guitar", bars: ["e0:16", "r:16", "e2:16"] }] });
  const { result } = renderHook(() => useTransport(rest));
  act(() => result.current.setPos(16));
  await act(async () => result.current.play());
  // The count-in is bar 1, a second long: the music starts at 1 s, and the note of bar 3 at 2 s.
  const seen = [];
  for (const time of [0.5, 1.5, 2.1]) {
    audio.audioTime.mockReturnValue(time);
    await frames();
    seen.push([result.current.count, result.current.getPos(), result.current.getLead()]);
  }
  expect(seen).toEqual([
    [3, 16, 8],
    [3, 24, null],
    [null, 33.6, null],
  ]);
});

test("a new speed in the silence after a count-in counts on, with no new count-in", async () => {
  const rest = loadSong({ ...source, parts: [{ name: "Guitar", bars: ["e0:16", "r:16", "e2:16"] }] });
  const { result } = renderHook(() => useTransport(rest));
  act(() => result.current.setPos(16));
  await act(async () => result.current.play());
  // At 1.6 s the playhead is at 25.6, between beats 3 and 4 of the rest.
  audio.audioTime.mockReturnValue(1.6);
  audio.playHits.mockResolvedValue(1.6);
  await frames();
  expect(result.current.count).toBe(3);
  await act(async () => result.current.changeSpeed(0.5));
  const [clicks] = audio.playClicks.mock.calls[1];
  // Beat 4 still clicks, now at half speed, straight on from the playhead.
  const [click, ...more] = clicks.filter((c) => !c.bus);
  expect([click.at, more.length]).toEqual([expect.closeTo(0.3), 0]);
  expect(result.current.getPos()).toBe(25.6);
  // Up to that beat the count keeps its number.
  await frames();
  expect(result.current.count).toBe(3);
});

test("a section marked in the silence after a count-in ends the count at its end", async () => {
  const rests = loadSong({ ...source, parts: [{ name: "Guitar", bars: ["e0:16", "r:16", "r:16", "e2:16"] }] });
  const { result } = renderHook(() => useTransport(rests));
  act(() => result.current.setPos(16));
  await act(async () => result.current.play());
  // At 1.5 s the playhead is at 24, in bar 2. The section is bar 2, which ends at 32: half a second on.
  audio.audioTime.mockReturnValue(1.5);
  audio.playHits.mockResolvedValue(1.5);
  await frames();
  await act(async () => result.current.setSection({ from: 1, to: 1 }));
  const [clicks] = audio.playClicks.mock.calls[1];
  expect(clicks.map((c) => [c.at, c.bus])).toEqual([
    [0, undefined],
    [0.25, undefined],
  ]);
});

test("a whole song loops in time: its next pass has no count-in", async () => {
  const { result } = renderHook(() => useTransport(song));
  act(() => result.current.setLoop(true));
  await act(async () => result.current.play());
  // Past the end of the four bars, after the count-in of one second.
  audio.audioTime.mockReturnValue(5.1);
  audio.playHits.mockResolvedValue(5.1);
  await frames();
  expect(audio.playHits.mock.calls).toHaveLength(2);
  const [hits] = audio.playHits.mock.calls[1];
  const [clicks] = audio.playClicks.mock.calls[1];
  expect(hits.map((h) => h.at * 16)).toEqual([0, 16, 32, 48]);
  expect(clicks.every((c) => c.bus === "metronome")).toBe(true);
  expect(result.current).toMatchObject({ playing: true, count: null });
});

test("with Loop off a section plays once, and the playhead goes back to its start", async () => {
  const { result } = renderHook(() => useTransport(song));
  act(() => result.current.setSection(section));
  act(() => result.current.setLoop(false));
  await act(async () => result.current.play());
  audio.audioTime.mockReturnValue(3.1);
  await frames();
  expect(audio.playHits.mock.calls).toHaveLength(1);
  expect(result.current).toMatchObject({ playing: false });
  expect(result.current.getPos()).toBe(16);
});

test("nothing plays after the end of a section: from there, Play starts at its first bar", async () => {
  const { result } = renderHook(() => useTransport(song));
  act(() => result.current.setSection({ from: 0, to: 1 }));
  act(() => result.current.setPos(40));
  await act(async () => result.current.play());
  expect(result.current.getPos()).toBe(0);
  expect(audio.playHits.mock.calls[0][0].map((h) => h.at * 16)).toEqual([16, 32]);
});

test("a section is in the bars of the song on show: a scale whose Loop plays one bar less stays on show", () => {
  const looped = loadSong({ ...source, parts: [{ name: "Guitar", bars: bars.slice(0, -1) }] });
  const { result } = renderHook(() => useTransport(song, looped));
  act(() => result.current.setLoop(true));
  expect(result.current.song).toBe(looped);
  act(() => result.current.markSection("from"));
  expect(result.current).toMatchObject({ section: { from: 0, to: 2 }, song: looped });
  act(() => result.current.setSection(null));
  expect(result.current).toMatchObject({ loop: true, song: looped });
});

test("Loop that goes on past the end of the looped scale wraps in time, with no count-in", async () => {
  const looped = loadSong({ ...source, parts: [{ name: "Guitar", bars: bars.slice(0, -1) }] });
  const { result } = renderHook(() => useTransport(song, looped));
  await act(async () => result.current.play());
  // In the last bar, which the looped scale leaves out.
  audio.audioTime.mockReturnValue(4.5);
  await act(async () => result.current.setLoop(true));
  const [hits] = audio.playHits.mock.calls[1];
  const [clicks] = audio.playClicks.mock.calls[1];
  expect(hits.map((h) => h.at * 16)).toEqual([0, 16, 32]);
  expect(clicks.every((c) => c.bus === "metronome")).toBe(true);
});

test("a seek to the end of a song that plays starts it again from the top, after the count-in", async () => {
  const { result } = renderHook(() => useTransport(song));
  await act(async () => result.current.play());
  await act(async () => result.current.start(64));
  expect(result.current.getPos()).toBe(0);
  const [hits] = audio.playHits.mock.calls[1];
  const [clicks] = audio.playClicks.mock.calls[1];
  expect(hits).toHaveLength(4);
  expect(clicks.filter((c) => !c.bus)).toHaveLength(4);
});

test("notes that do not load at the wrap of a song that loops leave the playhead at the top", async () => {
  const { result } = renderHook(() => useTransport(song));
  act(() => result.current.setLoop(true));
  await act(async () => result.current.play());
  audio.audioTime.mockReturnValue(5.1);
  audio.playHits.mockRejectedValueOnce(new Error("offline"));
  await frames();
  expect(result.current).toMatchObject({ playing: false });
  expect(result.current.getPos()).toBe(0);
});

test("a cleared section lets a song that plays go on, with the bars after it", async () => {
  const { result } = renderHook(() => useTransport(song));
  act(() => result.current.setSection(section));
  await act(async () => result.current.play());
  audio.audioTime.mockReturnValue(1.5);
  await act(async () => result.current.setSection(null));
  expect(result.current).toMatchObject({ section: null, playing: true });
  // From the middle of bar 2: bar 3 and bar 4 are still to play, with no count-in.
  const [hits] = audio.playHits.mock.calls[1];
  const [clicks] = audio.playClicks.mock.calls[1];
  expect(hits.map((h) => h.at * 16)).toEqual([8, 24]);
  expect(clicks.every((c) => c.bus === "metronome")).toBe(true);
});

test("the keys mark the two ends of a section at the bar of the playhead", () => {
  const { result } = renderHook(() => useTransport(song));
  // With no section yet, the other end is the end of the song on its side.
  act(() => result.current.setPos(40));
  act(() => result.current.markSection("to"));
  expect(result.current).toMatchObject({ section: { from: 0, to: 2 } });
  expect(result.current.getPos()).toBe(0);
  act(() => result.current.setPos(20));
  act(() => result.current.markSection("from"));
  expect(result.current.section).toEqual({ from: 1, to: 2 });
  // So it is where the two ends would cross.
  act(() => result.current.setPos(50));
  act(() => result.current.markSection("from"));
  expect(result.current.section).toEqual({ from: 3, to: 3 });
  act(() => result.current.setPos(20));
  act(() => result.current.markSection("to"));
  expect(result.current.section).toEqual({ from: 0, to: 1 });
});

test("a song that plays goes on while the keys mark a section around the playhead", async () => {
  const { result } = renderHook(() => useTransport(song));
  await act(async () => result.current.play());
  // In bar 2, after the count-in of one second.
  audio.audioTime.mockReturnValue(2.5);
  audio.playHits.mockResolvedValue(2.5);
  await act(async () => result.current.markSection("from"));
  expect(result.current).toMatchObject({ section: { from: 1, to: 3 }, loop: true, playing: true });
  // It plays on from the playhead, with no count-in.
  const [hits] = audio.playHits.mock.calls[1];
  const [clicks] = audio.playClicks.mock.calls[1];
  expect(hits.map((h) => h.at * 16)).toEqual([8, 24]);
  expect(clicks.every((c) => c.bus === "metronome")).toBe(true);
  // In bar 3, one second later.
  audio.audioTime.mockReturnValue(3.5);
  await act(async () => result.current.markSection("to"));
  expect(result.current).toMatchObject({ section: { from: 1, to: 2 }, playing: true });
  expect(audio.playHits.mock.calls[2][0]).toHaveLength(0);
});

test("a count-in that a new section or a new speed cuts short starts again", async () => {
  const { result } = renderHook(() => useTransport(song));
  await act(async () => result.current.play());
  // Half a second into the count-in of one second: the playhead waits in bar 1.
  audio.audioTime.mockReturnValue(0.5);
  await act(async () => result.current.markSection("from"));
  await act(async () => result.current.changeSpeed(2));
  for (const [clicks] of audio.playClicks.mock.calls) expect(clicks.filter((c) => !c.bus)).toHaveLength(4);
  expect(audio.playClicks.mock.calls).toHaveLength(3);
});

test("a start in the place of one that still loads keeps the count-in", async () => {
  // The samples of the first Play do not come.
  audio.playHits.mockReturnValueOnce(new Promise(() => {}));
  const { result } = renderHook(() => useTransport(song));
  act(() => void result.current.play());
  expect(result.current.state).toBe("loading");
  await act(async () => result.current.changeSpeed(2));
  // The first start never plays: the clicks are those of the second.
  const [clicks] = audio.playClicks.mock.calls[0];
  expect(audio.playClicks.mock.calls).toHaveLength(1);
  expect(clicks.filter((c) => !c.bus)).toHaveLength(4);
});

test("a start in the place of a pass that still loads, while the song plays, keeps the count-in", async () => {
  const { result } = renderHook(() => useTransport(song));
  await act(async () => result.current.play());
  audio.audioTime.mockReturnValue(1.5);
  // The samples of the new section do not come.
  audio.playHits.mockReturnValueOnce(new Promise(() => {}));
  act(() => result.current.setSection({ from: 2, to: 3 }));
  expect(result.current.state).toBe("playing");
  await act(async () => result.current.changeSpeed(2));
  // The section never plays: the clicks after the first are those of the new speed.
  const [clicks] = audio.playClicks.mock.calls[1];
  expect(clicks.filter((c) => !c.bus)).toHaveLength(4);
});

test("notes that do not load stop the song that plays: no sound or clock stays behind", async () => {
  const { result } = renderHook(() => useTransport(song));
  act(() => result.current.setSection({ from: 0, to: 1 }));
  await act(async () => result.current.play());
  audio.audioTime.mockReturnValue(1.5);
  // The notes after the section do not load when it is cleared.
  audio.playHits.mockRejectedValueOnce(new Error("offline"));
  const stops = audio.stopAll.mock.calls.length;
  await act(async () => result.current.setSection(null));
  expect(audio.stopAll.mock.calls.length).toBe(stops + 1);
  expect(result.current).toMatchObject({ playing: false });
  expect(result.current.getPos()).toBe(8);
  // The playhead is where the song stopped, in bar 1, however long ago.
  audio.audioTime.mockReturnValue(9);
  act(() => result.current.markSection("from"));
  expect(result.current.section).toEqual({ from: 0, to: 3 });
});

test("a section that is marked away from the playhead of a song that plays starts with its count-in", async () => {
  const { result } = renderHook(() => useTransport(song));
  await act(async () => result.current.play());
  audio.audioTime.mockReturnValue(1.5);
  audio.playHits.mockResolvedValue(1.5);
  await act(async () => result.current.setSection({ from: 2, to: 3 }));
  expect(result.current).toMatchObject({ playing: true });
  expect(result.current.getPos()).toBe(32);
  const [hits] = audio.playHits.mock.calls[1];
  const [clicks] = audio.playClicks.mock.calls[1];
  expect(hits.map((h) => h.at * 16)).toEqual([16, 32]);
  expect(clicks.filter((c) => !c.bus)).toHaveLength(4);
});

test("a section has a Loop of its own, and the Loop of the song is as it was when the section is gone", () => {
  const { result, rerender } = renderHook(({ written }) => useTransport(written), { initialProps: { written: song } });
  act(() => result.current.setSection(section));
  expect(result.current.loop).toBe(true);
  act(() => result.current.setSection(null));
  expect(result.current.loop).toBe(false);

  act(() => result.current.setLoop(true));
  act(() => result.current.setSection(section));
  act(() => result.current.setLoop(false));
  expect(result.current.loop).toBe(false);
  act(() => result.current.setSection(null));
  expect(result.current.loop).toBe(true);

  // Another song has no section: Loop is the Loop of the song there too.
  act(() => result.current.setLoop(false));
  act(() => result.current.setSection(section));
  rerender({ written: { ...song } });
  expect(result.current).toMatchObject({ section: null, loop: false });
});

test("Restart stops at the start of the song, or of its section", async () => {
  const { result } = renderHook(() => useTransport(song));
  act(() => result.current.setPos(40));
  act(() => result.current.restart());
  expect(result.current).toMatchObject({ playing: false });
  expect(result.current.getPos()).toBe(0);
  act(() => result.current.setSection(section));
  await act(async () => result.current.play());
  audio.audioTime.mockReturnValue(1.5);
  act(() => result.current.restart());
  expect(result.current).toMatchObject({ playing: false });
  expect(result.current.getPos()).toBe(16);
});

test("usePosition follows the playhead and renders again only when its number changes", async () => {
  let renders = 0;
  const { result } = renderHook(() => {
    renders++;
    const transport = useTransport(song);
    return { transport, bar: usePosition(transport, (p) => Math.floor(p / 16)) };
  });
  await act(async () => result.current.transport.play());
  // After the count-in of one second, half of the first bar.
  audio.audioTime.mockReturnValue(1.5);
  await frames();
  expect(result.current.bar).toBe(0);
  const before = renders;
  // Frames that move the playhead inside the bar render nothing.
  audio.audioTime.mockReturnValue(1.8);
  await frames();
  expect(renders).toBe(before);
  audio.audioTime.mockReturnValue(2.1);
  await frames();
  expect(result.current.bar).toBe(1);
  expect(result.current.transport.getPos()).toBeCloseTo(17.6);
});

test("the samples of the song's notes load when the page opens, not at Play", async () => {
  renderHook(() => useTransport(song));
  // Once the page has nothing else to do.
  await waitFor(() => expect(audio.preload).toHaveBeenCalledWith([64, 65, 66, 67]));
});

/** A video that plays at once, or `late` seconds after it is asked to, and whose time the test sets. After `hold`,
 * its next play waits until the function that `hold` returns is called. */
function fakeVideo(late = 0) {
  let now = 0;
  let gate: Promise<void> | undefined;
  const calls: { play: (number | null)[][]; pause: number } = { play: [], pause: 0 };
  return {
    calls,
    at: (seconds: number) => (now = seconds),
    hold: () => {
      let open = () => {};
      gate = new Promise((done) => (open = done));
      return open;
    },
    clock: {
      time: () => now,
      play: async (seconds: number | null, rate: number) => {
        calls.play.push([seconds, rate]);
        await gate;
        gate = undefined;
        if (seconds !== null) now = seconds + late;
        return true;
      },
      pause: () => calls.pause++,
      show: () => {},
      setVolume: () => {},
    },
  };
}
// The four bars in a video: bar 1 starts at 10 s, a bar takes a second.
const filmed = loadSong({
  ...source,
  url: "https://www.youtube.com/watch?v=abcdefghijk",
  sync: [{ bar: 1, seconds: 10 }],
  parts: [{ name: "Guitar", bars }],
});

test("with a video, Play plays the video from a bar before, and no guitar: the playhead follows the video", async () => {
  const video = fakeVideo();
  const { result } = renderHook(() => useTransport(filmed, undefined, video.clock));
  act(() => result.current.setPos(32));
  await act(async () => result.current.play());
  // Bar 3 is at 12 s: the count-in is the bar before it, and the video starts a quarter of a second before that.
  expect(video.calls.play).toEqual([[10.75, 1]]);
  expect(audio.playHits).not.toHaveBeenCalled();
  video.at(11.5);
  await frames();
  expect(result.current).toMatchObject({ playing: true, count: 3 });
  // The playhead waits at bar 3. The lead shows where the video is.
  expect([result.current.getPos(), result.current.getLead()]).toEqual([32, 24]);
  video.at(12.25);
  await frames();
  expect(result.current.count).toBe(null);
  expect([result.current.getPos(), result.current.getLead()]).toEqual([36, null]);
});

/** The clicks of a call to playClicks (the last by default): when each sounds on the audio clock, and how. */
const clicksOf = (n = -1): unknown[][] => {
  const [clicks, t0] = audio.playClicks.mock.calls.at(n) ?? [[], 0];
  return clicks.map((k) => [Math.round((t0 + k.at) * 100) / 100, k.accent, k.bus]);
};
/** The audio clock and the video move on together by `seconds`, the video at `rate`. */
const along = (video: ReturnType<typeof fakeVideo>, seconds: number, rate = 1) => {
  audio.audioTime.mockReturnValue(audio.audioTime() + seconds);
  video.at(video.clock.time() + seconds * rate);
};
const count = [true, false, false, false].map((accent) => [accent, undefined]);
const beat = (accent: boolean) => [accent, "metronome"];

test("with a video, the count-in and the metronome click on the beats of the video", async () => {
  const video = fakeVideo();
  const { result } = renderHook(() => useTransport(filmed, undefined, video.clock));
  act(() => result.current.setPos(32));
  await act(async () => result.current.play());
  // The video plays from 10.75 s at 0 s on the audio clock: the count-in is bar 2, at 11 s, then the metronome to the
  // end of bar 4, at 14 s.
  expect(clicksOf()).toEqual(
    [...count, ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => beat(i % 4 === 0))].map(([accent, bus], i) => [
      0.25 + i * 0.25,
      accent,
      bus,
    ]),
  );
  // A time that stands still for a moment, less than a drift, stops no click.
  along(video, 0.3);
  await frames();
  audio.audioTime.mockReturnValue(0.32);
  await frames();
  expect([audio.stopClicks.mock.calls.length, audio.playClicks.mock.calls.length]).toEqual([0, 1]);
  // A video that jumps on takes its clicks with it: the click at 11.25 s comes 0.05 s after it is at 11.2 s.
  video.at(11.2);
  await frames();
  expect(clicksOf()[0]).toEqual([0.37, false, undefined]);
});

test("with a video that waits to load, the clicks wait for it, and none that sounded sounds again", async () => {
  const video = fakeVideo();
  const { result } = renderHook(() => useTransport(filmed, undefined, video.clock));
  act(() => result.current.setPos(32));
  await act(async () => result.current.play());
  // The video stays at 10.75 s: its clicks stop, once, and are not scheduled again while it waits.
  audio.audioTime.mockReturnValue(0.5);
  await frames();
  await frames();
  expect([audio.stopClicks.mock.calls.length, audio.playClicks.mock.calls.length]).toEqual([1, 1]);
  // It goes on: the clicks at 11 s and 11.25 s sounded while it waited, so the next is at 11.5 s, 0.73 s away.
  along(video, 0.02);
  await frames();
  expect(audio.playClicks).toHaveBeenCalledTimes(2);
  expect(clicksOf().slice(0, 2)).toEqual([
    [1.25, false, undefined],
    [1.5, false, undefined],
  ]);
});

test("with a video, a new speed while it waits to load clicks nothing until it plays, and nothing twice", async () => {
  const video = fakeVideo();
  const { result } = renderHook(() => useTransport(filmed, undefined, video.clock));
  act(() => result.current.setPos(32));
  await act(async () => result.current.play());
  // At 12.25 s, past the count-in.
  along(video, 1.5);
  await frames();
  const open = video.hold();
  const [stops, plays] = [audio.stopClicks.mock.calls.length, audio.playClicks.mock.calls.length];
  act(() => result.current.changeSpeed(0.5));
  expect(audio.stopClicks.mock.calls.length).toBeGreaterThan(stops);
  expect(audio.playClicks).toHaveBeenCalledTimes(plays);
  // A second on, the video plays again from where it waited.
  audio.audioTime.mockReturnValue(2.5);
  open();
  await frames();
  expect(audio.playClicks).toHaveBeenCalledTimes(plays + 1);
  expect(clicksOf()[0]).toEqual([3, false, "metronome"]);
});

test("with a video, Play starts the audio before the video, in the tap", async () => {
  const video = fakeVideo();
  const { result } = renderHook(() => useTransport(filmed, undefined, video.clock));
  await act(async () => {
    const playing = result.current.play();
    expect(audio.resumeAudio).toHaveBeenCalled();
    await playing;
  });
});

test("with a video, a new speed clicks on from where the video is, at that speed, with no click twice", async () => {
  const video = fakeVideo();
  const { result } = renderHook(() => useTransport(filmed, undefined, video.clock));
  act(() => result.current.setPos(32));
  await act(async () => result.current.play());
  // At 12.25 s in the video, past the count-in, its click has sounded.
  along(video, 1.5);
  await frames();
  await act(async () => result.current.changeSpeed(0.5));
  expect(video.calls.play.at(-1)).toEqual([null, 0.5]);
  // The next beat, at 12.5 s, is half a second away at half the speed.
  expect(clicksOf().slice(0, 2)).toEqual([
    [2, false, "metronome"],
    [2.5, false, "metronome"],
  ]);
});

test("with a video, a section cleared near its end clicks on to the end of the song", async () => {
  const video = fakeVideo();
  const { result } = renderHook(() => useTransport(filmed, undefined, video.clock));
  act(() => result.current.setSection(section));
  await act(async () => result.current.play());
  // The video plays from 9.75 s: at 12.9 s, past the last click of bar 3.
  along(video, 3.15);
  await frames();
  await act(async () => result.current.setSection(null));
  expect(clicksOf()).toEqual([3.25, 3.5, 3.75, 4].map((at, i) => [at, i === 0, "metronome"]));
});

test("with a video that starts a little late, the first click of the count-in still plays, at once", async () => {
  const video = fakeVideo(0.3);
  const { result } = renderHook(() => useTransport(filmed, undefined, video.clock));
  act(() => result.current.setPos(32));
  await act(async () => result.current.play());
  // The video is at 11.05 s: the click at 11 s is 0.05 s late, which playClicks plays at once.
  expect(clicksOf()[0]).toEqual([-0.05, true, undefined]);
});

test("with a video and without, the metronome clicks the same beats", async () => {
  const video = fakeVideo();
  const { result, rerender } = renderHook(({ v }) => useTransport(filmed, undefined, v), {
    initialProps: { v: video.clock as typeof video.clock | null },
  });
  act(() => result.current.setPos(32));
  await act(async () => result.current.play());
  const filmedClicks = clicksOf();
  act(() => result.current.pause());
  // The video closes: the guitar plays, from the same place.
  rerender({ v: null });
  act(() => result.current.setPos(32));
  audio.audioTime.mockReturnValue(0);
  await act(async () => result.current.play());
  // The guitar's count-in starts at once (t0 0, 16 sixteenths a second), the video's a quarter second after Play.
  expect(clicksOf().map(([at, ...k]) => [(at as number) + 0.25, ...k])).toEqual(filmedClicks);
});

test("a video that closes while it plays hands the song to the guitar, from where it was, with no count-in", async () => {
  const video = fakeVideo();
  const { result, rerender } = renderHook(({ v }) => useTransport(filmed, undefined, v), {
    initialProps: { v: video.clock as typeof video.clock | null },
  });
  act(() => result.current.setPos(32));
  await act(async () => result.current.play());
  video.at(12.5);
  await frames();
  audio.audioTime.mockReturnValue(5);
  audio.playHits.mockResolvedValue(5);
  await act(async () => rerender({ v: null }));
  expect(video.calls.pause).toBe(1);
  expect(audio.playHits).toHaveBeenCalledTimes(1);
  // The middle of bar 3, its third beat, sounds at once on the guitar.
  expect(clicksOf()[0]).toEqual([5, false, "metronome"]);
  await frames();
  expect(result.current).toMatchObject({ playing: true, count: null });
  expect(result.current.getPos()).toBe(40);
});

test("a video that opens while the guitar plays takes the song over once it is ready, from where the guitar was", async () => {
  const video = fakeVideo();
  const { result, rerender } = renderHook(({ v }) => useTransport(filmed, undefined, v), {
    initialProps: { v: null as typeof video.clock | null },
  });
  act(() => result.current.setPos(32));
  await act(async () => result.current.play());
  // After the count-in of a second, half a bar into bar 3.
  audio.audioTime.mockReturnValue(1.5);
  await frames();
  const stops = audio.stopAll.mock.calls.length;
  await act(async () => rerender({ v: video.clock }));
  expect(audio.stopAll.mock.calls.length).toBe(stops + 1);
  expect(video.calls.play).toEqual([[12.5, 1]]);
  expect(clicksOf()[0]).toEqual([1.5, false, "metronome"]);
  expect(result.current).toMatchObject({ playing: true, count: null });
});

test("a video that closes before it plays from the guitar's place leaves the guitar playing, and plays nothing late", async () => {
  const video = fakeVideo();
  const { result, rerender } = renderHook(({ v }) => useTransport(filmed, undefined, v), {
    initialProps: { v: null as typeof video.clock | null },
  });
  act(() => result.current.setPos(32));
  await act(async () => result.current.play());
  audio.audioTime.mockReturnValue(1.5);
  await frames();
  audio.playHits.mockResolvedValue(1.5);
  const stops = audio.stopAll.mock.calls.length;
  const open = video.hold();
  await act(async () => rerender({ v: video.clock }));
  // The guitar plays on while the video loads.
  expect(audio.stopAll.mock.calls.length).toBe(stops);
  await act(async () => rerender({ v: null }));
  expect(audio.playHits).toHaveBeenCalledTimes(2);
  const clicks = audio.playClicks.mock.calls.length;
  await act(async () => open());
  await frames();
  expect(audio.playClicks.mock.calls.length).toBe(clicks);
  expect(result.current).toMatchObject({ playing: true });
  expect(result.current.getPos()).toBe(40);
});

test("a video that cannot play when it opens leaves the guitar playing", async () => {
  const video = fakeVideo();
  video.clock.play = async () => false;
  const { result, rerender } = renderHook(({ v }) => useTransport(filmed, undefined, v), {
    initialProps: { v: null as typeof video.clock | null },
  });
  act(() => result.current.setPos(32));
  await act(async () => result.current.play());
  audio.audioTime.mockReturnValue(1.5);
  await frames();
  const stops = audio.stopAll.mock.calls.length;
  await act(async () => rerender({ v: video.clock }));
  await frames();
  expect(audio.stopAll.mock.calls.length).toBe(stops);
  expect(result.current).toMatchObject({ playing: true });
  expect(result.current.getPos()).toBe(40);
});

test("a pause, or the end of the song, while a video loads to take over from the guitar stops the video too", async () => {
  for (const stop of ["pause", "end"]) {
    const video = fakeVideo();
    const { result, rerender, unmount } = renderHook(({ v }) => useTransport(filmed, undefined, v), {
      initialProps: { v: null as typeof video.clock | null },
    });
    audio.audioTime.mockReturnValue(0);
    audio.playHits.mockResolvedValue(0);
    act(() => result.current.setPos(32));
    await act(async () => result.current.play());
    audio.audioTime.mockReturnValue(1.5);
    await frames();
    const open = video.hold();
    await act(async () => rerender({ v: video.clock }));
    if (stop === "pause") act(() => result.current.pause());
    else audio.audioTime.mockReturnValue(3);
    await frames();
    expect(video.calls.pause).toBe(1);
    await act(async () => open());
    await frames();
    expect(result.current.playing).toBe(false);
    unmount();
  }
});

test("with a video, a change of speed changes its rate where it is; the end of a section seeks back to it", async () => {
  const video = fakeVideo();
  const { result } = renderHook(() => useTransport(filmed, undefined, video.clock));
  act(() => result.current.setSection(section));
  await act(async () => result.current.play());
  video.at(11.5);
  await frames();
  await act(async () => result.current.changeSpeed(0.5));
  expect(video.calls.play.at(-1)).toEqual([null, 0.5]);
  // Past the end of bar 3: the next pass starts again a bar before the section.
  video.at(13.1);
  await frames();
  expect(video.calls.play.at(-1)).toEqual([9.875, 0.5]);
  act(() => result.current.pause());
  expect(video.calls.pause).toBeGreaterThan(0);
  expect(result.current.playing).toBe(false);
});

test("the screen stays on while the song plays, and again when the page shows after it was hidden", async () => {
  const released: number[] = [];
  let asked = 0;
  const request = async () => {
    const id = ++asked;
    return { release: async () => void released.push(id) };
  };
  Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
  // The browser lets the lock go when the page is hidden. The page asks for none until it shows again.
  const shown = (state: string) => {
    Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
    act(() => void document.dispatchEvent(new Event("visibilitychange")));
  };
  try {
    const { result } = renderHook(() => useTransport(song));
    expect(asked).toBe(0);
    await act(async () => result.current.play());
    expect(asked).toBe(1);
    shown("hidden");
    expect(asked).toBe(1);
    shown("visible");
    expect(asked).toBe(2);
    await act(async () => result.current.pause());
    expect(released).toEqual([2]);
  } finally {
    Reflect.deleteProperty(navigator, "wakeLock");
    Reflect.deleteProperty(document, "visibilityState");
  }
});
