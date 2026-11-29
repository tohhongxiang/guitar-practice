# Paper, round 2: changes

Commit `3773d06` on `feat/ui-paper`. The changes are in `src/designs/paper/theme.css`, plus one shared line in `src/components/score.tsx` (reduced motion). A book screenshot of the song page is the same as `book/round-0`.

## What visibly changed

- Song player (also scales), from 48rem up: the tools are 44px targets. Their captions are 15px, with 32px between two buttons, so "Restart" and "Volume" read as two words. The seek bar is a 4px rule with a larger notehead (18 x 14px).
- The volume slip and the speed slip open over the rules of the playbar. They do not cover the time or the seek bar.
- Phone playbar: the fold button has a caption under it, "Less" or "More".
- Chord finder: the notes of the chord are in the hand at 22px. The "root" label is typed at 15px. The empty "?" is 56px, on a ruled line, close under the buttons. On a phone the board shows about 4.5 frets: the zoom and the string names are removed.
- Home: the neck has a pencilled caption, "A minor pentatonic, 5th position". The inlays under the notes at frets 5 and 7 are hidden. From 80rem up, the plate is 52rem and the contents text is 15px.
- Songs index: from 80rem up, the column is in the middle of the sheet. The three number columns have one width (6rem), so the gaps are equal. On a phone the numbers have " · " between them.
- Chords, from 64rem up: the four diagram columns spread over the row. The last one ends at the margin.
- Drawer: the open song's title is on the same column as the other titles.
- Phone nav: the word space in "Chord finder" is narrower, and the marker has 6px at each side.
- Reduced motion: the score jumps to the next system (no smooth scroll). A pressed button does not shrink.

Probe screenshots: `finder-notes-*.png`, `volume-*.png`, `speed-*.png`, `drawer-*.png`, `folded-light-390.png`.

## Addressed

| Judge        | Pri   | Issue                                                             | Change                                                                                                                                           |
| ------------ | ----- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| sonnet       | P1    | Transport small, labels 12px, thin seek bar                       | From 48rem: buttons 2.75rem, captions `--type-sm`, seek track 4px, notehead 18 x 14px.                                                           |
| opus         | P2    | "Restart Volume" read as one phrase                               | From 48rem: column gap `--space-8`. Computed gap between the two words: about 17px.                                                              |
| sonnet, opus | P1/P3 | Songs index lopsided at 1440                                      | From 80rem: `.max-w-3xl` columns have `margin-inline: auto`. The title, toolbar and list are centred.                                            |
| opus         | P2    | Finder at 390 shows 3.4 frets                                     | Zoom removed, string-name drawing hidden, padding `--space-2`. About 4.5 frets show.                                                             |
| opus         | P2    | Finder notes too small under the chord name                       | Note names in the hand at `--text-lg`, gap `--space-4`. "root" typed at `--type-sm`.                                                             |
| sonnet       | P2    | Chords: ragged row ends                                           | Four columns of `--diagram` with `justify-content: space-between`.                                                                               |
| sonnet       | P2    | Home: empty field, small feature text                             | From 80rem: `--plate: 52rem`, blurbs `--type-sm`. The brand part is declined (see below).                                                        |
| sonnet       | P2    | Finder empty state far below the buttons                          | The result starts at the top of its box, `margin-top: --space-8`.                                                                                |
| sonnet       | P2    | Phone song page: fold button has no label, tempo crowds the chord | Fold button caption "Less" / "More" (pseudo-content with empty alt text; the button keeps its aria-label). The tempo mark starts at `--space-2`. |
| opus         | P3    | Home neck has no visible name; stray inlays                       | Pencilled caption as a flex item of `home-inner`. Inlays 2 and 3 (frets 5, 7) hidden.                                                            |
| opus         | P3    | Volume slip covers "0:00" and the thumb                           | Slip `bottom: calc(100% + 4rem)`, bridge the same height. The speed slip moves up the same distance.                                             |
| opus         | P3    | Drawer: open title 4px to the right                               | Marker span `margin-inline: calc(-1 * --space-1)`.                                                                                               |
| opus         | P3    | Songs at 390: no separators                                       | Under 40rem: " · " before each non-empty span after the first.                                                                                   |
| opus         | P3    | Songs at 1440: uneven meta gaps                                   | `minmax(0, 1fr) repeat(3, 6rem)` and gap `--space-6`. Equal columns give equal gaps (about 120px).                                               |
| opus         | P3    | Finder "?" heavy, no ruled line                                   | `--text-4xl`, `--space-8` side padding, `--rule-strong` bottom border.                                                                           |
| opus         | P3    | Smooth scroll ignores reduced motion                              | `score.tsx`: `behavior` is `auto` when `prefers-reduced-motion: reduce` matches.                                                                 |
| sonnet       | P3    | Nav at 390: links nearly touch                                    | `word-spacing: -0.25em` and `padding-inline: --space-1-5`. The gap between two links is now about 2.5 times the word space.                      |
| sonnet       | P3    | Press state under reduced motion                                  | Under reduced motion, a pressed button keeps `scale: none`.                                                                                      |

## Declined

| Judge  | Pri | Issue                                            | Reason                                                                                                                                                                                         |
| ------ | --- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet | P2  | Show the brand in the header on `/`              | Conflicts with the stated intent in theme.css: the title page has the name as its title, so the running head shows only the mark. The name would show twice on one screen.                     |
| sonnet | P2  | Home hero `min-height: 70vh`                     | The larger plate fills the screen. A shorter box would move the block up and leave the empty space at the bottom.                                                                              |
| sonnet | P2  | Finder: solid ring for idle, dashed for disabled | This is already the case. In the round-1 screenshot both buttons are disabled because no note is placed. With notes, Play is a filled stamp and Clear has a solid ring (`finder-notes-*.png`). |
| sonnet | P2  | Phone: chord names at the far edges of the bar   | The score places each chord name over its beat. A move would put the name over the wrong note.                                                                                                 |
| sonnet | P3  | Wrap the nav icon to its own row below 360px     | Under 384px the links already use 12px type and no gap, so the row stays on one line. A second row would push every page down. Not checked below 360px.                                        |
| sonnet | P3  | Add a shared `button:active` scale               | Already present: `active:scale-[0.97]` on every button and `active:scale-95` on Play, from the button component.                                                                               |
