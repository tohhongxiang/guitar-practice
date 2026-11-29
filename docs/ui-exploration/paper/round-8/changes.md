# Round 8: paper

Commit `c6a8e77` on `feat/ui-paper`.

## What visibly changed

- Song and scales player, desktop: the seek bar spans the sheet from margin to margin, as the rules over it and the score do. The times stand at its two ends. The tools stay in one row in the middle. On a song with parts, "Lead ^" stands at the start of the tool row.
- Phone playbar, folded: the chevron stands alone, with no "Show tools" word. The seek bar is now about 142px, not 70px.
- Phone channels: Guitar and Click open a slip, so they are no longer toggles (no `aria-pressed`). They keep the marker stroke while they sound (`data-audible`). Their names are "Guitar volume" and "Click volume". The slip shows "Click 0%" next to its mute button, as the desktop slip does.
- Seek bar: no stub of a rule shows past the notehead at 0:00 or at the end.
- Speed: one format in three places: "1×" on the tool, "1×" on the slip, "0.25×" to "2×" on the presets. The slip is 22rem wide, so "0.25×" fits its box.
- Light mode: a focused transport tool has the ink ring of Play, not a blue ring.
- During playback: the last 2.25rem over the playbar is clear paper. Faint chord names no longer stand over the rule.
- "root" starts under its letter, inside the margin.
- Songs index: the title, the search and the list start and end at the edges of the running head. A song of one part has a faint dash in the parts column.
- Running head: "Finder" at every width. The accessible name stays "Chord finder".
- Home: each contents name has a ruled underline at rest. Under the pointer the underline is the ballpoint ink, heavier.
- Tab fret numbers: 14px, not 13px.

Interaction shots: `phone-folded.png`, `phone-click-slip.png`, `loop-focus-light.png`, `speed-slip.png`, `playing-1440.png`, `parts-dark-1440.png`.

## Addressed

| Judge  | Pri | Issue                                                               | Change                                                                                                                             |
| ------ | --- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| opus   | P2  | Folded phone seek bar is about 70px                                 | No word under the chevron while folded. Seek bar about 142px                                                                       |
| opus   | P2  | Phone channel buttons look like toggles but open an unlabelled slip | No `aria-pressed` on the trigger, `data-audible` keeps the marker. Names "Guitar volume", "Click volume". Slip shows "Click 0%"    |
| opus   | P3  | Stub of the played rule at 0:00                                     | Range clipped by half a notehead on the left. Track rule inset by half a notehead at both ends                                     |
| opus   | P3  | Stray chord names over the transport during playback                | Mask is transparent for the last 2.25rem (1.5rem was not enough in the probe)                                                      |
| opus   | P3  | "root" crosses the gutter                                           | `left: 0`, no translate                                                                                                            |
| opus   | P3  | Speed has three formats                                             | One `times()` helper: "1×", "0.75×" in caption, tooltip, readout and presets                                                       |
| opus   | P3  | Blue focus ring on a tool reads as a second Play                    | Ink ring, 3px offset, no blue border, light mode only                                                                              |
| sonnet | P2  | Player controls on a narrower axis than the score                   | Seek row spans the full transport width, times at the ends, tools centred under it                                                 |
| sonnet | P2  | Songs index narrower than the header                                | Index spans the header edges at every width. Faint dash for one part. Hover already shows the title in ballpoint ink and a chevron |
| sonnet | P2  | Nav label differs by width                                          | "Finder" at every width                                                                                                            |
| sonnet | P2  | Home has no link styling                                            | Ruled underline on each name at rest, ballpoint underline under the pointer                                                        |
| sonnet | P3  | Tab numbers small                                                   | 13px to 14px. Ink unchanged (`--ink`)                                                                                              |

## Declined

| Judge  | Pri | Issue                                         | Reason                                                                                                                                                                                                                                         |
| ------ | --- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet | P2  | Nav targets are 28px on a phone               | The links are already 44px high (`min-height: 2.75rem` under 48rem). The judge measured the marker stroke, which covers 70% of the link on purpose                                                                                             |
| sonnet | P2  | Put Songs first or give it the marker on home | The marker is the one "selected" state in this design. A CSS reorder would break the focus order, and the order comes from the shared `PAGES` list that the nav and the book also use. "Continue: last song" is a new feature, not a style fix |
| sonnet | P3  | Finder 390: fretboard cut at the right        | The board already has a right-edge fade and a "more frets →" note (round 6). The empty state keeps its size so the page does not jump when a chord appears                                                                                     |
| sonnet | P3  | Dark finger colours: lighten purple and green | A lighter fill drops the white finger number under 4.5:1 (plum `#a07ac9` is about 3.3:1). The number is the information. The legend names each colour                                                                                          |

## Shared files

- `src/app/songs/[slug]/controls.tsx`:
  - Touch volume trigger: no `aria-pressed`. Name is `"<channel> volume"` ("Guitar volume", "Click volume", "Guitar: Kita volume"). `data-audible` is true while the channel sounds. The unused `named()` helper is removed.
  - Touch slip: has the same hidden `[data-slot="volume-label"]` as the desktop slip. A design can show it.
  - Speed: a `times()` helper writes every speed as "1×", "0.75×".
- Effect on book: the speed slip reads "1×" (was "1.00×") and its presets "0.25×" to "2×". On a touch screen, Guitar and Click no longer show the book's pressed style, because they are no longer toggles. Book can add `[data-audible="true"]` to its pressed selector to keep the look. The slip label stays hidden in book. The layout is otherwise the same.
