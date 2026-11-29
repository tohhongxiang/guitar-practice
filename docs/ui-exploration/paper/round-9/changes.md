# Round 9: paper

Commit `295b762` on `feat/ui-paper`.

## What visibly changed

- Song player: the chord names over the staff are 18px (were 16px) in full ink. The name is the cue a player reads while playing. It is now a step larger than the marks on the tab.
- Phone playbar: each tool is a 44px target (was 40px). The gap between two tools is 6px, so the row keeps its width. Under 24rem the tools stay 40px.
- Chords sidebar: the count does not break ("44 chords" stays on one line). "Clear filters" goes to the next line, flush with the count.
- Running head, under the pointer: a link that is not selected gets a ruled underline, as the home contents have.
- Speed slip: on a phone, the presets are 13px, so "0.25×" has clear space in its box. Each word stands in the middle of its box (it was at the top).
- Dark mode: strings and frets are 72% ink (were 52%). The inlay dots (50%) now read under the grid, not as the same tone. This also applies to the chord diagrams and the home neck in dark mode.
- Chords, phone: no row gap between two rows of diagrams. The blank band over each nut gives the space.
- Songs index: no dash in the parts column. The column keeps its fixed width.
- The Click channel has one spelling: "Mute Click", "Click volume".

Interaction shots: `after2-chords-rootC.png`, `after2-phone-speed.png`, `after2-nav-hover.png`, `after2-finder-dark.png`.

## Addressed

| Judge  | Pri | Issue                                      | Change                                                                                                                 |
| ------ | --- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| opus   | P2  | "44 chords" breaks onto two lines          | `white-space: nowrap` on the count. Its row wraps. "Clear filters" has no inline padding, so it starts under the count |
| opus   | P3  | "click" spelled two ways                   | `label="Click"` in the song player and the scales player                                                               |
| opus   | P3  | Light nav hover not visible                | Ruled underline (hairline, `--rule-strong`, 0.35em offset) on a link that is not selected                              |
| opus   | P3  | Phone speed presets fill their boxes       | 13px (`--type-phone`) on a phone. `justify-content: center` centres each word in its box                               |
| sonnet | P2  | Chord names over the staff small and light | 18px, `fill: var(--ink)`. The layout keeps 1.3× the width of VexFlow's face for a name, so names still fit             |
| sonnet | P2  | Phone transport targets near 44px          | They were 40px (`--target` is 2.5rem). Now 2.75rem, with a 6px gap. Labels were already 12px                           |
| sonnet | P2  | Faint dash in the parts column             | Dash removed. Column width unchanged                                                                                   |
| sonnet | P2  | Dark finder board flat                     | Dark `--string` from 52% to 72% ink. Inlays stay at 50%, so they read under the grid                                   |
| sonnet | P3  | Large empty space between phone chord rows | `row-gap: 0` on a phone. The visible gap goes from about 60px to about 44px                                            |

## Declined

| Judge  | Pri | Issue                               | Reason                                                                                                                                                                                                                |
| ------ | --- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet | P3  | Second system fades near the bottom | The fade is the edge of the page under the playbar. It covers only the last 6rem. A shorter fade brings back the stray chord names over the rule that opus flagged in round 7                                         |
| sonnet | P3  | "Hide tools" reads as a link        | The button already has `aria-expanded`. Its chevron already points down when open and up when folded. A rotation adds motion to a control that a player taps often                                                    |
| sonnet | P3  | Brand text absent on Home           | The title page has the name as its large title. A book does not repeat its title in the running head of its title page. This is the stated intent of the rule (theme.css, "The title page has the name as its title") |

## Shared files

- `src/app/songs/[slug]/player.tsx`: the Click channel `label="click"` is now `label="Click"`.
- `src/app/scales/page.tsx`: the same change for the scales player.
- Effect on book: the tooltip reads "Mute Click" / "Unmute Click" and the slider name is "Click volume". No layout change.
