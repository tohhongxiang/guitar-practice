Score: 8.3/10

## Summary

Paper has a real, consistent character: Excalifont titles, Courier Prime for small text, a single yellow marker for the selected state, and a blue ballpoint for the play stamp and focus. The song player is calm and legible in both modes. The remaining flaws are small and visible: small chord names over the score, a faint dash column on the songs list, a dim finder fretboard in dark mode, and a tight phone transport. This review is from the round-8 screenshots and the theme.css header only. I did not probe hover, focus or reduced-motion states live.

## Strengths

- One clear idea (a songbook sheet), carried through every page and both modes.
- The marker-yellow playhead and the selected nav item give one clear "selected" language.
- Dark mode keeps the character (gold marker, ink-blue sheet) and does not just invert.
- The player has a clear hierarchy: title, meta, score, progress, tools, with a strong blue Play stamp.

## Issues

| Priority | Area                    | Problem                                                                                                                                                  | Fix                                                                                                                                   |
| -------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| P2       | Song player, 1440 light | Chord names over the staff (Gm, Eb, F) are about 14px and light weight. They are the main cue while playing, yet read as small as the bar numbers.       | Raise the chord-name font size to 17-18px and ink to var(--ink).                                                                      |
| P2       | Song player, 390        | Transport labels (Restart, Guitar, Click, Loop, 1x, Notes) are about 11px with tight gaps. Targets sit at the edge of 44px.                              | Use 12px labels and give each button min-height 44px and min-width 44px. Drop the label under Restart and Click if space is short.    |
| P2       | Songs index, 1440       | The third number column shows a faint "-" for songs with no parts. It is low contrast noise and the column looks empty.                                  | Render nothing instead of "-", or use var(--ink-soft). Keep the column width fixed.                                                   |
| P2       | Chord finder, dark      | Fretboard dots and strings are light grey on navy. The inlay dots (3, 5, 7) are close to the grid in tone. The board looks flat next to the gold chrome. | Lift the fret-wire stroke to about 45% ink. Make the inlay dots 20% smaller or lighter than the grid.                                 |
| P3       | Song player, 1440       | The second system fades near the bottom of the screenshot. If the fade is a real mask, notes there look disabled.                                        | Check that the mask applies only under the sticky transport. Do not fade the notes above the playbar by more than the playbar height. |
| P3       | Song player, 390        | "Hide tools" next to the time reads as a link, not a toggle.                                                                                             | Add aria-expanded and a chevron that rotates 180deg over 150ms ease-out.                                                              |
| P3       | Chords, 390             | Each chord diagram sits in a large cell with about 60px of empty space under and between diagrams.                                                       | Reduce the row gap to 24px, and show a chord name above each diagram when "Any" is selected.                                          |
| P3       | Home, 1440              | The header drops the brand text on Home, while other pages show it. The hero title carries it, but the switch is visible.                                | Keep the brand text in the header on every page, or hide it on all pages at 1440.                                                     |
