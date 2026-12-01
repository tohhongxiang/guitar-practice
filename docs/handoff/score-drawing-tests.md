# Handoff: drawing tests for the score, one test per feature

Do this handoff before `score-link-model.md`. These tests are the safety net for that refactor.

## Goal

Write one small test for each drawing feature of the score. Each test must fail when that one feature breaks, and
its name must say which feature broke. At the moment, most features have no test, or share one test that only
looks at text.

## Background

- The score is drawn by `render()` in `src/components/score-render.ts`, with VexFlow, into SVG.
- The marks that VexFlow does not draw are in `src/components/score-marks.ts`. VexFlow is loaded, with patches, by
  `src/components/score-vexflow.ts`.
- `src/components/score.test.tsx` renders `<Score>` in happy-dom (`bun test`). Its `beforeAll` stubs the
  measurements that happy-dom does not have:
  - `getBBox`, `getComputedTextLength` and canvas `measureText` all return 6px per character.
  - `ResizeObserver` reports a width of 1100px.
  - `document.fonts` and `scrollIntoView` are stubs too.
- Because the measurements are fake, test relations ("the line ends left of the number", "the curve is below the
  heads"). Do not test absolute pixel values.

## What the tests cover now

| Test in `score.test.tsx`                                                                 | What it checks                                                                                                                              |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| draws the part in rows, marks the playing note and seeks…                                | rows, the playhead, seeking, scrolling                                                                                                      |
| a grace note's slur joins the chord note on its own string                               | the 2 ends of a grace slur are near each other in height                                                                                    |
| each slide of a chord ends at the fret number of its own string                          | the x of the end of each tab slide                                                                                                          |
| a row holds fewer bars where fast notes at two-digit frets need the room                 | row width                                                                                                                                   |
| fitWidths widens a crowded bar and keeps the others even                                 | `fitWidths` only                                                                                                                            |
| draws section letters, texts, repeat counts, slashes, repeat-bar signs and grace slides… | that some texts exist (`A`, `Develop`, `Play 3 times`, the simile glyph, `BU`, `(8)`, `[6]`…). It covers 9 features and checks no position. |

## Tests to write

Write one test for each row. "Bar" is the bar text in the song format (see
`.claude/skills/transcribe-song/SKILL.md`).

| Feature                     | Bar to draw                                               | What to assert                                                                                                   |
| --------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Tie in one voice            | `e5:8 e5~:8`                                              | 1 `.vf-stavetie`, no line on the tab                                                                             |
| Ties of a chord             | `e5+B5:8 e5~+B5~:8`                                       | the upper tie bends up and the lower tie bends down (compare the control point y with the end y in the path `d`) |
| Hammer-on and its letter    | `G5:8 G7h:8`                                              | 1 tab curve, 1 `H` over the tab                                                                                  |
| One letter for a chord      | `G7+B7:8 G5h+B5h:8`                                       | 2 tab curves, exactly 1 `P`                                                                                      |
| Slide on the notation       | `G5:8 G7s:8`                                              | a straight path between the 2 noteheads, with no `.vf-stavetie`                                                  |
| Slide on the tab            | the same bar, `notation={false}`                          | the line starts after the first number and ends before the second                                                |
| RP once for a chord         | `G5+B5:8 G7S+B7S:8`                                       | exactly 1 `RP` text                                                                                              |
| Slide in, off, up           | `G7/:4 G7>:4 G7<:8`                                       | 3 short lines on the tab and 3 on the notation. The `<` line rises and the `>` line falls.                       |
| Grace slur, one note        | `B(5)7:16`                                                | 1 slur, curved below the heads                                                                                   |
| Grace slur, chord           | `e(4)5+G(5)6:16`                                          | 1 grace note with 2 heads, and the slur over its top head                                                        |
| Grace slide                 | `G(4s)6:16`                                               | a straight line from the grace head to the main head on both staves, and no slur                                 |
| Bend arrow                  | `G7b:8 G7r:8`                                             | the VexFlow bend path, and the text `full`                                                                       |
| Bend in steps               | `G9:4 G9~b:4 G9r:8`                                       | the tab texts `9`, `(11)`, `(9)`, `BU`, `BD`. The notation shows 3 heads at 3 heights (E, F♯, E).                |
| Tied note printed again     | `G6:8 G6~=:8`                                             | the tab text `[6]`                                                                                               |
| Vibrato length              | `B12v:8 B12~v:8`                                          | 1 wavy path over the tab, as wide as both notes. With notation on, 1 more over the notation, above the tie.      |
| Staccato and accent         | `e5.:8 e5a:8`                                             | with notation on: the marks on the notation only. With notation off: the marks on the tab.                       |
| Let ring ends at a rest     | `B5l:8 r:8` then `B5l:16`                                 | 2 separate `let ring` lines                                                                                      |
| Palm mute run               | `E0m:2*8`                                                 | 1 `P.M.` line over all 8 notes                                                                                   |
| Whole-bar rest              | `r:16`                                                    | the rest is in the middle of the bar, and hangs from the 4th line (key `d/5`)                                    |
| Slashes                     | `/:4*4` and `/:16` then `/~:16`                           | 4 slash heads with no stem; a diamond head; a tie between the 2 diamonds. With notation off: slashes on the tab. |
| Simile bar                  | `e0:16` then `{ "simile": true }`                         | the Bravura glyph U+E500 in bar 2 and no notes                                                                   |
| Spelling from the chord     | chord `C7`, notes `G3:16` in the key of E                 | the head is B♭, not A♯                                                                                           |
| Section, text, repeat count | `{ section: "A", text: "Solo", repeat: "end", times: 3 }` | the boxed `A`, the text, `Play 3 times`                                                                          |
| `tabText`                   | `{ tabText: "w/pick" }`                                   | the text sits between the staves, under the notation                                                             |
| Double and final barlines   | a `section` on bar 2; `barline: "double"`; the last bar   | the barline types (VexFlow writes them as paths: compare the count of vertical lines at the bar end)             |
| Pickup                      | `{ notes: "r:4", pickup: true }` then `e0:16`             | no number over the pickup, `1` over the next bar                                                                 |
| Triplets                    | `e0:4/3*3 e0:4 e0:8` and `e0:8/3*3 e0:8`                  | 1 bracket with `3`, above the notes                                                                              |

## How to build the tests

1. Move the stubs from the `beforeAll` of `score.test.tsx` into `test/score.ts`. The other score tests keep using
   them.
2. Add one helper there:

   ```ts
   /** Draws bars (song format) and gives back the score's container once the skeleton is gone. */
   export async function drawBars(bars: unknown[], { notation = true, key = "C" } = {}): Promise<HTMLElement>
   ```

   It calls `loadSong({ slug: "t", title: "T", artist: "A", bpm: 100, key, parts: [{ name: "Guitar", bars }] })`,
   renders `<Score>`, and waits for `[data-slot=score-skeleton]` to go away.
3. Put the new tests in `src/components/score-drawing.test.tsx`, one `test()` for each row of the table.
4. To find the parts of the drawing:
   - VexFlow puts classes on its groups: `.vf-stavenote`, `.vf-tabnote`, `.vf-stavetie`, `.vf-tuplet`.
   - The lines that the app draws itself (slides, vibrato, slash on the tab) are bare `path` elements in the
     row's SVG. A test can read their `d` attribute: `M x y L x y` is a straight line, `Q` is a curve.
   - The tab and its marks are drawn last in each row, and the whole tab is moved down with
     `transform="translate(0 N)"`. Compare positions inside the same group, or add N.

## Known traps

- In a bun test, `expect(domNodes).toEqual([...])` never returns: it deep-compares DOM nodes. Compare text, counts
  or numbers.
- Assert a boolean for "the skeleton is gone". A failed `toBe(null)` prints the whole skeleton on each retry and
  never ends.
- The first drawing is made row by row with `setTimeout`. Always wait for the skeleton to go before you query.
- Keep each test under about 1 s. The whole suite runs in about 7 s now.

## Done when

- Each row of the table has its own test, and `bun test` passes.
- You broke each feature on purpose once (for example, remove `tie.setDirection` in the chord-tie code), and only
  its own test failed. Undo the break after.
- `bun node_modules/typescript/bin/tsc --noEmit -p .` and `bun node_modules/eslint/bin/eslint.js src` are clean.

Time: about 1 hour for the helper and the first 5 tests, then about 5 minutes for each further test.
