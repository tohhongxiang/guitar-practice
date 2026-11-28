import { spyOn } from "bun:test";
import * as audio from "@/lib/audio";

export const stubAudio = () => ({
  audioTime: spyOn(audio, "audioTime").mockReturnValue(0),
  play: spyOn(audio, "play").mockResolvedValue(0),
  playHits: spyOn(audio, "playHits").mockResolvedValue(0),
  setVolume: spyOn(audio, "setVolume").mockImplementation(() => {}),
  stopAll: spyOn(audio, "stopAll").mockImplementation(() => {}),
  strum: spyOn(audio, "strum").mockResolvedValue(0),
});

export type AudioStub = ReturnType<typeof stubAudio>;
