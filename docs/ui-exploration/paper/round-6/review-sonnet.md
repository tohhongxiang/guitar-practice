Score: 8.6/10

## Summary

Paper has a real character: warm sheet texture, a handwritten display face over a typewriter body, double-rule masthead, a highlighter marker for the active tab, and a ballpoint-blue play button. It is consistent across pages and both modes, and the song player reads well. What is left is polish: a faint progress track, small playbar labels, ragged meta columns on the songs index, and the low-weight "root" caption on the scales page. Review is from the round-6 screenshots plus a source scan (theme.css has focus-visible rules and a reduced-motion block). I did not run live hover or playback probes.

## Strengths

- Clear point of view (stationery and notebook), not a generic template look.
- Highlighter on the active nav item and playing note is a memorable, consistent device.
- Home page: one fretboard illustration with a handwritten caption, no card grid.
- Dark mode keeps the same character (navy ink paper, cream ink) with good contrast.
- Chord diagrams use clear finger colours with a legend.
- Mobile player keeps all six tools plus a large play button in one row.

## Issues

| Priority | Area                      | Problem                                                                                                                                                                             | Fix                                                                                                                                                         |
| -------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P2       | Song player, light 1440   | Progress track is a thin pale grey bar and the thumb is nearly invisible against the paper. The most-used control has the weakest contrast.                                         | Set the track to `var(--ink-soft)` at 2px with the played part in `var(--ink)`, thumb 14px ink with a paper-coloured 2px ring. Check 3:1 non-text contrast. |
| P2       | Song player, light 1440   | Tool labels (Restart, Volume, Click, Loop, Notes) are small mono text, and Loop/1x/Notes sit far from the centred play button, so the row looks unevenly spaced.                    | Raise the label size to 0.8125rem min and use equal column gaps, with the play button spanning one equal-width cell.                                        |
| P2       | Songs index, 1440         | Meta column is ragged: "2 parts" drops under "bars" on some rows and not others, so rows differ in height and the right edge looks uneven.                                          | Make the meta a fixed two-column grid (bpm, bars) and move "parts" into the subtitle line or a third fixed column.                                          |
| P2       | Scales, 390               | The "root" caption under the highlighted note letter floats at body size with no relation to the heading, and the tempo slider row looks unaligned with it.                         | Make "root" a small caption directly under the underlined letter, or drop it and mark the root with the underline plus an aria-label only.                  |
| P3       | Home vs other pages, 1440 | Home hides the brand wordmark in the masthead while every other page shows it, so the logo position jumps.                                                                          | Show the wordmark on home too, or hide it on all pages at the same breakpoint.                                                                              |
| P3       | Song page, dark 390       | Second staff row fades heavily at the viewport edge, which can read as disabled content instead of a scroll cue.                                                                    | Limit the fade to the last 24px of the scroll container with a `mask-image` gradient.                                                                       |
| P3       | Focus and motion          | Only about 7 focus-visible rules and one reduced-motion block in 2599 lines of theme.css. Selects, the root grid and playbar tools may fall back to the browser default focus ring. | Add one shared `html[data-design="paper"] :focus-visible { outline: 2px solid var(--ink); outline-offset: 3px }` and confirm each control inherits it.      |
| P3       | Finder, 390               | Empty state "?" with a rule and centred text leaves about 40% of the screen blank below it.                                                                                         | Move the empty state up under the fretboard buttons or add a short worked example line.                                                                     |
