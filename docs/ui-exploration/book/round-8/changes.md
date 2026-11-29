# Round 8

Commit `37a4c31` on `feat/ui-book`. Only `src/designs/book/theme.css` changed. No shared file changed, so the paper design is not touched.

## What changed

- Song player, dark mode: the playhead lies under the score. Each staff line, tab line and note draws on top of the amber band (see `playing-dark.png`).
- Song player, manual scroll: a 24px fade at the head of the score comes in over the first 24px of scroll. The top system goes into the paper, not against the running-head rule (see `scrolled-light.png`). At scroll 0 there is no head fade.
- Song player, foot: the fade is 24px (it was a 37px tail at 15% ink). The 72px above the transport rule are clear. The fade still slides off at the end of the scroll.
- Phone song player: 26px of paper between "187 bpm · 136 bars" and the tempo mark, as at 1440.
- Phone transport (song and scales): the seven buttons are on a grid of three equal columns, Play, three equal columns. The row keeps to both margins (buttons from x=21 to x=370). Play is centred at x=195, under the seek bar.
- Volume and Click leaf, 1440: the leaf shows its name and value ("Volume 100%") over the slider (see `vol-light.png`).
- Play, hover: the ink disc goes a step lighter.
- Chords: the shape you click keeps the highlighter until the focus moves on (see `chord-played-light.png`).
- Chord finder: "Place at least two notes to name a chord." is the italic lede under the title, as on Chords. Under the buttons, the hint shows only when the notes make no chord. In dark mode the board's inlay dots are stronger (34% ink). The dotted edge of a disabled Play or Clear is in `--ink-3`.
- Home, 1440: the running head has no "THX Guitar Practice" over the title. The guitar mark stays as the home link.

## Addressed

| Judge              | Issue                                                        | Fix                                                                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| opus P2            | Dark playhead hides staff and tab lines                      | Playhead `z-index: 0`, score host `position: relative; z-index: 1`. Dark `--playhead-blend: normal`                                                                                                       |
| opus P2            | 390: 2px between lede and tempo mark                         | Phone spacer under the song head is `--space-8` (26px gap). Removed the phone `versions + .h-8` rule, which the spacer rule always overrode                                                               |
| opus P2, sonnet P2 | 390 transport: breaks right margin, Play off centre, crowded | Phone grid `repeat(3, minmax(0,1fr)) auto repeat(3, minmax(0,1fr))`, `justify-items: center`, button groups `display: contents`. Captions stay 12px. The least gap between two captions is now about 10px |
| opus P3            | Hard cut at the head on manual scroll                        | Second mask layer, `mask-composite: intersect`. The two layers move with the registered properties `--book-head` and `--book-foot`, each driven by its own `scroll(self)` animation                       |
| sonnet P2          | Last visible system fades to a grey ghost                    | Foot fade shortened to 24px (`#000` at `100% - fade`, transparent at `100% - fade * 0.75`). No 15% tail. Fallback spacer follows (72px)                                                                   |
| opus P3            | Volume leaf has no name or value                             | `volume-label` shown, italic `--text-xs`, `--ink-2`, tabular figures. The leaf box is a `::before` of the leaf, so the clear padding under it stays clear                                                 |
| opus P3            | Play has no hover change                                     | `background: color-mix(in srgb, var(--ink) 86%, var(--paper))` on hover                                                                                                                                   |
| opus P3            | Clicked chord shape shows only the grey wash                 | `[data-slot="chord-card"]:focus:not(:focus-visible)` gets `var(--mark)`. CSS only, no change to `chords/page.tsx`                                                                                         |
| opus P3            | Finder hint under the buttons, not a lede                    | A `::before` lede on the finder column (flex `order` after the title). `finder-hint` hidden with fewer than two notes                                                                                     |
| opus P3            | Home: name twice in the first 200px                          | `:has(main[data-slot="home"]) [data-slot="nav-wordmark"] { visibility: hidden }`                                                                                                                          |
| sonnet P2          | Finder dark: faint dotted Play and Clear                     | Dotted edge in `--ink-3` (was `--rule-strong`). The edge stays dotted: that is the design's sign for "cannot act"                                                                                         |
| sonnet P3          | Finder dark: inlay dots at about 2:1                         | Dark inlays at 34% ink (about 3:1)                                                                                                                                                                        |

## Declined

| Judge            | Issue                                            | Reason                                                                                                                                                               |
| ---------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P3        | 1440 transport groups uneven around Play         | Measured: 144px from Click to Play and 144px from Play to Loop. Each group has 16px between buttons. No change needed                                                |
| sonnet P3        | Home: arrow after link titles, or a tighter hero | The links already turn rubric with an underline on hover and focus. An arrow is not part of a printed contents page. Declined in rounds 4 and 5 for the empty space  |
| sonnet P3        | Nav 390: 6px link padding with 8px gaps          | The row has no free width: the narrow-phone rule already cuts the padding to 4px under 384px. Gaps would push the four links onto two lines there                    |
| sonnet P2 (part) | Remove the foot fade and cut with a hairline     | The transport rule is that hairline. A hard cut brings back the chord names alone over the rule (opus P2 in rounds 2 and 5). The fade is shorter in place of removed |
| opus P3 (part)   | `data-sounding` for 1.2s in a shared component   | Done in CSS with `:focus` instead, so no shared file changes. The mark stays until the focus moves, not 1.2s                                                         |
