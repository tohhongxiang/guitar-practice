# THX Guitar Practice

THX Guitar Practice is a web app for guitar practice. It runs fully in the browser. It has no database, no accounts and no API of its own.

| Page                         | What you can do                                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **Home** (`/`)               | Go to each of the four pages.                                                                              |
| **Chords** (`/chords`)       | Look at chord shapes with finger numbers. Filter by root, quality and extension. Click a shape to hear it. |
| **Scales** (`/scales`)       | Select a key, a scale and a tempo. See the notes in notation and tab. Play or loop the scale or some bars. |
| **Chord finder** (`/finder`) | Put notes on a fretboard. The app names the chord and plays it.                                            |
| **Songs** (`/songs`)         | Search the song list. Play a song with notation and tab.                                                   |

The song player has these controls:

- A one-bar count-in, a metronome and a speed setting.
- A volume setting for each guitar part.
- A switch between the versions of a song, for example Studio and Easy. Only one version plays at a time.
- A View menu, which shows or hides the notation, the tab, the lyrics and the video, each on its own. The score always keeps one of the notation and the tab.
- Seek: click a note in the score, or use the position slider.
- Lyrics under the tab, for a song that has them.
- Video: a song with sync points plays along with its YouTube video. The video plays in place of the guitar, and the score follows it. Play, seek, the section loop and the speed all act on the video.
- Section loop: drag across bars in the score to mark a section. Loop then repeats only those bars, with a count-in before each pass. The button on the box of the section clears it. A section has a Loop setting of its own, which starts on: the Loop setting of the song does not change.

The playbar has these keys, on the song player and on the Scales page. Each tool shows its key while the pointer is on the tools.

| Key         | Action                                                              |
| ----------- | ------------------------------------------------------------------- |
| `Space`     | Play or pause.                                                      |
| `R`         | Go back to the start of the song, or of the section, and stop.      |
| `L`         | Set Loop on or off.                                                 |
| `M`         | Mute the guitar part on show, or bring back its volume.             |
| `C`         | Mute the click (the metronome), or bring back its volume.           |
| `N`         | Show or hide the notation.                                          |
| `T`         | Show or hide the tab.                                               |
| `Y`         | Show or hide the lyrics, on a song that has them.                   |
| `V`         | Open or close the video, on a song that has one in sync.            |
| `<` and `>` | Play slower or faster. `,` and `.` do the same.                     |
| `[` and `]` | Put the start or the end of the section at the bar of the playhead. |
| `Escape`    | Clear the section.                                                  |

All pages have a light mode and a dark mode. The design looks like a hand-written songbook. Titles and chord names use a handwriting font. Small text uses a typewriter font. The controls are boxes drawn in pencil.

## Run the app locally

You need these tools:

- [Bun](https://bun.sh) 1.3.14
- [Node.js](https://nodejs.org) 20.9 or later

1. Install the dependencies:

   ```bash
   bun install
   ```

2. Start the development server:

   ```bash
   bun run dev
   ```

3. Open <http://localhost:3000>. The home page has a link to each page.

To run a production build:

```bash
bun run build
bun run start
```

The build downloads the Courier Prime font from Google Fonts, so it needs a network connection.

### Checks

| Command             | Purpose                                     |
| ------------------- | ------------------------------------------- |
| `bun test`          | Run the tests.                              |
| `bun run lint`      | Run ESLint.                                 |
| `bun run typecheck` | Run the TypeScript compiler without output. |
| `bun run format`    | Format the files with Biome.                |

A pre-commit hook formats the staged files. Then it runs the lint, type check and tests.

## Structure

The app uses Next.js (App Router), React, TypeScript and Tailwind CSS.

```text
src/
  app/                 Routes: one folder for each page
    chords/            Chord library
    scales/            Scale practice
    finder/            Chord finder
    songs/             Song list
      [slug]/          Song player and song search
        [[...version]]/  The page: /songs/<slug> or /songs/<slug>/<version>
  components/          Shared components (score, transport, chord diagram, fretboard, nav)
    ui/                Basic controls (button, select, slider)
  designs/paper/       The design: styles, fonts and textures
  lib/
    music.ts           Chords, scales, tuning, chord detection
    songs.ts           Song format, validation, timing
    audio.ts           Web Audio engine
  songs/               One folder for each song
public/samples/guitar/ Guitar note samples (MP3)
test/                  Test setup and stubs
.claude/skills/        The transcribe-song skill
docs/screenshots/      Images for this README
```

Most tests are adjacent to the code that they test (`*.test.ts` and `*.test.tsx`).

### Architecture

```mermaid
flowchart TD
    subgraph Browser
        pages["Chords, Scales,<br/>Chord finder pages"]
        list["Song list and sidebar"]
        player["Song player"]
        transport["transport.tsx, use-transport.ts, use-hotkeys.ts<br/>play, pause, speed, position, section, keys"]
        score["score.tsx<br/>the rows near the view"]
        engine["score-worker.ts, score-render.ts<br/>draws the rows in a worker"]

        music["lib/music.ts"]
        songs["lib/songs.ts"]
        audio["lib/audio.ts"]
    end

    pages --> music
    pages --> audio
    pages --> transport
    list --> songs
    player --> transport
    player --> score
    player --> songs
    player -- volume --> audio
    transport --> songs
    transport --> audio
    score --> songs
    score -- bars --> engine
    engine -- rows as SVG --> score
    engine --> music

    music --> libs["chords-db, tonal"]
    songs --> json[("src/songs/*/*.json")]
    engine --> vexflow["VexFlow"]
    audio --> samples[("public/samples/guitar")]
    audio --> webaudio["Web Audio API"]
```

- **Pages.** Next.js prerenders the pages at build time. All interaction runs in the browser.
- **Music data.** Chord shapes come from `@tombatossals/chords-db`. The `tonal` library supplies the theory.
- **Songs.** `loadVersions` merges each version file with the song's `metadata.json`. Zod checks the result, then the app expands it into parts and bars. A file with an error stops the load.
- **Playback.** `lib/songs.ts` changes bars into timed notes. `lib/audio.ts` plays these notes with the guitar samples.
- **Score.** A Web Worker draws the score. `score-render.ts` lays out each row with VexFlow and gives the row to the page as the text of an SVG. `score.tsx` keeps in the page only the rows near the view. Where a row holds one bar (a phone), each row has its place from the start, and the worker draws the rows in view first. A browser whose workers cannot measure text draws the rows on the page, a few milliseconds at a time.

### Design

All styles of the design are in [`src/designs/paper/`](src/designs/paper/). `theme.css` imports one CSS file for each part of the design: tokens, the sheet, the nav bar, the controls, one file for each page, the transport bar, the phone layout and reduced motion. The import order is important, because a later file overrides an earlier one.

`globals.css` imports `theme.css`, so Tailwind compiles the design together with the Tailwind classes. `globals.css` sets each breakpoint one time, and the design uses it as a Tailwind variant:

- `@variant md` and `@variant max-md`: wider or narrower than a phone (`--breakpoint-md`).
- `@variant sm`, `lg`, `xl` and `max-sm`, `max-lg`: the other Tailwind breakpoints (40rem, 64rem, 80rem).
- `@variant tiny`: a phone narrower than 22.5rem. The nav links lose their gap, and Play moves beside the seek row.
- `@variant short`: a screen with a height of less than 45rem.
- `@variant folds`: a phone or a short screen. The transport bar can fold its tools.
- `@variant cramped`: a phone or a screen with a height of less than 32rem. The nav bar hides while a song plays.

The TypeScript code reads the phone width from the CSS variable `--breakpoint-md`.

The components and the design have separate jobs:

- A component has Tailwind classes for its layout: flex, grid, gaps and sizes.
- The design draws the look: colours, type, borders and states. It selects each part by its `data-slot` attribute.
- The rules of the design are not in a CSS layer, so they override a Tailwind class. Do not put a class on a component for a property that the design sets on that part.
- Where the design has no rule for a part, a component can use a colour class. The colour classes have the names of the inks and papers in `tokens.css`: `text-ink-soft`, `fill-paper`, `fill-spot`.

| File                 | Contents                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `fonts.ts`           | Loads the fonts with `next/font`: the hand (Excalifont), the sharp and flat signs, and the typewriter (Courier Prime).      |
| `excalifont-*.woff2` | Excalifont as a variable font, weight 300 to 700. Weight 400 is the original drawing.                                       |
| `variable-hand.py`   | Makes the variable fonts from the static Excalifont files. See [Make the variable fonts](#make-the-variable-fonts).         |
| `tex/crumple.mjs`    | Writes the paper textures `tex/crease-light.avif` and `tex/crease-dark.avif`. Run `node src/designs/paper/tex/crumple.mjs`. |

Add `?mode=light` or `?mode=dark` to a URL to show a page in that mode. This is useful for screenshots.

#### Make the variable fonts

The script writes the variable fonts over the static fonts. Run it only on the original static fonts from git.

1. Install the packages: `pip install fonttools brotli`.
2. From the repository root, run `python src/designs/paper/variable-hand.py`.

### Add a song

Each song is a folder. The folder name is the song's URL.

```text
src/songs/starry-night/
  metadata.json        Title, artist and the settings that the versions share
  lyrics.txt           The words, if the song has them
  studio.json          The music of one version
  easy.json            The music of another version
```

1. Create `src/songs/<slug>/metadata.json` with `title` and `artist`. You can also put `source`, `url`, `bpm`, `style`, `key` and `capo` here.
2. Add one JSON file for each version, for example `studio.json`. It holds `parts`, and optionally `phrases`, `tempos` and `comment`. It can also set a shared setting again to override it, but not `title` or `artist`.
3. Import the files in `src/lib/library.ts` and add the song to `FILES`: `{ slug: "<slug>", metadata, versions: { studio, easy } }`. The first version is the default.
4. Run `bun test`.

The `SongFile` schema in [`src/lib/songs.ts`](src/lib/songs.ts) defines the format. A song needs `bpm`, `key` and `parts` after the merge.

Parts and versions are different:

- **Parts** are guitars that play together. All parts have the same bars.
- **Versions** are different arrangements. Each version can have its own tempo, capo and number of bars.

A version file can also have lyrics and a video in sync:

- The words go in `lyrics.txt` in the song's folder, a line of the song on each line, as they are sung. Blank lines are left out. A `-` between two letters splits a word into syllables, each sung in its own place, and a `-` at the end of a line joins its last syllable to the next line. `lyrics` (in `metadata.json`, or in a version file) says where each word or syllable is sung: a string for each line of `lyrics.txt`, as `"5:0 4 8 6:2"`, which is bar 5 at 0, 4 and 8 sixteenths, then bar 6 at 2. The bar is numbered as the score prints it. `syllables` lists the words of the text that are sung on more than one note, split as they are sung: `"star-ry"`. The text then needs no hyphens. A song with `lyrics` but no `lyrics.txt` loads with no words, so the words can stay out of the repository.
- `sync` says when bars start in the video at `url`, or at `video` if that is set: `[{ "bar": 1, "seconds": 3.1 }, { "bar": 92, "seconds": 257.1 }]`. `bar` counts the bars in the order they play, from 1, with repeats. Between two points the video keeps the tempo map of the song, stretched to fit. A cover that drifts from its tempo needs more points.

A song is in 4/4 unless it sets `time`, for example `"time": "6/8"`. A bar can also set `time`. The new time signature holds from that bar until another bar changes it.

To transcribe a tab, sheet or video with Claude Code, use the [`transcribe-song`](.claude/skills/transcribe-song/SKILL.md) skill.

## Screenshots

### Chords

![Chord library with root, quality and extension filters](docs/screenshots/chords.png)

### Scales

![A major scale on a fretboard, with its five positions](docs/screenshots/scales.png)

### Chord finder

![Fretboard with five notes, named as D minor 7](docs/screenshots/finder.png)

### Songs

![Song list with a search box](docs/screenshots/songs.png)

### Song player

![Score and tab for Still Into You with playback controls](docs/screenshots/song-player.png)

## Credits

- The guitar samples are electric guitar recordings by Karoryfer Samples (CC BY 3.0), as edited by tonejs-instruments. See [`public/samples/guitar/README.md`](public/samples/guitar/README.md).
- The fonts Excalifont and Courier Prime are under the SIL Open Font License 1.1. The sharp and flat font is drawn from Excalifont, under the same licence.
