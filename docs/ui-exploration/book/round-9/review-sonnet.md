Score: 8.6/10

## Summary

A mature, coherent e-reader-edition design with real character: one serif, hairline rules, a marker-pen highlight as the single selected state and playhead, rubric red only for the sounding or root note. Both modes hold contrast. The song player is clean and the playbar is calm. Remaining flaws are small: affordance on the home tiles, an ambiguous mobile "Less" control, a four-hue finger palette that breaks the two-ink rule, jagged column rules in the scale picker, and a mostly empty finder page at 390px.

## Strengths

- One typeface with size, italic and small caps doing the hierarchy; the sharp/flat fallback is handled.
- The highlighter stroke gives a memorable, non-generic selected state, reused for nav, pickers, playhead and Notes toggle.
- Contrast tokens are documented and hold in dark; reduced-motion block exists; the foot fade under the transport is deliberate.
- Consistent page chrome and gutters across pages and widths; the songs list at 390 is very readable.

## Issues

| Priority | Area               | Problem                                                                                                                                                      | Fix                                                                                                                                                                                                  |
| -------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P2       | Home, 1440 and 390 | The four section tiles (Chords, Scales, Chord finder, Songs) are plain serif text with a top rule. Nothing says they are links, and touch has no hover cue.  | Add a trailing chevron or arrow (the same glyph as the songs list rows) at the right of each tile title, in ink-3. Keep the rubric underline on hover.                                               |
| P2       | Song player, 390   | "Less" with a chevron beside the remaining time is unclear: less of what?                                                                                    | Rename to "Controls" or "Tools" with the chevron, or use an icon-only toggle with aria-label and aria-expanded.                                                                                      |
| P3       | Chords, both modes | Four saturated finger colours (blue, brown, plum, green) break the stated "ink plus rubric" rule and are the loudest colour in the app.                      | Keep numbers inside the dots and drop to two tones (ink fill for fingers, rubric for the root), or tone the hues to low chroma ink tints.                                                            |
| P3       | Scales, 1440       | The picker rows have 12, 4, 4 and 5 columns, so the vertical rules never line up from row to row.                                                            | Put all rows on the 12-column grid: the 4-item rows span 3 columns each, and the modes row uses spans of 2 and 3 for the five items, or make the rows flex with auto-sized cells and no inner rules. |
| P3       | Chord finder, 390  | The page ends after the Play/Clear buttons, leaving about 40% of the screen blank. In dark, the empty state has no cue for what appears after placing notes. | Reserve a result slot under the buttons with an italic placeholder, such as "No chord yet", at the final result size so nothing jumps when a chord is named.                                         |
