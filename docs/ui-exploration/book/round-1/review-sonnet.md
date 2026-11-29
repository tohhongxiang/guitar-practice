Score: 8.3/10

## Summary

A distinct, coherent design: one serif (Literata), hairline rules, a marker-pen highlight as the single selected state, rubric red only for the playing and root notes. It does not look AI-made. The song player is clear, with a good playhead and a readable score. Reviewed from the round-1 screenshots and the theme.css source (focus, reduced-motion, hover and active rules exist). Flaws are in small type, a weak dark-mode finder, and a crowded 390px top bar and playbar.

## Strengths

- Strong character: single serif, small caps brand, italic captions, marker highlight and rubric red, used consistently on every page.
- Song list is a clean ruled table; the home page is calm and has a clear hierarchy.
- Playbar and score hold well in both modes; the playhead is a clear stroke and the playing note turns red.
- Real focus-visible, active and reduced-motion rules, with hover gated for pointer devices.

## Issues

| Priority | Area                               | Problem                                                                                                                                                               | Fix                                                                                                                                                                             |
| -------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P2       | Song player, playbar, 1440 and 390 | Control labels (Restart, Volume, Loop, 1x) are about 11px in ink-3 and read faint. The tempo shows only as "1x", with no clear meaning.                               | Raise the label to 12px minimum in `[data-slot="transport"]` (theme.css lines ~1427-1435, 11px). Use `--ink-2`. Label the speed button "Speed 1x".                              |
| P2       | Chord finder, dark, 1440           | Play and Clear buttons have a near-invisible outline and tiny 11px labels. The fretboard grid, string-mute marks and dots are dim. The page is empty below the board. | Raise the round-button border to ink-3 in dark. Make the note dots solid `--ink`. Center the empty-state text closer to the controls, or move the controls into the board card. |
| P2       | 390px top bar, all pages           | The brand is reduced to an icon. Four nav links, the highlight and the theme toggle fill the full width with about 8px gaps. The active highlight touches neighbours. | Reduce nav gap to keep at least 12px between links. Or use `font-size: 0.95rem` below 400px. Keep each tap target at least 44px tall.                                           |
| P2       | 390px playbar                      | The Play button sits very close to the Click and Loop labels. The collapse chevron next to the time is a separate, unlabelled control.                                | Add 8px padding each side of the play slot. Add `aria-label="Hide controls"` and a visible title to the chevron.                                                                |
| P3       | Dark mode highlight                | On the 390 song and scales pages the playhead stroke is a muddy brown and gives low contrast against the notes behind it.                                             | In the dark tokens, lighten the playhead and highlight, for example `--highlight: #8a6f1f` to `#9c7d22`. Check that the note stays at 4.5:1 or better on it.                    |
| P3       | Song list                          | The "N parts" column has no header. Rows have no visible hover or current marker in the screenshots.                                                                  | Add a column header row in small caps. Use the highlight stroke on row hover or focus.                                                                                          |
| P3       | Home                               | The home page is sparse and the lower third is empty. The four sections look like plain text, not links.                                                              | Add a hairline top rule per entry. Add a rubric arrow or underline on hover. Add `min-height` so the list sits lower.                                                           |
