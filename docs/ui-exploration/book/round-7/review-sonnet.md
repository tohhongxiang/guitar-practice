Score: 8.6/10

## Summary

The Book design has a real character: one serif (Literata), hairline rules, a marker-pen highlight for selected state and playhead, rubric red only for the sounding note and roots. The song player at 1440 and 390 is clean and the transport reads well. What is left is polish: weak affordance on the dotted round buttons in dark mode, tight small transport labels on phone, empty lower thirds on desktop pages, and a score fade that reads as a rendering fault on the song page.

## Strengths

- Coherent system: one face, ink and paper, a single second ink. No gradients, glows or card grids.
- Highlight stroke with rough ends is a memorable, consistent selected and playhead cue in both modes.
- Songs index is a typographic list with aligned number columns, no cards.
- Contrast tokens documented and measured; dark mode keeps the same hierarchy.
- Reduced-motion block, focus-visible rules and 44px link targets exist in theme.css.

## Issues

| Priority | Area                                     | Problem                                                                                                                              | Fix                                                                                                                                    |
| -------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| P2       | Finder, dark, 1440 (Play / Clear)        | The dotted circle borders are faint on the dark paper, so the buttons barely read as controls.                                       | Use a solid 1px `var(--rule-strong)` border, or raise the dotted border colour to `var(--ink-2)`, on the finder-actions round buttons. |
| P2       | Song player, 1440 and 390 (score bottom) | The last visible system fades to a grey ghost (bar 6 row, and the phone second system). It reads as a render fault, not a page edge. | Shorten the fade mask to the last 24px, or drop it and let the system cut at the viewport edge with a hairline rule.                   |
| P2       | Song player transport, 390               | Labels are about 11px and the six controls sit tight, with Play crowding Loop.                                                       | Raise `[data-slot="transport"]` label size to 12px minimum and set button column gap to at least 8px.                                  |
| P3       | Song player, 1440 (transport spacing)    | Restart / Volume / Click sit close together and far from Play. The left and right groups are uneven.                                 | Give both groups equal `gap` and equal distance to the Play button.                                                                    |
| P3       | Chord finder, dark, 1440                 | Fret marker dots (about 2:1 on paper) vanish. Large empty area under the hint text.                                                  | Raise marker dots to `var(--ink-3)`. Add `min-height` so the hint sits nearer the board, or place the result line above the actions.   |
| P3       | Home, 1440                               | The four links stop at about y=780 and leave the lower viewport empty. The links look like text, not entries.                        | Add a hover or focus highlight stroke on the link titles and a trailing arrow glyph, or reduce the hero top spacing.                   |
| P3       | Nav, 390                                 | Four links and the theme toggle fill the width with small gaps; the highlight touches neighbours.                                    | Reduce the nav link horizontal padding by 2px and keep 8px gap, or let the nav scroll under the toggle.                                |
