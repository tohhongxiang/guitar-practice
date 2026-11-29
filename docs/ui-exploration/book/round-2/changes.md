# Book design, round 2: changes

Commit `99a846d` on `feat/ui-book`. The only file that changed is `src/designs/book/theme.css`. No shared file changed, so the paper design looks the same.

## What changed on screen

- Song player, during playback: the score fades over its last 6rem. The last 24px above the rule are clear. The chord names of the next system show at about 20% ink, not at full ink (see `playing-*-1440.png`).
- Volume and Click: the slider leaf opens above the seek row. "0:00" and the seek thumb stay in view (see `volume-*.png`). A clear padding goes from the leaf down to the button, so the leaf stays open while the pointer moves up to it.
- Transport words: 13px (12px on a phone), in `--ink-2`. The speed button reads "Speed 1×".
- Play does not grow on hover. A press still makes it smaller.
- Chord finder: the fretboard has no frame. The result starts 32px under Play and Clear. Clear has a ring in `--ink-3`, and the words under the buttons are 13px in `--ink-2`.
- Chord finder at 390px: the board shows frets 0 to 5. It goes to the right edge of the screen and scrolls to fret 15. "more frets →" is under the fret numbers, at the right margin (see `finder-notes-*-390.png`).
- Dark mode: the highlight is `#665528` (2.2:1 on the paper, ink on it 5.5:1). The playhead fill opacity is 0.38 (it was 0.32).
- Select lists: the chosen item under the pointer shows the marker stroke only, with no grey wash (see `select-*.png`).
- Home: the inlays under the notes at frets 5 and 7 are gone. An italic caption under the plate names the scale. Each part has a hairline over it. A part under the pointer turns rubric and gets an underline.
- Songs: the words of a row sit 8px in from the edges of the wash. The wash still stops at the ends of the rules.
- Phone: the nav links have 16px between their words. The marker stroke covers the words only (28px tall), not the full 44px link. Play has 8px of space on each side. The "root" caption on the scales page starts at the left edge of its note.

## Addressed

| Judge                     | Issue                                                              | Fix                                                                                                               |
| ------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| opus P2                   | Next system's chord names at full ink above the transport rule     | `--fade: 6rem`. Mask stops: 0.2 at the half, clear for the last 24px                                              |
| opus P2                   | Volume leaf covers "0:00" and the seek thumb                       | Leaf `padding-bottom: 3.25rem`, so its card sits above the seek row                                               |
| opus P2, sonnet P2 (part) | Finder result floats 125px under the buttons                       | `[data-slot="finder-result"] { justify-content: flex-start }`. Min-height stays                                   |
| opus P2                   | Finder at 390 shows frets 0 to 3 only                              | `zoom: 0.88` and the board runs to the screen edge: frets 0 to 5 show. A cell is 57 x 32px                        |
| sonnet P2                 | Transport words 11px in ink-3. "1x" alone                          | 13px desktop, 12px phone, `--ink-2`. Caption "Speed 1×"                                                           |
| sonnet P2                 | Finder dark: faint button rings and words                          | Ring `--ink-3`. Words 13px `--ink-2`. Dark `--ink-off` is 50% ink (was 42%)                                       |
| sonnet P2                 | 390 top bar crowded, highlight touches its neighbours              | Link padding 8px (16px between words). Stroke 1.75rem tall in the 44px link                                       |
| sonnet P2 (part)          | 390 playbar: Play close to the Click and Loop words                | Play `margin-inline: var(--space-2)` below 48rem                                                                  |
| opus P3                   | Play disc grows on hover                                           | `:hover:not(:disabled, :active) { scale: 1 }`                                                                     |
| opus P3                   | Selected and highlighted list item shows the wash and the stroke   | `[data-selected][data-highlighted]` shows `var(--mark)` only                                                      |
| opus P3                   | Scales 390: "root" caption past the page margin                    | Below 48rem the caption starts at `left: 0` with no translate                                                     |
| opus P3                   | Finder board is the only boxed figure                              | Border and side padding removed                                                                                   |
| opus P3, sonnet P3 (part) | Home: inlays hit the notes. No caption. Parts look like plain text | Inlays at frets 5 and 7 hidden. Caption under the plate. A hairline over each part. Rubric and underline on hover |
| opus P3, sonnet P3        | Dark highlight and playhead read as a brown smear                  | `--highlight` and `--tex-mark` `#665528`. Playhead opacity 0.38                                                   |
| opus P3                   | Song row text flush with the edge of the wash                      | `padding-inline: var(--space-2)`                                                                                  |

## Declined

| Judge            | Issue                                                          | Reason                                                                                                                                                                                                    |
| ---------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| opus P2 (part)   | Scroll so the rule always falls in the gap between two systems | This needs a change in the shared `src/components/score.tsx`. The paper design works on that file in parallel. The stronger fade fixes the visible defect without that change                             |
| opus P3 (part)   | Wash of a song row 8px past the rules (negative margin)        | Round 1 made the wash stop at the ends of the rules, after a judge asked for it. The words now have the 8px inset, and the wash keeps its edges                                                           |
| sonnet P2 (part) | Fold chevron: a visible title                                  | The button has `aria-label="All player controls"` and `aria-expanded`. It shows only below 48rem, on touch screens, where a title tooltip does not show. This was declined in round 1 for the same reason |
| sonnet P2 (part) | Finder dark: solid `--ink` inlay dots                          | The inlays are marks on the wood, not notes. Solid ink dots would look like placed notes. Placed notes are the only solid marks on the board                                                              |
| sonnet P3        | Songs list: column headers and the highlight stroke on hover   | The design intent keeps the highlighter for the "selected" state only. Hover is the wash. "2 parts", "187 bpm" and "136 bars" each carry their unit, so a header row adds chrome and no information       |
