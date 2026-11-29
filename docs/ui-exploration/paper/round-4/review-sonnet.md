Score: 8.6/10

## Summary

Paper has a real character: ruled hand-written songbook, one marker-yellow selected state, one ballpoint-blue spot, texture that scrolls with the page. Type roles are consistent in both modes and widths. What is left is polish: the desktop playbar spreads too wide, the song list column width differs from other pages, and a few low-contrast or ambiguous details.

## Strengths

- Clear four-mark system (hand, typewriter, marker, pencil) applied the same on every page.
- Dark mode keeps the character (gold marker, cream ink) instead of a plain inversion.
- Song player: playhead is readable, the score stays the focus, mobile playbar fits one row.
- Reduced-motion block, :focus-visible ring and hover-only-for-mouse rules exist in theme.css.

## Issues

| Priority | Area               | Problem                                                                                                                                                                                                                        | Fix                                                                                                                                       |
| -------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| P2       | Song player, 1440  | Playbar controls sit far from the play button (Restart/Volume/Click at x~300-480, Play at 720, Loop/1x/Notes at 960-1140). The eye jumps over gaps of 200px; the seek bar is hairline-thin and low contrast against the sheet. | Cap the control row width (max-width ~560px, centered) and thicken the seek track to 3px using --rule-strong; keep the thumb 12px.        |
| P2       | Songs list, 1440   | List is a 960px column while the header, chords and finder use the full 1360px width, so the page edge jumps between routes. Rows have no end affordance on desktop (mobile has a chevron).                                    | Align to the shared page width or state the reading column on purpose for all list pages; add the same chevron at row end on hover/focus. |
| P2       | Songs list, 1440   | The "2 parts" cell shifts the bpm and bars columns? It is placed in its own slot, so numbers align, but the slot is empty for most rows and the right edge looks ragged.                                                       | Move "2 parts" under the title line (next to the artist) so the two numeric columns are the only right-hand items.                        |
| P2       | Chord finder, dark | Fretboard markers (3, 5, 7, 9, 12) are about 2.5:1 against the board and the empty fretboard fills the full width with no hint of what to click.                                                                               | Raise marker fill to color-mix(--ink 55%) and add a one-line hint above the board ("Click a fret to place a note").                       |
| P3       | Song player, 390   | The toggle "Less" next to the time has no object; it is unclear what it hides. In dark mode the playhead is only an outline box and the second system fades out at the fold.                                                   | Rename to "Fewer controls" or use an icon with an aria-label; fill the dark playhead with --playhead at 0.35 alpha for a stronger read.   |
| P3       | Home               | Header drops the brand text on the home page, then the h1 repeats it; the 4 link cards have no hover target outline at rest.                                                                                                   | Keep the icon only (fine), but add an underline-on-hover wash to the whole card (--wash) so the full block reads as a link.               |
| P3       | Chords, 1440       | Finger legend and chord count live at the bottom of a long sidebar and scroll out of sight with the sidebar not sticky below the header.                                                                                       | Make the filter aside position: sticky; top: 72px so the legend stays visible.                                                            |
