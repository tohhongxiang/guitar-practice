Score: 8.6/10

## Summary

The Paper design has a real, consistent character: hand-lettered titles, typewriter body, marker-yellow selection, ballpoint-blue spot colour, crumpled-sheet texture. It reads as a songbook, not a template. Dark mode keeps the idea (gold marker on navy sheet). Mobile targets are 44px, hover is gated, reduced motion is handled. Remaining flaws are layout efficiency and a few small-text and density issues, not identity problems. Checked from screenshots of all pages, both modes, both widths, plus the theme.css source.

## Strengths

- One clear system: four marks with one job each, stated in the theme header and kept across pages.
- Song player: playhead is a marker strip over the notation and tab, transport is simple, play stamp is the single spot-colour object.
- Contrast tokens are documented and measured; focus ring is distinct from selection in dark mode.
- Mobile nav uses 44px links and shortens "Chord finder" to "Finder" without losing the accessible name.
- Reduced motion removes scale and slide, keeps opacity.

## Issues

| Priority | Area                         | Problem                                                                                                                                                                                                                         | Fix                                                                                                                                                                 |
| -------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P2       | Song player, 1440 light/dark | Transport groups sit at the far edges (Restart/Volume/Click at x~300, Loop/Speed/Notes at x~1100) with the play stamp alone in the centre. Mouse travel is long and the bar reads as two disconnected clusters.                 | Cap the transport row at about 40rem and centre it, or reduce the gap between groups and the play button to var(--space-6).                                         |
| P2       | Song player, 390             | Seven controls plus labels share one row. "Restart" and "Volume" labels nearly touch, and labels are small. The "Less" toggle beside the time is tiny and low-prominence.                                                       | Give each transport cell min-width 0 and letter-spacing 0 on the labels, or drop labels under 360px. Make "Less" a 44px target with ink colour instead of ink-soft. |
| P2       | Scales, 390 dark             | After the first system the tab ends and a large blank band (about 100px) sits before the second system's staff. Wastes the small screen on the page where the notation is the content.                                          | Reduce the gap between systems on phone (the system margin-block) to about var(--space-4), and trim the unused space under the tab staff.                           |
| P3       | Chords, 1440                 | Large gap (about 90px) between the chord name column and the first diagram. The name and its diagrams read as separate objects, and the four diagrams have uneven spacing because the fret-number labels (2fr, 5fr) shift them. | Reserve a fixed-width fret-label slot on the left of every diagram so the shapes align on one grid, and narrow the name column to about 8rem.                       |
| P3       | Home, 1440                   | The brand is missing from the running head (the big title replaces it), and the area below the four links is empty down to the fold. The page ends without a closing rule or entry point to the most-used screen (songs).       | Add a one-line "Continue: last song" link or a closing double rule below the link grid. Keep the brand hidden only while the hero title is in view.                 |
| P3       | Chord finder, dark           | Play and erase buttons are dashed circles with low contrast when disabled, and the empty state "?" is the only content below the board. The disabled state looks like decoration.                                               | Use var(--ink-off) text with a solid hairline border, and add a short hint line that names what the buttons do.                                                     |
| P3       | Interaction                  | Hover and focus exist, but press feedback is only a scale on buttons. List rows on /songs have no visible pressed wash on touch.                                                                                                | Add :active background var(--wash-strong) to song rows, with a 100ms transition on background-color only.                                                           |
