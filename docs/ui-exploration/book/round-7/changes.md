# Round 7

Commit `4cb7cf0` on `feat/ui-book`. Only `src/designs/book/theme.css` changed.

## What changed

- Scales page at 1440x900: the page does not scroll, so it has no fade. The Modes row shows in full ink.
- Song player: the fade above the transport shows while the score can scroll on. In the last 6rem of the scroll it slides off, so the last system and its tab staff are clear at the end (see `song-end-light-1440.png` and `song-end-light-390.png`). A browser without scroll-driven animations keeps the fade and gets 60px of room at the end of the page.
- Score: a bar number shows only at the start of each system (1, 6, 11 ... 131, 136), at 12px. No number touches a ledger line or a tie.
- Chords: "5fr" has 6 units of paper between it and a full barre. The four shapes of a row spread to the rule under the row.
- Song player: the tempo mark "♩ = 187" is on the line of the chord names (1440: centres 243.9 and 243.0px; 390: 201.5 and 200.0px).
- Scales picker: Modes has a 16px wider gap over it, so it reads as a table of its own.
- Phone song player: the fold button shows the italic word "Less" or "More" before its chevron, in place of a bare ring.
- Phone songs index: a middle dot between the numbers ("187 bpm · 136 bars"). The row chevron is in `--rule-strong`.

## Addressed

| Judge              | Issue                                                                | Fix                                                                                                                                                                                                                          |
| ------------------ | -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| opus P1, sonnet P2 | Fade covers content that cannot scroll clear (Modes row, last staff) | Mask one fade taller than the box. `animation-timeline: scroll(self)` slides it off over the last `--fade` of scroll. No overflow means no timeline, so no fade. `@supports` fallback: a `::after` spacer of `--fade * 0.62` |
| opus P2            | Bar numbers inside a system hit ledger lines and ties                | `svg > g:not(:first-of-type) > text` hidden: only the first stave of each system keeps its number. Renderer not changed                                                                                                      |
| opus P2            | "5fr" touches the barre                                              | `translate: -4px 0` on the fret label in book CSS. `chord-diagram.tsx` not changed                                                                                                                                           |
| opus P3            | Tempo mark 6-7px under the chord names                               | `top: -0.375rem` on the tempo mark with notation on                                                                                                                                                                          |
| opus P3            | Modes row dividers do not line up with the rows above                | `margin-top: var(--space-4)` on the Modes label and row                                                                                                                                                                      |
| sonnet P2          | Lone chevron on the phone timeline                                   | Visible italic word "Less" / "More" before the chevron. Accessible name stays "All player controls" with `aria-expanded`                                                                                                     |
| sonnet P3          | Songs index meta: space only, heavy chevrons                         | Middle dot between items. Chevron in `--rule-strong`                                                                                                                                                                         |
| sonnet P3          | Chords 1440: about 150px empty at the right of a row                 | `justify-content: space-between` on the four columns                                                                                                                                                                         |
| sonnet P3 (part)   | Bar numbers at 11px                                                  | Bar numbers 12px. String names were 12px already                                                                                                                                                                             |

## Declined

| Judge            | Issue                                                  | Reason                                                                                                                                                                                                                                                  |
| ---------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P2        | Finder 390: board cut at fret 5, dotted Play and Clear | Declined in rounds 4 and 5. Frets 0 to 8 in 358px give cells under the 40px touch target. Play and Clear are disabled until a note is placed. The dotted edge is the design's one sign for "cannot act". With a note placed, Play is the solid ink disc |
| sonnet P3 (part) | Darken `--ink-3` to about #5f5a52                      | It passes AA (4.9:1). At #5f5a52 it comes within 0.7:1 of `--ink-2` (6.6:1), so the tertiary level stops reading as tertiary. The smallest labels went to 12px instead                                                                                  |
| sonnet P3        | Shared `:active` scale(0.97) on buttons                | Already present: the shared Button scales to 0.97 on `:active`, and the theme times it at 120ms (round 1)                                                                                                                                               |
| sonnet P3        | Home: dead space, a "Latest song" link                 | Declined in rounds 4 and 5. The title page is centred in the window. A "latest song" needs a shared change to the home page and a notion of "latest" the app does not have                                                                              |
