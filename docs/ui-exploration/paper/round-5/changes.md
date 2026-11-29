# Paper, round 5: changes

Commit `09b7786` on `feat/ui-paper`. All changes are in `src/designs/paper/theme.css`. No shared file changed, so the book design is not affected.

## What visibly changed

- Playbar foot: the bottom padding is 40px from 48rem. On a phone it is `max(32px, safe-area + 24px)`. At 1440 the captions now end at about y 881 in a 900px window (they ended at y 893).
- 1440 playbar: the tool row is 36rem (576px) wide and centred under the seek bar. The seek bar stays 52rem, so it is still longer than the row. The unplayed part of the seek line is 50% ink (it was 38%).
- Chords: under the pointer, a diagram takes the ballpoint ink (blue, gold in dark mode). The grey wash is gone. The finger inks stay.
- Phone song score: the next system is 16px higher (`margin-top: 1rem`). The chord names move 6px down toward their own staff.
- Songs index (40rem and up): two number columns (bpm, bars). "2 parts" is on the credit line, under the bars. From 48rem, a ballpoint chevron shows in the margin after a row on hover and on keyboard focus.
- Finder: a typed line under the title: "Click a string at a fret to place a note." In dark mode the inlay dots are 50% ink (4:1 against the navy, was 2.3:1).
- Phone fold toggle: "Hide tools" and "Show tools", in place of "Less" and "More".
- Dark playhead: the wash inside the gold rules is 22% ink (was 10%).
- Home: on hover, the line under the entry name changes from the second ink to full ink. The whole entry now reacts, not only the name.

Probe screenshots: `s-chord-hover-*.png`, `s-row-hover-*.png`, `s-home-hover-*.png`, `s-playing-*.png`, `clip-matasaburo.png`.

## Addressed

| Judge  | Pri | Issue                                            | Change                                                                                                                                                                         |
| ------ | --- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| opus   | P2  | Captions hang into the transport foot            | `padding-bottom: max(--space-8, safe-area + --space-6)`. From 48rem: `--space-10`.                                                                                             |
| opus   | P3  | Off-centre hover wash on chord diagrams          | `background: none; color: var(--spot); --string: var(--spot)` on hover, with a colour transition.                                                                              |
| opus   | P3  | Phone score: 110px blank band between systems    | Row gap `--space-4`. Chord names `translate: 0 6px`, not 12px: at 12px "Cadd9" in Matasaburo touched a high note on ledger lines (`clip-matasaburo.png`). At 6px it is clear.  |
| sonnet | P2  | 1440 playbar: tools far from Play                | The tool row is capped at 36rem and centred. The seek bar keeps 52rem, so opus's round 2 point (seek bar shorter than the row under it) does not come back.                    |
| sonnet | P2  | Seek track thin and low in contrast              | Unplayed seek line at 50% ink. It is 4px already (2 × `--rule-thick`). I did not use `--rule-strong` (62%), because then the played and unplayed parts are hard to tell apart. |
| sonnet | P2  | Songs index: "2 parts" makes a ragged right edge | Two number columns. "2 parts" goes to the second line, under the bars, in `--ink-soft`.                                                                                        |
| sonnet | P2  | Songs index: no end affordance on desktop        | Ballpoint chevron in the margin after the row, on hover and `:focus-visible`, from 48rem.                                                                                      |
| sonnet | P2  | Finder dark: inlay dots 2.5:1, no hint           | `--inlay` token: 30% ink on light, 50% ink on dark. A typed hint under the title (CSS `content` with empty alt text: a screen reader already gets the hint of the result).     |
| sonnet | P3  | "Less" toggle has no object                      | "Hide tools" / "Show tools".                                                                                                                                                   |
| sonnet | P3  | Dark playhead is only an outline                 | The wash inside the gold rules goes from 10% to 22% ink.                                                                                                                       |
| sonnet | P3  | Home entries: only the label reacts              | The line under the name changes to full ink on hover. This is ink, not a wash (see declined).                                                                                  |

## Declined

| Judge  | Pri | Issue                                              | Reason                                                                                                                                                                                                                                                                                                                                |
| ------ | --- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet | P2  | Songs index: 960px column, not the full page width | The design says the index is a reading column in the middle of the sheet, as the contents of the title page are (theme.css section 10). At full width, the bpm column would be about 1000px from the titles. The running head and its rules keep the full width on every page, so the frame of the page does not move between routes. |
| sonnet | P3  | Home: `background: var(--wash)` on card hover      | The design uses ballpoint ink, not a wash, for "this leads somewhere" (opus, this round, about the chord cards). The whole entry now reacts in ink instead.                                                                                                                                                                           |
| sonnet | P3  | Chords: make the sidebar sticky                    | The sidebar is already its own scroll column from 48rem (`md:overflow-y-auto`, and the chords scroll in `main`). The finger legend and the count do not scroll away with the chords. The 1440 screenshot shows the sidebar at its full height.                                                                                        |
| sonnet | P3  | Fill the dark playhead with gold at 0.35           | Gold mixed into the navy turns olive (theme.css comment on `--playhead`). A stronger ivory wash fills the band instead.                                                                                                                                                                                                               |
