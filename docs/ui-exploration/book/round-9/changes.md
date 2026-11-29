# Round 9

Commit `e0df0a9` on `feat/ui-book`. Only `src/designs/book/theme.css` changed. No shared file changed, so the paper design is not touched.

## What changed

- Song player, keyboard: with focus on Volume, only the "Volume 100%" leaf shows. The "Mute Guitar" tooltip does not show (see `vol-focus-20.png`).
- Transport, keyboard: a tooltip goes at once when it closes. Tab from Restart to Volume no longer flashes "Restart" for 100ms.
- Speed popover: its foot stops 52px above its button, as the volume leaf does. The seek row, the times and the rule stay in view (see `speed-pop.png`).
- Home, 390: "THX Guitar / Practice" sets on two lines in light and in dark mode. A mode change does not reflow the page.
- Song player: the sounding fret number is underlined in its rubric, in both modes. In dark mode it reads as marked (see `digit-dark.png`, `play-dark.png`).
- Scales, 1440: 24px between Key and the scale rows. The three scale rows (Major and minor, Pentatonic and blues, Modes) all have 12px between them.
- Songs index, 1440: the index keeps a 72rem measure. The numbers stand close to the longest credit. The toolbar is on the row columns: search over the titles, "13 songs" over the credits (both start at x=448), filters end on the right edge of the rows.
- Phone transport (song and scales): Restart keeps to the left margin under "0:00", Notes to the right margin under "Less". The gap between "Restart" and "Volume" is about 14px (it was 7px).
- Targets: the header links take the pointer 4px above and under them (40px). The song credit link has 8px of padding above and under it (40px tall), and its line does not move.
- Press: a transport icon sinks to 90% under a press (120ms, none with less motion). A picker box takes the strong wash under a press.
- Dark mode: `--ink-3` is `#aaa498` (6.5:1 on the paper, was 5.7:1). Italic captions, string names and bar numbers are less thin.

## Addressed

| Judge              | Issue                                                    | Fix                                                                                                                                                                                              |
| ------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| opus P2            | Volume focus shows tooltip and leaf together             | Tooltip hide rule matches `[data-open]` or a `:focus-visible` inside Volume. Two selectors in one `:has()`: a `:has()` in a `:has()` is not valid CSS, so the suggested selector never matched   |
| opus P2            | Restart tooltip flashes on exit                          | `[data-slot="tooltip-content"][data-ending-style] { display: none }`. Covers Restart, Speed and an unpressed Loop. No change to `controls.tsx`                                                   |
| opus P2            | Home title: two lines in light, one in dark at 390       | Phone `home-title`: `max-inline-size: 6em; margin-inline: auto`. 78px tall in both modes                                                                                                         |
| opus P3            | Speed popover covers the seek row                        | `[data-slot="popover-content"]:has([aria-label="Slower"]) { margin-bottom: 3.25rem }`                                                                                                            |
| opus P3            | Dark sounding tab digit does not read as marked          | Sounding fret number: `text-decoration: underline 1.5px`, offset 2px, both modes. Noteheads (Bravura text) are excluded                                                                          |
| opus P3, sonnet P2 | Scales picker gaps work against the grouping             | Removed the 16px extra above Modes. The box of scale rows has `margin-top: var(--space-3)`: 24px after Key, 12px between scale rows. The label column was already one column (x=224)             |
| opus P3            | Phone transport captions crowded                         | At 25.99rem and under: first tool `justify-self: start`, last tool `justify-self: end`                                                                                                           |
| opus P3, sonnet P2 | Songs index: toolbar off the row grid; columns far apart | At 80rem: index max-width `72rem` (`--index-wide`). Rows and toolbar share `minmax(0,5fr) minmax(0,6fr) 4.5rem 7rem 5rem`, gap 24px. Count in column 2, filters in `3 / -1`, `justify-self: end` |
| sonnet P2          | Small hit areas on nav and credit link                   | Nav link `::after` with `inset: -4px 0` (40px). Credit link `padding-block: var(--space-2)` (40px). Range inputs not changed this round                                                          |
| sonnet P2          | Weak pressed state                                       | Icon-button `svg { scale: 0.9 }` on `:active`, `transition: scale var(--fast) var(--ease)`, in the less-motion list. Segment `:active:not([data-active])` gets `--wash-strong`                   |
| sonnet P3          | Dark secondary text thin                                 | Dark `--ink-3` from `#9e988c` to `#aaa498`                                                                                                                                                       |

## Declined

| Judge            | Issue                                                | Reason                                                                                                                                                                                                                                      |
| ---------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| opus P3          | Speed readout "1.00×" vs preset "1"                  | The readout is in `controls.tsx`, shared with the paper design. Also, two fixed decimals keep the readout one width while the slider moves: "1×" to "0.95×" would jump. The caption and presets are labels, the readout is a measured value |
| opus P3 (part)   | Move Volume and Click into the fold on narrow phones | Needs a component change in a shared file. The CSS alignment fix gives each caption about 14px of space                                                                                                                                     |
| sonnet P3        | Home header shows only the icon                      | Opus asked in round 8 to remove the name over the title: the title page already prints it. The guitar mark stays as the home link                                                                                                           |
| sonnet P3        | Finder: empty area and dotted buttons                | The dotted edge is the design's sign for a control that cannot act (accepted in round 8). The lede already says "Place at least two notes to name a chord." A placeholder under the buttons would say it twice                              |
| sonnet P3        | Song page: 100px band over the transport             | The band is the fade where the score scrolls under the transport. A shorter band brings back chord names alone over the rule (opus P2 in rounds 2 and 5)                                                                                    |
| sonnet P3 (part) | Segment and button scale 0.97                        | A box of a joined table cannot scale without breaking its hairlines. Boxes darken; icons sink                                                                                                                                               |
