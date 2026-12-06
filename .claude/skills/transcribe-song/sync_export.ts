// Prints a song's versions as JSON: when each played bar starts (in seconds, and in sixteenths) and each note sounds,
// at the written tempo.
import { filesOf } from "@/lib/library";
import { barStarts, loadVersions, schedule, secondsPerSixteenth, warp } from "@/lib/songs";

const files = filesOf(process.argv[2]);
if (!files) throw new Error("no song");
const out = loadVersions(files.slug, files.metadata, files.versions).map((song) => {
  const sixteenth = secondsPerSixteenth(song.bpm, 1);
  const starts = barStarts(song.parts[0].played);
  return {
    version: song.version,
    bars: starts.map((pos) => warp(song, pos) * sixteenth),
    // Where each played bar starts, in sixteenths: a bar in 2/4 is 8 long.
    starts,
    notes: schedule(song, 0, sixteenth, false).hits.map((h) => [h.midi, h.at, h.length ?? 0]),
  };
});
console.log(JSON.stringify(out));
