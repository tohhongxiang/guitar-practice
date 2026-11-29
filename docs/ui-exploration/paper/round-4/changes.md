# Paper, round 4: changes

Commit `8d3e8d0` on `feat/ui-paper`. All changes are in `src/designs/paper/theme.css`. No shared file changed, so the book design is not affected.

## What visibly changed

- Phone volume slip: the stray "Volume" word under the slip is gone. The slip spans the sheet between the 16px margins (x 16 to 374), as the speed slip does.
- Phone playbar: the captions are set closer (`letter-spacing: -0.05em`), and the tool row is inset 4px. "Restart" is now at x 17 to 63, inside the margin. The "Less ⌄" toggle is in full ink.
- 1440 playbar: Restart, Loop (when off) and Notes show no tooltip, because the caption under the button already says the same word. "Mute Guitar", "Playback speed" and "Stop at the end" stay. The speed slip has the same dashed line down to its button as the volume slip.
- Song score: the bottom fade is 72px deep and steeper at the end. Chord names whose staff is cut off fade with it. The last system of a song stays fully visible at the end of the scroll.
- Keyboard focus: the focus ring shows at full colour at once. `.transition-colors` no longer animates `outline-color` (measured: solid at 40ms).
- Home (1440): the contents rules start under the "0" of the neck and end at its last fret (x 329 to 1116). A closing hairline under the entries matches the opening one.
- Phone finder: the string names are typed at weight 400. The fret numbers fade at the right edge, so a half "5" does not read as "!". The strings keep their hard edge.
- Phone scales: the second system moves up 56px into the empty chord-name space.
- Phone songs index: the numbers line ("187 bpm · 136 bars") is in `--ink-soft`, under the credit.
- Songs index: a pressed row shows its name in the ballpoint ink at once, on touch too.

Probe screenshots: `m-volume-*.png`, `speed-*.png`, `playing-*.png`, `m-finder-*.png`.

## Addressed

| Judge  | Pri | Issue                                              | Change                                                                                                                                                                        |
| ------ | --- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| opus   | P1  | Stray "Volume" caption on the phone volume slip    | `[data-slot="popover-content"] .icon-button[data-caption]::after { content: none }`                                                                                           |
| opus   | P2  | Phone volume slip 5px from the screen edge         | The phone slip rule matches every top slip with a slider (`:has(> div > [data-slot="slider"])`): width `100vw - 2 * --margin`, moved `--margin - 5px`. Measured: x 16 to 374. |
| opus   | P3  | Tooltips repeat the caption                        | Theme-only: hidden while Restart, Loop (off) or Notes is hovered or focused.                                                                                                  |
| opus   | P3  | Speed slip has no tie to its button                | Dashed `--rule-strong` line from the slip down to "1×", as on the volume slip.                                                                                                |
| opus   | P3  | Chord names alone at the bottom edge of the score  | Song scroller mask: opaque to `100% - 4.5rem`, 30% at `100% - 2.5rem`, then transparent.                                                                                      |
| opus   | P3  | Focus ring fades in                                | `.transition-colors` lists its properties without `outline-color`.                                                                                                            |
| opus   | P3  | Phone finder: 10px bold string names, fret "5" cut | Names at weight 400. A two-layer mask fades only the number row at the right edge.                                                                                            |
| opus   | P3  | Phone captions cross the 16px margin               | Row `padding-inline: --space-1`, group gap `--space-3`, captions `letter-spacing: -0.05em`.                                                                                   |
| opus   | P3  | Phone songs index: numbers louder than the credit  | `song-meta` in `--ink-soft` under 40rem. The 1440 columns keep full ink.                                                                                                      |
| opus   | P3  | Home: three blocks do not share an edge            | From 64rem the contents are `810/840` of the neck width and start at its "0" (18 of 840 units in).                                                                            |
| sonnet | P2  | Phone playbar crowded, "Less" low in contrast      | The caption and row changes above. "Less ⌄" in `--ink`.                                                                                                                       |
| sonnet | P2  | Phone scales: blank band between systems           | A scale's next system has `margin-top: -1.5rem` on the phone. It has no chord names in the space the drawing keeps for them.                                                  |
| sonnet | P3  | Home ends in empty space                           | A closing hairline under the contents.                                                                                                                                        |
| sonnet | P3  | Song rows: no pressed state on touch               | `:active` turns the name to `--spot` with no transition. This is the same mark as the hover of a link in this design.                                                         |

## Declined

| Judge  | Pri | Issue                                                  | Reason                                                                                                                                                                                                                                                                   |
| ------ | --- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| sonnet | P2  | Song 1440: tool groups far from the play stamp         | In round 3, sonnet asked to move these tools out of a centre cluster, and opus praised the result ("the tools stand at its ends"). The groups line up with the ends of the 770px seek bar. A 40rem cap would bring back the short seek bar that opus flagged in round 2. |
| sonnet | P2  | "Less" as a 44px target                                | It is 40px high, the design's `--target` for every phone control. It is now in full ink.                                                                                                                                                                                 |
| sonnet | P3  | Chords: name-to-diagram gap, uneven spacing            | The diagrams are already on one grid (269px pitch). Each SVG keeps a fixed fret-label slot on its left. The "gap" is that empty slot of an open shape.                                                                                                                   |
| sonnet | P3  | Show the brand in the home running head                | Declined in rounds 2 and 3 for the stated intent: on the title page, the name is the title.                                                                                                                                                                              |
| sonnet | P3  | Finder: solid border on the disabled stamps, hint line | A dashed pencil line means "cannot act" in the whole design (theme.css section 5). The empty state already says "Place at least two notes to name a chord."                                                                                                              |
| opus   | P3  | Speed shown as "1×", "1" and "1.00×"                   | The readout is `speed.toFixed(2)` in shared `controls.tsx`. A change there also changes the book design, which is being worked on in parallel. CSS cannot change the number.                                                                                             |
