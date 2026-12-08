import { spyOn } from "bun:test";
import * as audio from "@/lib/audio";

export const stubAudio = () => ({
  audioTime: spyOn(audio, "audioTime").mockReturnValue(0),
  playClicks: spyOn(audio, "playClicks").mockImplementation(() => {}),
  // The tests have no latency of the output: what the speakers play is what is scheduled.
  heardTime: spyOn(audio, "heardTime").mockImplementation(() => audio.audioTime()),
  playHits: spyOn(audio, "playHits").mockResolvedValue(0),
  preload: spyOn(audio, "preload").mockImplementation(async () => {}),
  resumeAudio: spyOn(audio, "resumeAudio").mockImplementation(() => {}),
  setVolume: spyOn(audio, "setVolume").mockImplementation(() => {}),
  stopAll: spyOn(audio, "stopAll").mockImplementation(() => {}),
  stopClicks: spyOn(audio, "stopClicks").mockImplementation(() => {}),
  strum: spyOn(audio, "strum").mockResolvedValue(0),
});

export type AudioStub = ReturnType<typeof stubAudio>;
