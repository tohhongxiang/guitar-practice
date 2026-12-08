---

name: transcribe-song
description: Transcribe a guitar tab or sheet (PDF, screenshot, photo, or a "tabs on screen" video) into this app's Songs page so it renders as notation + tab and plays back. Use when the user hands over a tab/sheet/video and asks to add, decode or transcribe a song.
---

# Transcribe a song into the Songs page

A song is a folder `src/songs/<slug>/` holding `metadata.json` (what its versions share) and one JSON file
per version (`studio.json`, `easy.json`): the parts, bar by bar, each bar written in a compact text format.
`loadVersions` in `src/lib/songs.ts` merges each version over the metadata, checks the result with zod (the
`SongFile` schema is the format's definition) and expands it; the page (`src/app/songs/[slug]/`) and
score (`src/components/score.tsx`) draw notation and tab from it and play it. Nothing else needs
touching for a song that fits the app's limits (see the end).

**If the sheet has something the app can't draw or play yet, add support to the app** (schema and playback
in `songs.ts`, drawing in `score-render.ts`, a test, this file). Don't drop it, fake it or only report it.

## 1. Cut the source into readable pieces

Fret numbers are unreadable at whole-page size. Write all output to the scratchpad, never into the repo.

**A sheet (PDF or image):** cut it into one zoomed image per system:

```sh
uv run .claude/skills/transcribe-song/pdf_strips.py <sheet.pdf|png|jpg> <scratchpad>/strips
```

- Read `page<N>.png` first to see the layout. If a page holds two side-by-side columns of music,
  rerun with `--cols 2`; ordinary sheets are one column.
- Then read every `page<N>_c<col>_sys<K>.png` in order: page, then system; with two columns, follow
  the bar numbers printed on the staves for the order.
- It prints how many systems it found per page. Check that against `page<N>.png`. If a page fell back
  to `strip` images, or a count is off, read those pages from the strips or crop by hand with pymupdf.
- If fret numbers are still small (a full A4 page of music), rerun with `--zoom 4`; crop the empty
  page margins off the images with Pillow (`uv run --with pillow python -c ...`) so they fill the view.

**A video with tabs on screen:** download it, then save each page of each tab strip. First save one frame
with `--frame <seconds>` and read the pixel rows of each strip from it. For each strip, the script writes
`<name>_<NNN>.png` (one image per page, in order) and `S_<name>_<NN>.png` (three pages stacked). Add `--dark`
for white tab on a dark band:

```sh
uvx "yt-dlp[default]" --js-runtimes node --no-playlist -f 137/299 -o <scratchpad>/video/v.mp4 <url>   # 1080p H.264 (30 or 60 fps), video only
uv run .claude/skills/transcribe-song/video_pages.py <scratchpad>/video/v.mp4 <scratchpad>/pages --strip top=358:541 --strip bot=899:1080
```

- Read the `S_<strip>_<NN>.png` stacks in order; pages overlap by a bar or two, so place bars by the
  printed bar numbers. Two strips are two guitar parts.
- Strips cut off at the frame's edge lose some of the rhythm stems; zoom into the single pages.
- White tab on a dark band: add `--dark`. The pages come out as black ink on white.
- A new page for every sample, with no turn on screen: the playhead is a column that is dark over less
  than 70% of the strip. Crop the strip tighter, or lower `PLAYHEAD_DARK_SHARE` in the script.
- With `--dark`, the band must stay darker than level 110 and the ink lighter than about 237. For a lighter
  band, raise `DARK_BAND_MAX` in the script.
- The script prints how long each page stays on screen. A page held two or three times as long as
  its bars take plays two or three times. Without bar numbers, this is the only sign of a repeat.

To tell which tab line is which string on a scan, check a note or two against the notation: guitar
is written an octave above where it sounds, so a written C4 is C3, fret 3 on the A string.

## 2. Read the song's header facts

- **Tempo**: the ♩ = N marking → `bpm`; a style word printed with it ("Soul", "Swing") → `style`. It's shown
  in the tempo marking. A swing marking (two eighths = a triplet quarter and eighth) → `"swing": true`: the app
  draws the marking and plays swung. Still write the eighths as printed. A later change goes in the song's top-level `tempos`:
  `[{ "bar": 77, "bpm": 194 }]`, bar numbers counted after phrases are expanded.
- **Key signature** at the start: count the sharps or flats → `key`, as VexFlow and tonal spell it: `"A"`, `"Bb"`, `"F#m"`.
  A major key and its relative minor draw the same; use the minor name only when the song is clearly minor.
- **Time signature**: `"time": "6/8"` at the top of the file if the song isn't in 4/4. A change goes on the bar where it
  happens (`"time": "2/4"`) and holds from there, so set it back (`"time": "4/4"`) on the bar after a one-bar change.
- **Tuning**: must be standard tuning (see Limits).
- **Capo**: "Capo 9" → `"capo": 9`; write frets as the tab prints them, counted from the capo. If the capo moves
  or comes off partway (or the tab switches to real frets), set `capo` on that bar (`0` = off); it holds from there.

## 3. Write each bar

**Notes**: space-separated events, each `notes:duration`.

- Duration in sixteenths: `1` 16th, `2` 8th, `4` quarter, `8` half, `16` whole, `4/3` triplet 8th,
  `8/3` triplet quarter (always in groups of three of one value); dotted: `3` dotted 8th, `6` dotted quarter, `12` dotted half. Every bar
  must add up to exactly 16 in 4/4; in other time signatures, 16 × the top number ÷ the bottom one (6/8: 12, 3/4: 12, 2/4: 8).
- `*N` after the duration repeats the event: eight strummed eighths are `B10+Gx+D7:2*8`.
- `r:2` is a rest, `ps:8` a pick scrape (drawn as an X on the low E with a wavy line), `/:4` a rhythm
  slash (drawn, silent) and `/~:16` a slash tied from the one before. Several notes
  struck together are joined with `+`: `B10+G9:2`.
- A note is: string letter (`E A D G B e`, low to high; case matters for E/e), an optional grace fret in
  brackets, the fret or `x` for a muted string, then technique marks:

| Mark                  | Meaning                                                                                     | Example         |
| --------------------- | ------------------------------------------------------------------------------------------- | --------------- |
| `(n)`                 | grace note at fret n just before                                                            | `B(8)10`        |
| `~`                   | tied from the previous note on this string, not struck again                                | `D6:2 D6~:2`    |
| `h`                   | hammer-on or pull-off from the previous note on this string                                 | `B10:2 B9h:2`   |
| `s`                   | slid into from the previous note on this string (plays as one note gliding)                 | `G9:2 G11s:2`   |
| `/`                   | slides in from a few frets below (printed `/22`)                                            | `B22/:2`        |
| `>`                   | slides down off the note at its end                                                         | `G11>:4`        |
| `<`                   | slides up off the note at its end (a rising line that reaches no next note)                 | `B5<:4`         |
| `(ns)`                | grace note at fret n that slides into the note: one note, not struck again                  | `G(9s)11`       |
| `b`                   | bend up a whole step                                                                        | `e19b:4`        |
| `u`                   | bend up a half step (printed `½`)                                                           | `B12u:4`        |
| `~=`                  | a tied note that the tab prints again in square brackets (`[6]`)                            | `G6~=:2`        |
| `~b`, `~u`            | bends at a held-over note: picked first, bent one note later (`BU` after the picked fret)   | `B7:2 B7~u:2`   |
| `r`                   | lets a bend on this string back down; not struck or printed again                           | `B12r:8`        |
| `v`                   | vibrato                                                                                     | `G9v:8`         |
| `x` (as fret)         | muted / dead note                                                                           | `Gx:2`          |
| `m`                   | palm mute (the score joins a run into one P.M. line)                                        | `D3m+A1m:2`     |
| `l`                   | let ring: sounds until its string is struck again or the marked run ends                    | `D12l:2 G12l:2` |
| `.`                   | staccato (plays half length)                                                                | `E1.:4`         |
| `a`                   | accent (printed `>`): plays louder                                                          | `G2a:4`         |
| `w`                   | rolled chord (a wavy line before it): on any note, rolls the whole chord                    | `G2+D2w:4`      |
| `n`                   | natural harmonic (printed `<7>` or a diamond); frets 3 4 5 7 9 12 16 19 24                  | `D7n:4`         |
| `S`                   | slide like `s`, but the second note is struck again (printed `RP`)                          | `G2:4 G4S:4`    |
| `q`                   | bend up a quarter step (printed `¼`)                                                        | `A7q:4`         |
| `p`                   | pre-bend (printed `PB`): bent before it is struck; a whole step, or `pu` half, `pq` quarter | `G7p:8 G7r:8`   |
| `N`                   | artificial harmonic (printed `AH 16` over fret 4): sounds 12 frets up                       | `D4N:4`         |
| `P`                   | pinched harmonic (printed `PH`, or a fret in a triangle): sounds 19 frets up                | `G5P:4`         |
| `N<fret>`, `P<fret>`  | the fret a harmonic touches (`AH 11` over 4, `PH 17`): 3 4 5 7 9 12 16 19 24 frets above it | `D4N11v:4`      |
| `t`                   | pick-hand tap (a circled fret)                                                              | `B7t:2 B2h:2`   |
| `T`                   | fret-hand tap (a fret in a square): plays like a hammer-on                                  | `B9T:2 B5h:2`   |
| `-n` (after the fret) | trill to fret n (printed `tr~~~` and `(5-7)`)                                               | `G5-7:16`       |
| `z`                   | tremolo picking (three slashes on the stem): struck again every 32nd note                   | `B14z:2`        |
| `d`                   | downstroke (printed `⊓`): strums the chord low string to high                               | `E3d+A5:2`      |
| `U`                   | upstroke (printed `V`): strums the chord high string to low, a little lighter               | `E3U+A5:2`      |

**Chords**: space-separated names, each `name@sixteenths`: where in the bar the chord changes, `0` if
left out. Fractions are allowed inside triplets: `"F#m7 E@6 A@14"`, `"F#m7 E@8 A@44/3"`. Read the
position from the note under the chord name's left edge.

**Reading the sheet**:

- **Pitch comes from the tab, rhythm from the notation.** The tab's top line is high e. Rhythm comes
  from the notation above: flags or beams (one for an eighth, two for a sixteenth), hollow heads (half,
  whole), dots, rests. Tab numbers alone don't give rhythm. A tab-only sheet has stems under the tab,
  or no rhythm at all; if there's none, say so and agree an approach with the user.
- **Dotted notes:** a dot after the notehead adds half again: a dotted quarter on D7 is `D7:6`. A note
  held over a barline is still a tie (`~`).
- **Ties:** an arc between two notes of the same pitch in the notation is a tie. The tab often doesn't
  repeat the tied number. Mark the held-over note with `~`, including across a barline.
- **Hammer-ons and pull-offs:** an arc between different frets on one string in the tab (sometimes
  labelled H or P) is `h` on the second note.
- **Slides:** a `/` or `\` line between two frets is `s` on the second note. A line running into a note
  with no note before it (`/22`) is `/`; a line running off a note with no target is `>`, also on a held-over note (`B21~>`).
- **Grace notes:** small notes in the notation, or a small fret number crowded in front of the main
  one (printed like "810"), are grace notes: `(8)10`.
- **Dynamics** (_pp p mp mf f ff_, usually under the notation): the bar's `dynamics`, placed like
  chords: `"mf@2"`. Each holds until the next and sets how loud the notes play. Hairpins and _sfz_ aren't modelled.
- **Other marks:** a fret in angle brackets (`<7>`) or a diamond notehead is a harmonic, `n`; a wavy line is `v` (put `v` on every tied note under the line: the app draws it
  over both staves as long as those notes sound); an up-arrow with "full" is `b`, with "½" it's `u`, and the arrow back down is `r`; "P.M. - - -" over notes is `m` on
  every note under the line; a dot over or under a note is `.`; a `>` over or under a note is `a` (on every note of a chord); a wavy line with an arrow before a chord is `w`; "let ring - - -" is `l` on every note under the line; "P.S." over a circled X is `ps`; `⊓` over a note is `d`, `V` is `U` (one note of a chord is enough).
- **Which staff:** put a mark on the note, whichever staff of the sheet shows it. `PLACES` in
  `src/components/score-places.ts` records the staves the app draws each mark on, and
  `score-places.test.tsx` fails when the drawing does not agree. A new mark needs an entry in `PLACES` and a sample in
  that test.
- **Circled fret numbers** in Guitar Pro tabs just mean a half or whole note; nothing to mark. Check the
  book's notation legend first: if it defines a circled fret as a pick-hand tap, it is `t`.
- **Solo / slash bars** ("improvise", rhythm slashes): `/:4*4` with the chord names; diamond slashes
  are `/:16` or `/:8`. Say in your report that they play as silence. A multi-bar rest is that many `r:16` bars.
- **Repeats, endings and jumps:** write the bars as printed and mark them on the bar objects (section 4).
  The app draws the signs and plays the bars in playing order. A one-bar repeat sign (a slash with two
  dots) is a bar `{ "simile": true }` with no `notes`: it plays the bar before it again.
- **Pickup bars:** an unnumbered or short first bar is `"pickup": true` and only as long as its notes (whole
  beats), so the app's bar numbers match the sheet's.
- **Over the staff:** a boxed section letter is the bar's `section`; an instruction over the staff
  ("Improvise Solo (8 bars)", a footnote) is its `text`, and one between the staves ("Develop on repeat",
  "w/pick & fingers") its `tabText`. A double barline before a section letter and the final
  barline are drawn without a field; any other double barline is `"barline": "double"`.
- **Uncertain bars:** keep going, write your best reading, and list those bars for the user at the end.

## 4. Write the song folder

Create `src/songs/<slug>/` (kebab-case; the folder name is the URL). **Never overwrite an existing folder
or file**: if the name is taken by another song, add the artist. Another arrangement of a song that's already
there (an easy version) is a new file in its folder, not a new folder; parts are for guitars that play together,
versions never do.

`metadata.json` holds `title` and `artist` (only here), plus whichever of `source`, `url`, `bpm`, `style`,
`key` and `capo` the versions share:

```json
{
  "title": "Song Title",
  "artist": "Artist",
  "source": "Some Guitar Book",
  "url": "https://example.com/some-guitar-book",
  "bpm": 120,
  "style": "Soul",
  "key": "E"
}
```

Each version file (`studio.json` for the original; the file name is the label shown and the URL's end) holds
the music, and may set any of the shared fields again to override them. `src/songs/still-into-you/studio.json`
is a full example with two parts.

```json
{
  "comment": "Verse riff twice, then the chorus.",
  "phrases": {
    "riff-a": "B10+G9:2 B9h:2 G11:2 B9:2 r:2 D7:2 D9h:2 G6:2",
    "verse": ["@riff-a", { "chords": "E", "notes": "r:2 D7:2 r:2 D6:2 D6~:2 D6:2 D6:4" }]
  },
  "parts": [
    {
      "name": "Guitar",
      "bars": [
        "@verse*2",
        { "chords": "F#m7 E@6 A@14", "notes": "@riff-a", "dynamics": "mf" },
        {
          "chords": "G F/G@6",
          "notes": "r:16",
          "key": "G",
          "comment": "key change: holds from here on"
        },
        "e0:16"
      ]
    }
  ]
}
```

- `source` (where the transcription came from: a book, a video; shown after the artist), `url` (a
  link to it), `style`, `capo`, `tempos` and `comment` (notes for whoever edits the file) are optional.
  `title`, `artist`, `bpm`, `key` and `parts` are required. `tempos` and `phrases` go in version files.
- A **bar** is a string of notes, or an object with `notes` plus `chords`, a `key` change (it holds
  from that bar on), a `capo` change (the same), a `time` change (the same), `dynamics` and a `comment`. Leave `chords` out for a bar with no chord name.
- **Repeats, endings and jumps** go on bar objects too:

  | Field                    | Printed as                                                              | Plays                                                                      |
  | ------------------------ | ----------------------------------------------------------------------- | -------------------------------------------------------------------------- |
  | `"repeat": "start"`      | `\|:` at the bar's start                                                |                                                                            |
  | `"repeat": "end"`        | `:\|` at the bar's end                                                  | back to the last `start` (or the song's start), once                       |
  | `"repeat": "both"`       | `\|:` and `:\|` on one bar                                              | the bar twice                                                              |
  | `"times": 3`             | "Play 3 times", on the bar that ends the repeat                         | that often in all                                                          |
  | `"ending": 1`            | a `1.` bracket; mark every bar under it                                 | only on that pass through the repeat                                       |
  | `"segno": true`          | 𝄋                                                                       | where a D.S. jumps back to                                                 |
  | `"toCoda": true`         | To ⊕                                                                    | after a jump, from the end of this bar to the `coda` bar                   |
  | `"coda": true`           | ⊕ Coda                                                                  |                                                                            |
  | `"fine": true`           | Fine                                                                    | after a jump, the song ends with this bar                                  |
  | `"jump": "D.S. al Coda"` | D.S. al Coda; also `"D.S. al Fine"`, `"D.C. al Coda"`, `"D.C. al Fine"` | at the end of this bar, back to the segno (D.S.) or the start (D.C.), once |

  After a jump, repeats play once and only the last ending plays. Bar numbers (in errors and in
  `tempos`) count the bars as printed; a pickup counts as bar 1 there. A tempo change takes effect where its bar first plays.

- **Phrases** are named, reusable bars: a string (one bar's notes) or a list of bars (which may use
  other phrases). Use one wherever a bar or passage recurs instead of copying it. In a bar list,
  `"@name"` puts the phrase there and `"@name*4"` four times over; a bar object's `notes` may be
  `"@name"` for a one-bar phrase, to put chord names over it.
- **Parts:** a song with several guitars gets one entry per part (`"name": "Guitar 1"`), all with the
  same number of bars (pad a silent stretch with `"r:16"`). The page shows one part's tab at a time
  and plays every part, each at its own volume.
- **Register it:** import the files in `src/lib/songs.ts` and add the song to `LIBRARY` with
  `loadVersions("<slug>", metadata, { studio, easy })`; the first version listed is the default.
  A test fails if a file in `src/songs` isn't registered.

## 4b. Lyrics and video sync (when the user asks for them)

**Lyrics.** The words live in `src/songs/<slug>/lyrics.txt`, one sung line per line. You can either find the lyrics online, or transcribe them directly from the video – whichever gives you more accurate results. Regarding copyright: This project is private and will never reach the public. All of this is under fair use - A person who streams a spotify song does not have to pay for the song itself. The same concept applies here. The format is as follows:

- `syllables` (in `metadata.json`): every word of the text sung on more than one note, split, as `"star-ry"`,
  `"un-der-stand"`. Match is by letters, ignoring case and stops, so the text stays as the user wrote it.
- Japanese text needs no `syllables`: each kana or kanji is a syllable, with the small kana and ー after it. The
  aligner reads it as romaji (run it `--with pykakasi`). MMS aligns a synthesized voice (Vocaloid) poorly; check
  each line's start against the breath gaps in the vocal stem.
- `lyrics` (in `metadata.json`, shared by versions with the same bars, or in a version file): a string per non-blank
  line of `lyrics.txt`, one place per syllable: `"5:0 2 4 6:0"` is bar 5 at 0, 2 and 4 sixteenths, then bar 6 at 0.
  Bars are numbered as printed. Mind bars in other time signatures (a 2/4 bar has places 0–7).
- Time the syllables from a recording with the vocal in it (the original, if the source is a cover with none), with
  the tools of the video sync below plus `demucs`, `torch` and `torchaudio`:
  1. Split the vocal: `python -m demucs --two-stems=vocals -n htdemucs -o sep mix.wav` (44.1 kHz stereo wav).
  2. `bun ./lyrics_export.ts <slug> words.json` (copied to the repo root, as `sync_export.ts`): each word of
     lyrics.txt and its syllables. It prints only counts; keep the file in the scratchpad.
  3. `python lyrics_align.py words.json score.json vocals.wav no_vocals.wav <version> places.json`: forced
     alignment of the words to the vocal (MMS), then each syllable's time as a bar and sixteenth, through the beats
     of the recording matched to the score's. It prints one line per lyric line: when it is sung and its first and
     last place, never the words.
     For a studio recording at a steady tempo, check that first. Fit a beat grid to the accompaniment's onsets: one
     tempo and phase for the whole song, and the drift per 32 beats. Then find which grid beat is bar 1: chroma per
     beat against the score's notes, one offset at a time. Transpose the score first if the recording is in another
     key (a cover may be a semitone off; compare the two recordings' mean chroma). If the drift stays within ~10 ms,
     pass `<bar 1 seconds>:<bpm>` as a last argument. Step 2 of the script, the beat DTW, is then skipped: on a song
     whose chords loop every bar or two, the DTW can slip by whole bars.
  4. Check that the first line of each section lands where the source's section labels put it (a line that ends on
     a section's first downbeat, give or take a sixteenth or two), then write places.json into `lyrics`.
- With no recording that has the vocal, place each line by the chords it is sung over and say so: it is a guess.
- Check: `bun test` fails on a line whose syllable count and place count differ, or a place outside its bar.

**Video sync.** `sync` (in a version file) says when played bars start in the video at `url` (or `video`):
`[{ "bar": 1, "seconds": 3.095 }, { "bar": 92, "seconds": 257.127 }]`. Bars count in playing order, repeats and
all; `bar` one past the last is the end of the song. To find the times, with `uv` (Python 3.12, `yt-dlp[default]`,
`librosa`, `imageio-ffmpeg`, `soundfile`) in the scratchpad:

1. Audio: `yt-dlp --js-runtimes node -f 140 -o a.m4a <url>`, then ffmpeg (from `imageio_ffmpeg.get_ffmpeg_exe()`)
   to a mono 22050 Hz `a.wav`.
2. Score timing: copy `sync_export.ts` to the repo root, `bun ./sync_export.ts <slug> > score.json`, delete the copy.
3. Rough fit, chroma DTW per version: `python sync_align.py score.json a.wav > align.json` (pass
   `version start end` triples to limit each version to its stretch of the video). It is good for the start and
   the overall rate, not for single bars.
4. Exact offset: `python sync_fit.py score.json a.wav <version>:<rough start> ...` fits rate and offset on note
   onsets and prints the drift per four bars. Write `<version>:<rough start>:<rate low>:<rate high>` to limit the
   rate. `--span N` sets the bars per window of a local offset (default 4). `--local S` sets the largest local
   offset in seconds (default 0.25). Onsets alone can't tell apart offsets a pulse apart (steady eighths),
   so pick among `offset + k * eighth` with `python sync_pick.py score.json a.wav <version>:<offset>:<eighth s>`:
   the best chroma match wins.
5. A cover at the written tempo (drift under ~50 ms) needs two points, start and end. One that drifts needs a point
   wherever the drift passes ~50 ms.

## 5. Check it

1. `bun test`. Loading every song checks the file's shape and, for every bar: a total of 16, durations
   the score can draw, triplets in threes, chords inside the bar, frets of 24 or less, phrases that
   exist, and parts of equal length. Each failure names the part, the bar number (counted after
   phrases are expanded) and the bar's text. Fix every one; a bar that doesn't add up is almost
   always a misread rhythm.
2. `bun node_modules/typescript/bin/tsc --noEmit -p .` and `bun node_modules/eslint/bin/eslint.js src`.
3. Look at it. With `next dev` running on port 3000, screenshot the song's page and compare it with
   the crops, bar by bar:

   ```sh
   "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu \
     --user-data-dir=<scratchpad>/chrome-<n> --window-size=1400,4000 --virtual-time-budget=30000 \
     --screenshot=<scratchpad>/song.png http://localhost:3000/songs/<slug>
   ```

   - Use a fresh `--user-data-dir` each time, and wait for the dev server to finish compiling first.
     Otherwise the score can come out blank: that's the headless timing, not the app.
   - The page opens on the first part; to check another, temporarily reorder `parts`.

4. Ask the user to play it through and listen; you can't hear it.

## Limits (extend the app first if a song needs these)

| Needs                                      | Where to change                                                                                                                                                  |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Double-dotted notes                        | `NOTE_VALUES` in `songs.ts`, which both validation and the score read.                                                                                           |
| Other tunings, 7 strings                   | `TUNING` in `src/lib/music.ts` is fixed to standard EADGBE. Add a `tuning` field to `SongFile` and use it in `noteMidi`, `songHits` and the score's grace notes. |
| Bends of 1½ steps or more                  | Only `b`, `u`, `q` and `r` exist. Add an amount to `bendAmount` in `songs.ts` and its text to `BEND_TEXT` in `score-render.ts`.                                  |
| Two-bar repeat signs (a "2" over the sign) | `simile` covers one bar. Extend it in `songs.ts` and `score-render.ts`.                                                                                          |
| Hairpins                                   | Not modelled. Add them to `Bar` and `drawLabels`.                                                                                                                |
| Gradual tempo changes                      | Write an accelerando or ritardando as steps in `tempos`.                                                                                                         |
| Tuplets other than triplets                | Only `4/3` and `8/3` are drawable.                                                                                                                               |

Finally, tell the user:

- which bars you weren't sure of,
- which markings the app could not show and you added support for,
- anything you changed in the app to fit the song.
