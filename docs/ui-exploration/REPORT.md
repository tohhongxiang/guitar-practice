# UI exploration: paper and book

This report shows how the two candidate designs of the app changed over 10 review rounds. In each round, two AI judges scored a design out of 10 and listed issues, and an implementer agent fixed the issues.

## Result

| Design | Start (Opus / Sonnet) | End (Opus / Sonnet) | Implementation passes | Issues fixed |
| ------ | --------------------- | ------------------- | --------------------- | ------------ |
| Paper  | 7.8 / 8.3             | 8.8 / 8.6           | 8                     | 107          |
| Book   | 7.6 / 8.2             | 8.6 / 8.6           | 8                     | 92           |

- Neither design reached the target of 9/10 from both judges.
- Opus scores rose by 1.0 for both designs. Sonnet scores rose by 0.3 (paper) and 0.4 (book). From round 2, every score was between 7.8 and 8.8, although each round fixed 9 to 18 issues.
- Each round used new judges, so each review found new small issues. At the stop, the open issues were 0 P1 and 1 to 3 P2 per review. Some P2 issues ask again for changes that earlier rounds declined with a reason, for example a shorter fade on the paper score.
- Both designs render correctly in Zen (a real screen capture of the song page).

## Process

1. The work started from commit `0ea54dd` on `feat/ui-exploration`.
2. Each design got its own worktree and branch: `feat/ui-paper` (`../guitar-2-paper`) and `feat/ui-book` (`../guitar-2-book`).
3. A workflow script ran one loop per design, and the two loops ran in parallel. Each round had two steps:
   1. Two judges, one Opus and one Sonnet, scored the screenshots of the current state. Each judge used the skills frontend-design, impeccable, unslop and emil-design-eng, and could take extra screenshots of hover, focus and open states. A judge did not read the earlier reviews.
   2. If either score was below 9, an implementer agent fixed the issues in the worktree. Then it ran lint, typecheck and tests, made a commit and captured new screenshots.
4. Batch 1 (rounds 0 to 5) stopped at a cap of 6 rounds. Both branches were then merged into `feat/ui-exploration`, so that the shared accessibility fixes of each branch applied to both designs. The merged state is round 6.
5. Batch 2 (rounds 6 to 9) stopped at a cap of 4 rounds.
6. Both branches were merged again. One more commit, `ee2d56e`, gives the book design its pressed style on the phone channel buttons, because a shared change of the paper branch had removed it.

In total, the work used 56 agents and about 7.9 million subagent tokens.

Notes:

- The round-5 reviews have no implementation pass. The merge came first, and the round-6 judges reviewed the merged state.
- The screenshots come from headless Edge at 1440 px and 390 px wide, in light and dark mode. The song page is a fixed app shell, so its screenshot shows one screen, not the full song.
- The orchestrator is the workflow script plus a new implementer agent in each round. That agent read the earlier `changes.md` files for context.

## Where things are

- Screenshots, reviews and change notes for each round: `paper/round-N/` and `book/round-N/`.
- Final state of the merged branch: `paper/final/` and `book/final/`.
- Each design's commits: `git log feat/ui-paper` and `git log feat/ui-book`.

## Paper

### Scores per round

```mermaid
xychart-beta
  title "Paper: judge scores"
  x-axis "Round" [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
  y-axis "Score" 7 --> 10
  line [7.8, 8.2, 8.2, 7.8, 8.8, 8.2, 8.4, 8.4, 8.6, 8.8]
  line [8.3, 7.7, 8.3, 8.6, 8.6, 8.6, 8.6, 8.7, 8.3, 8.6]
```

| Round | Opus | Sonnet | Commit after the review                   | Issues fixed | Issues declined |
| ----- | ---- | ------ | ----------------------------------------- | ------------ | --------------- |
| 0     | 7.8  | 8.3    | `74b65ed`                                 | 15           | 6               |
| 1     | 8.2  | 7.7    | `3773d06`                                 | 18           | 6               |
| 2     | 8.2  | 8.3    | `12d3e21`                                 | 16           | 6               |
| 3     | 7.8  | 8.6    | `8d3e8d0`                                 | 14           | 6               |
| 4     | 8.8  | 8.6    | `09b7786`                                 | 11           | 4               |
| 5     | 8.2  | 8.6    | no pass: end of batch 1, then merge       | -            | -               |
| 6     | 8.4  | 8.6    | `047d410`                                 | 12           | 4               |
| 7     | 8.4  | 8.7    | `c6a8e77`                                 | 12           | 4               |
| 8     | 8.6  | 8.3    | `295b762`                                 | 9            | 3               |
| 9     | 8.8  | 8.6    | no pass: end of batch 2, then final merge | -            | -               |

### Before and after

Left: round 0 (the start). Right: the final merged branch.

| Round 0                                                                                                                                           | Final                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="paper/round-0/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="420" alt="paper round-0 songs_asu-no-yozora-shoukaihan-light-1440"> | <img src="paper/final/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="420" alt="paper final songs_asu-no-yozora-shoukaihan-light-1440"> |
| <img src="paper/round-0/songs_asu-no-yozora-shoukaihan-dark-1440.jpg" width="420" alt="paper round-0 songs_asu-no-yozora-shoukaihan-dark-1440">   | <img src="paper/final/songs_asu-no-yozora-shoukaihan-dark-1440.jpg" width="420" alt="paper final songs_asu-no-yozora-shoukaihan-dark-1440">   |
| <img src="paper/round-0/home-light-1440.jpg" width="420" alt="paper round-0 home-light-1440">                                                     | <img src="paper/final/home-light-1440.jpg" width="420" alt="paper final home-light-1440">                                                     |
| <img src="paper/round-0/home-dark-1440.jpg" width="420" alt="paper round-0 home-dark-1440">                                                       | <img src="paper/final/home-dark-1440.jpg" width="420" alt="paper final home-dark-1440">                                                       |
| <img src="paper/round-0/chords-light-1440.jpg" width="420" alt="paper round-0 chords-light-1440">                                                 | <img src="paper/final/chords-light-1440.jpg" width="420" alt="paper final chords-light-1440">                                                 |
| <img src="paper/round-0/scales-light-1440.jpg" width="420" alt="paper round-0 scales-light-1440">                                                 | <img src="paper/final/scales-light-1440.jpg" width="420" alt="paper final scales-light-1440">                                                 |
| <img src="paper/round-0/finder-light-1440.jpg" width="420" alt="paper round-0 finder-light-1440">                                                 | <img src="paper/final/finder-light-1440.jpg" width="420" alt="paper final finder-light-1440">                                                 |
| <img src="paper/round-0/songs-light-1440.jpg" width="420" alt="paper round-0 songs-light-1440">                                                   | <img src="paper/final/songs-light-1440.jpg" width="420" alt="paper final songs-light-1440">                                                   |

Phone (390 px wide), song page and home page, light and dark:

| Round 0                                                                                                                                         | Final                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="paper/round-0/songs_asu-no-yozora-shoukaihan-light-390.jpg" width="200" alt="paper round-0 songs_asu-no-yozora-shoukaihan-light-390"> | <img src="paper/final/songs_asu-no-yozora-shoukaihan-light-390.jpg" width="200" alt="paper final songs_asu-no-yozora-shoukaihan-light-390"> |
| <img src="paper/round-0/songs_asu-no-yozora-shoukaihan-dark-390.jpg" width="200" alt="paper round-0 songs_asu-no-yozora-shoukaihan-dark-390">   | <img src="paper/final/songs_asu-no-yozora-shoukaihan-dark-390.jpg" width="200" alt="paper final songs_asu-no-yozora-shoukaihan-dark-390">   |
| <img src="paper/round-0/home-light-390.jpg" width="200" alt="paper round-0 home-light-390">                                                     | <img src="paper/final/home-light-390.jpg" width="200" alt="paper final home-light-390">                                                     |

### Round by round

Each round: the judges score the state in `paper/round-N/`, then the implementer changes the code. Its screenshots go in `round-N+1/`.

#### Round 0: Opus 7.8, Sonnet 8.3

<img src="paper/round-0/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="paper round-0 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="paper/round-0/home-light-1440.jpg" width="360" alt="paper round-0 home-light-1440">

Reviews: [Opus](paper/round-0/review-opus.md), [Sonnet](paper/round-0/review-sonnet.md).

<details><summary>opus (7.8/10, 11 issues)</summary>

Paper has a real character. It is not a template with a cream background. The four marks each have one job: the hand for titles, the typewriter for small text, the marker pen for selection, the pencil for counts. The design keeps these jobs on every page, in both modes, and the dark navy-and-gold version is a real second edition, not an inverted copy. The song player reads like a printed score with a stamp for Play. The defects are in states and edges, not in the concept. The speed popover touches the Play stamp. A phone select cuts off its longest option. A focused slider thumb only changes from one dark ink to another. The disabled Play stamp turns muddy lilac or olive. Hovering Volume pushes Click 96px to the side. Reduced motion does not stop the drawer or the popovers. Fix these and the design reaches 9. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-0/review-opus.md. Probe screenshots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-paper-opus-r0/

</details>

<details><summary>sonnet (8.3/10, 10 issues)</summary>

Paper has a real character: hand face for titles, typewriter for small text, marker-pen selected state, ballpoint-blue spot colour. The song player and scales pages look like a printed songbook, and dark mode keeps the same marks. Flaws: empty home page that repeats the nav, a wide dead gap in the songs list, small labels and a tight 390px nav, hover not gated for touch, and a playhead that changes form between modes. Full review is in C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-0/review-sonnet.md. Not checked in a live browser: hover and keyboard states.

</details>

**What changed next** (commit `74b65ed`): Only src/designs/paper/theme.css changed, so the book design is not affected. Song player: a focused slider thumb now has a blue ring. The speed slip sits centred over its button, 6px clear of Play. The volume slider opens on a slip above its button, so Click no longer moves. A disabled Play or Clear in the finder is a blank stamp with a dashed outline, not a faded one. The home page is now a contents page: four columns, each with a name and a typed line. The songs list shows the credit under the title at the width of the index. On a phone, every page title starts at y 77, nav links are 44px high and there is more space between score systems. Every hover rule needs a mouse ((hover: hover)), and reduced motion also stops the drawer and popovers from sliding. Lint, typecheck and tests (87 pass) are green. Round-1 screenshots, probe images and changes.md are in docs/ui-exploration/paper/round-1/.

<details><summary>Declined (6)</summary>

| Issue                                                                              | Reason                                                                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| opus P3: rename 'Search songs' to 'Songs' and write 'Mute guitar' in sentence case | The text lives in shared components (song-search.tsx, controls.tsx). Changing it would change the book design and cause merge conflicts. 'Guitar' is a part name from the song data, so it keeps its case. The drawer opens on a search field, so 'Search songs' is accurate. |
| sonnet P3: use one playhead form in both modes                                     | Conflicts with the stated intent in theme.css: gold mixed into navy turns olive, so in dark mode the gold stays a line around a pale wash.                                                                                                                                    |
| sonnet P3: the fold chevron needs a label, and Play needs more space at 390        | The chevron already has aria-label 'All player controls' and aria-expanded. The controls next to Play already have 16px gaps.                                                                                                                                                 |
| sonnet P3: the chord quality label is too small                                    | It is already --type-sm (15px). On a phone it already sits on the baseline of the chord name.                                                                                                                                                                                 |
| sonnet P3: drop either the '?' glyph or the sentence in the empty finder           | The pencilled '?' on a ruled line is the design's worksheet blank, named in theme.css. The disabled-stamp part of this issue is fixed.                                                                                                                                        |
| sonnet P3: add a scale(0.97) press to buttons                                      | Already there: the button base has active:scale-[0.97] and Play has active:scale-95. The key-grid cells are boxes in one ruled table, and a shrinking cell would break the table's rules.                                                                                     |

</details>

#### Round 1: Opus 8.2, Sonnet 7.7

<img src="paper/round-1/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="paper round-1 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="paper/round-1/home-light-1440.jpg" width="360" alt="paper round-1 home-light-1440">

Reviews: [Opus](paper/round-1/review-opus.md), [Sonnet](paper/round-1/review-sonnet.md). Changes that made this state: [changes.md](paper/round-1/changes.md).

<details><summary>opus (8.2/10, 11 issues)</summary>

Paper has a real character. The app looks like a hand-written songbook: Excalifont for titles, Courier Prime for small text, a yellow marker for the selected state, blue ballpoint ink for actions and a pencil for counts. The double rule of the running head shows again, turned over, on the transport. Dark mode (navy paper, ivory ink, gold marker) is its own design, not an inverted copy of light mode. The song player is good: the marker playhead, the score fading under the transport, and the captioned tools all work in both modes. Focus rings are clear and hover styles are mouse-only. The issues left are small but visible. The transport captions almost touch at 1440. On a phone, the chord finder shows only about 3.4 frets. On the finder, the note list under a 96px chord name is too small. The home neck is a scale with no visible name. The songs index uses only the left 70% of a wide screen. No issue is structural, and one focused round of fixes would bring this to about 9. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-1/review-opus.md. Probe screenshots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-paper-opus-r1/.

</details>

<details><summary>sonnet (7.7/10, 8 issues)</summary>

Paper has real character (hand titles, typewriter text, marker-yellow selection, ballpoint blue) and is coherent in both modes. Flaws: dead areas on wide screens (songs, chords, home), a small low-weight song player bar, weak idle/disabled states, and some mobile crowding. Based on screenshots and a read of theme.css; no extra interaction probes were run.

</details>

**What changed next** (commit `3773d06`): The song and scales playbars are larger from 48rem up. The tools are 44px with 15px captions and 32px gaps, so "Restart" and "Volume" read as two words. The seek bar is a 4px rule with an 18x14 notehead, and the volume and speed slips open above the playbar rules, clear of the seek bar. The chord finder shows its notes in the hand, has a ruled blank close under the buttons and shows about 4.5 frets on a phone. The home neck has a pencilled caption that names the scale and a wider plate at 80rem. The songs index is centred with equal number columns and phone separators, and the chords diagrams now spread across the row. Other changes are the drawer marker alignment, the phone fold-button caption ("Less"/"More"), nav spacing and two reduced-motion fixes. These are the score jump in score.tsx, the only shared edit (book song page checked: identical to round-0), and no press scale.

<details><summary>Declined (6)</summary>

| Issue                                                    | Reason                                                                                                                                                                                                                    |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P2: show the brand in the header on /             | This conflicts with the stated intent in theme.css. The title page has the name as its title, so the running head shows only the mark. The name would show twice on one screen.                                           |
| sonnet P2: home hero min-height 70vh                     | The larger plate now fills the screen. A shorter box would only move the empty space to the bottom.                                                                                                                       |
| sonnet P2: finder idle vs disabled look alike            | The two states already differ. In the round-1 screenshot both buttons are disabled because no notes are placed. With notes placed, Play is a filled stamp and Clear has a solid ring (see the finder-notes-*.png probes). |
| sonnet P2: phone chord names at the far edges of the bar | The score places each chord name over its beat. Moving a name would put it over the wrong note.                                                                                                                           |
| sonnet P3: wrap the nav icon to its own row below 360px  | Under 384px the links already use 12px type and no gap, so the row stays on one line. A second row would push every page down. I did not check widths below 360px.                                                        |
| sonnet P3: add a shared button:active scale(0.97)        | The button component already gives every button this scale (active:scale-[0.97]), and Play has active:scale-95. Only the reduced-motion override was missing, and that is now added.                                      |

</details>

#### Round 2: Opus 8.2, Sonnet 8.3

<img src="paper/round-2/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="paper round-2 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="paper/round-2/home-light-1440.jpg" width="360" alt="paper round-2 home-light-1440">

Reviews: [Opus](paper/round-2/review-opus.md), [Sonnet](paper/round-2/review-sonnet.md). Changes that made this state: [changes.md](paper/round-2/changes.md).

<details><summary>opus (8.2/10, 10 issues)</summary>

Paper has a real character. It is one hand-written songbook sheet: Excalifont for titles and chord names, Courier Prime for every small word, a marker pen for "selected", and ballpoint blue for "play". The four marks keep their jobs on all six pages. The song player is calm and easy to read. The light-mode playhead (a yellow marker band, multiplied over the notes, with the playing note in blue ink) is the best detail in the app. Hover, press, focus and reduced motion all work, and a hover style shows only for a mouse. The flaws that are left are specific and visible. In dark mode the spot colour and the marker are the same gold, so a focus ring on a selected item disappears into the marker. The volume slip has no label and floats over the score, away from its button. On a phone the finder board has no string names, and the speed slip breaks the 16px gutter. The note list of a scale gets two different treatments: small type on /scales, the hand on /finder. Smaller items: duplicate tempo, a short seek bar, and a hover bridge that covers the seek bar. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-2/review-opus.md. Probe screenshots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-paper-opus-r2/

</details>

<details><summary>sonnet (8.3/10, 9 issues)</summary>

Paper has a real character (hand face, typewriter face, marker-yellow selection, ballpoint-blue spot) that holds in light and dark. The flaws are at 390px (cramped nav, truncated song subtitle, tiny player labels, floating Less button) and a few weak desktop spots (home has no clear entry, small bunched song controls). Based on screenshots and CSS; live states were not probed. Full review is in docs/ui-exploration/paper/round-2/review-sonnet.md.

</details>

**What changed next** (commit `12d3e21`): In dark mode the focus ring is now a light ballpoint blue (#9fb6f2), so a focused selected box no longer looks the same as the gold marker. The Volume and Click slips show their word and level ("Volume 100%"). A dashed line ties each slip to its button, and the hover bridge is only as wide as the button. At 1440 the playbar middle column is 52rem: the seek bar is about 770px, and the two tool groups stand at its ends. On a phone the nav says "Finder" and its links have more space, the credit wraps, captions are 12px, the fold button is a quiet "Less ⌄" text toggle, the speed slip keeps the 16px margins, and the finder board has a sticky column of typed string names. Note names use one style (the hand at 22px) on /scales and /finder, home shows its contents as 2x2 entries with pencilled arrows, the "5fr" label is clear of the barre, and the dark finger inks are 15% less saturated.

<details><summary>Declined (6)</summary>

| Issue                                                                 | Reason                                                                                                                                                                                                     |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| opus P3: remove duplicate bpm from song meta line                     | The tempo is one text node in shared player.tsx. For songs with tempo changes the meta shows a range (64-89 bpm), but the pencilled mark shows only the first tempo, so hiding the meta loses information. |
| sonnet P2: wordmark on home and an 'Open a song' button               | Conflicts with the stated intent (the title page has the name as its title, declined in round 2). The contents already have a Songs entry, which now has an arrow.                                         |
| sonnet P2: restructure song playbar (restart/play left of seek bar)   | The layout is in shared player.tsx and the book design uses it. The 52rem middle column already spreads the tools to the ends of the seek bar.                                                             |
| sonnet P2: show about 7 frets at 390 with smaller cells               | With 7 frets in 340px, notes are about 15px across, which is under touch-target size. Round 2 removed the zoom for this reason.                                                                            |
| sonnet P2: finder dark dashed circles read as disabled                | They are disabled: no note is placed in that screenshot. With notes placed, Play is a filled stamp and Clear has a solid ring (m-finder-*.png).                                                            |
| sonnet P3: songs list parts column not fixed; wash and arrow on hover | The parts column is already a fixed 6rem and bpm/bars line up. In this design a link's hover is ballpoint ink on its name, and a wash marks a control.                                                     |

</details>

#### Round 3: Opus 7.8, Sonnet 8.6

<img src="paper/round-3/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="paper round-3 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="paper/round-3/home-light-1440.jpg" width="360" alt="paper round-3 home-light-1440">

Reviews: [Opus](paper/round-3/review-opus.md), [Sonnet](paper/round-3/review-sonnet.md). Changes that made this state: [changes.md](paper/round-3/changes.md).

<details><summary>opus (7.8/10, 11 issues)</summary>

Paper is a real design with its own character, not a template. The hand (Excalifont) for titles and chord names, the typewriter for small text, the yellow marker for "selected" and the ballpoint blue for "play" make one songbook language. Each mark keeps its one job on all six pages. Light and dark are both finished: the navy sheet with the gold marker and the light-blue focus ring is as good as the cream sheet. At 1440 the song player is calm and clear. The seek bar is long, the tools stand at its ends, and the playhead reads at once in both modes. The score stays under 8 because of the phone song player, the most-used screen on the most-used device. Its volume slip has a stray "Volume" caption that hangs out of the slip. The slip also sits 5px from the screen edge, over the seek row. The other issues are small: tooltips that repeat the visible caption, a speed slip with no tie to its button, chord names left alone at the bottom edge of the score, and small text and edge cuts on the phone finder. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-3/review-opus.md

</details>

<details><summary>sonnet (8.6/10, 7 issues)</summary>

Paper has a real, consistent songbook character (hand titles, typewriter body, marker-yellow selection, ballpoint spot colour, crumpled texture) in both modes. Mobile targets, hover gating and reduced motion are handled. Remaining flaws are layout efficiency on the song player and scales pages, small mobile labels, and some thin empty states.

</details>

**What changed next** (commit `8d3e8d0`): The phone volume slip no longer shows the stray "Volume" word. Like the speed slip, it now spans the sheet between the 16px margins (x 16 to 374). On the phone, the playbar captions are set closer and the tool row is inset 4px, so "Restart" and "Notes" stay inside the margins, and "Less" is in full ink. At 1440, a tooltip that repeats its caption (Restart, Loop when off, Notes) is hidden. The speed slip has a dashed line down to its button. The song score fades its last 72px, so chord names with no staff under them fade out, and the focus ring shows at full colour at once. Home contents now run from the neck's "0" to its last fret and end with a closing rule. The phone finder fades its fret numbers at the edge with string names at weight 400, the phone scales systems sit 56px closer, the phone song index puts the numbers in soft ink, and a pressed song row shows its name in blue. All changes are in src/designs/paper/theme.css only. Lint, typecheck and 87 tests pass.

<details><summary>Declined (6)</summary>

| Issue                                                        | Reason                                                                                                                                                                                             |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P2: song 1440 tool groups far from the play stamp     | Sonnet asked for this spread in round 3 and opus praised it. The groups line up with the ends of the 770px seek bar. A 40rem cap would bring back the short seek bar that opus flagged in round 2. |
| sonnet P2: make Less a 44px target                           | It is 40px high, the design's --target for every phone control. Its colour changed to full ink.                                                                                                    |
| sonnet P3: chords name gap and uneven diagram spacing        | The diagrams are already on one 269px grid. Each SVG keeps a fixed fret-label slot. The gap is that empty slot of an open shape.                                                                   |
| sonnet P3: brand in the home running head                    | Declined in rounds 2 and 3 for the stated intent: on the title page, the name is the title.                                                                                                        |
| sonnet P3: finder disabled stamps solid border and hint line | A dashed pencil line means 'cannot act' across the whole design (theme.css section 5). The empty state already says 'Place at least two notes to name a chord.'                                    |
| opus P3: speed shown as 1x, 1 and 1.00x                      | The readout is speed.toFixed(2) in shared controls.tsx. Changing it also changes the book design, which is being edited in parallel, and CSS cannot change the number.                             |

</details>

#### Round 4: Opus 8.8, Sonnet 8.6

<img src="paper/round-4/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="paper round-4 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="paper/round-4/home-light-1440.jpg" width="360" alt="paper round-4 home-light-1440">

Reviews: [Opus](paper/round-4/review-opus.md), [Sonnet](paper/round-4/review-sonnet.md). Changes that made this state: [changes.md](paper/round-4/changes.md).

<details><summary>opus (8.8/10, 3 issues)</summary>

The paper design has a real character. It is one sheet of a hand-written songbook: the hand (Excalifont) for titles and chord names, the typewriter (Courier Prime) for every small word and number, a marker-pen stroke for "selected", ballpoint blue for "plays now" and for focus, and a pencil for counts and empty states. The rules are kept on every page in both modes. The dark mode is a navy stock with ivory ink and a gold paint marker, not an inverted light mode. Interaction states are complete. The focus ring is visible in both modes (light blue in dark mode, so it does not merge with the gold marker). Hover is gated to a mouse. Reduced motion is handled for the drawer, the slips, the press scale and the score scroll. The popovers fade and do not grow. The remaining problems are small. One is a real defect on the most-used screen: the captions under the transport buttons hang into the bottom padding. On a desktop they end about 7px above the window edge. On an iPhone with a home indicator they go into the safe area. The other issues are polish: an off-centre hover box on the chord diagrams, and a tall blank band between two systems of the score on a phone. Review file: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-4/review-opus.md. Probe screenshots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-paper-opus-r4/

</details>

<details><summary>sonnet (8.6/10, 7 issues)</summary>

Paper has a real character: a ruled hand-written songbook, one marker-yellow selected state, one ballpoint-blue spot, and texture that scrolls with the page. Type roles are consistent in both modes and widths. What is left is polish: the desktop playbar spreads too wide, the song list column width differs from other pages, and a few details have low contrast or ambiguous labels.

</details>

**What changed next** (commit `09b7786`): The playbar captions now have a clear foot: 40px from 48rem, and on a phone the larger of 32px or the safe area + 24px. At 1440 the tool row is 36rem wide and centred under the 52rem seek bar, and the unplayed part of the seek line is darker. On hover a chord diagram turns ballpoint blue (gold in dark mode) in place of the off-centre wash. On the phone the next score system is 16px higher. The songs index has two number columns, with "2 parts" on the credit line and a chevron on hover or focus. The finder has a typed hint and clearer inlay dots in dark mode. The phone fold toggle reads "Hide tools" / "Show tools", the dark playhead wash is stronger, and on home the line under an entry name turns to full ink on hover. All changes are in src/designs/paper/theme.css. Lint, typecheck and tests pass. Round-5 screenshots and C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-5/changes.md are written.

<details><summary>Declined (4)</summary>

| Issue                                                     | Reason                                                                                                                                                                                                                                                                                 |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P2: songs index 960px column vs full page width    | Design intent: the index is a reading column in the middle of the sheet, like the contents of the title page. At full width the bpm column would be about 1000px from the titles. The running head keeps the full width on every page, so the page frame does not move between routes. |
| sonnet P3: home card hover background var(--wash)         | Conflicts with the design (and opus this round): 'this leads somewhere' is ballpoint ink, not a wash. The whole entry now reacts in ink instead.                                                                                                                                       |
| sonnet P3: chords sidebar position sticky                 | From 48rem the sidebar is already its own scroll column (md:overflow-y-auto, the chords scroll in main). The legend and count do not scroll away with the chords.                                                                                                                      |
| sonnet P3: fill the dark playhead with gold at 0.35 alpha | Gold mixed into navy turns olive (stated in the theme.css --playhead comment). A stronger ivory wash fills the band instead.                                                                                                                                                           |

</details>

#### Round 5: Opus 8.2, Sonnet 8.6

<img src="paper/round-5/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="paper round-5 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="paper/round-5/home-light-1440.jpg" width="360" alt="paper round-5 home-light-1440">

Reviews: [Opus](paper/round-5/review-opus.md), [Sonnet](paper/round-5/review-sonnet.md). Changes that made this state: [changes.md](paper/round-5/changes.md).

<details><summary>opus (8.2/10, 9 issues)</summary>

Paper is a strong, coherent design with a real character. It is a hand-written songbook: Excalifont titles and chord names, Courier Prime for every small word, a yellow marker for "selected", and a blue ballpoint (gold on navy) for "acts or plays". The concept holds on all six pages and in both modes. The navy dark mode is a real design, not an inversion. The remaining flaws are concentrated on the phone song player: the seek track is about 128 px wide with the tools open and about 70 px folded, and the bottom fade greys out the next system. Accessibility naming is also wrong: the visible transport captions do not appear in their aria-labels. A few template tells (the "→" on home entries, meta strings joined with middle dots) and small state inconsistencies remain: a wash-disc hover, and a clipped focus outline in the select. None of them is structural, but together they keep the design out of the 9 band. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-5/review-opus.md. Probe screenshots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-paper-opus-r5/.

</details>

<details><summary>sonnet (8.6/10, 7 issues)</summary>

Paper has a real, specific character (hand, typewriter, marker pen, ballpoint blue; gold on navy in dark mode). The system is consistent and accessible. Remaining flaws are small: playbar label consistency, small typewriter text on phones, dead space on the finder, and a few alignment details. Popover visuals were not checked (probe selector missed it).

</details>

**Stopped:** no pass: end of batch 1, then merge.

#### Round 6: Opus 8.4, Sonnet 8.6

<img src="paper/round-6/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="paper round-6 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="paper/round-6/home-light-1440.jpg" width="360" alt="paper round-6 home-light-1440">

Reviews: [Opus](paper/round-6/review-opus.md), [Sonnet](paper/round-6/review-sonnet.md). Changes that made this state: [changes.md](paper/round-6/changes.md).

<details><summary>opus (8.4/10, 8 issues)</summary>

Paper is a finished design with a real character. It reads as one hand-written songbook: Excalifont for titles and chord names, Courier Prime for every small word, a yellow marker for the selected state and ballpoint blue as the one spot ink. The system holds on every page in both modes and at both widths. The song player is calm and legible, and its playhead, palm-mute marks, fade into the playbar, folded phone transport and slips with dashed leader lines all belong to the paper world. Focus rings, reduced motion and the select and popover states are handled. The remaining flaws are small but visible. On the chords page the index-finger ink is almost the spot blue, so blue means four things. In the transport the "Volume" caption sits on a mute toggle whose on/off model differs from the "Click" channel beside it. The finder buttons have no captions. The scales page has two tempo controls for one tempo. A few phone and consistency details are left. None of these is structural. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-6/review-opus.md

</details>

<details><summary>sonnet (8.6/10, 8 issues)</summary>

Paper has real character (stationery texture, handwritten display face over typewriter body, highlighter marker, ballpoint play button) and is consistent across pages and modes. Remaining flaws are polish: weak progress track, small and unevenly spaced playbar labels, ragged songs-index meta columns, a floating "root" caption on scales, and sparse focus/reduced-motion coverage. I did not run live hover or playback probes.

</details>

**What changed next** (commit `047d410`): The index finger on chord diagrams is plum now, so blue only marks hover, focus and the note that plays. In the transport, the guitar button is captioned "Guitar" and works as an on/off toggle with a marker stroke, the same as Click. The tools sit at equal steps around Play, and the seek bar is a solid ink rule with a paper-ringed notehead. In light mode, Play gets an ink focus ring set further out. The finder prints "Play" and "Clear" under its buttons, and the scales transport drops the speed tool, so the tempo slider is the only tempo control. The home page loses its link arrows, and on a phone the neck is cut to frets 3-10. On the songs index, bpm, bars and parts sit in fixed columns, in the same order at every width.

<details><summary>Declined (4)</summary>

| Issue                                                | Reason                                                                                                                                         |
| ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P3: home hides the masthead wordmark          | Only the wordmark text is hidden and the mark stays in place. The home title shows the same words at full size, so a second copy adds nothing. |
| sonnet P3: dark 390 second staff fades heavily       | The 4.5rem fade is deliberate, so chord names over a cut-off staff fade with it. A 24px fade would cut the noteheads with a hard edge.         |
| sonnet P3: add a shared :focus-visible rule          | This rule exists already: html[data-design="paper"] :focus-visible in section 2 of theme.css gives every control a 2px ring.                   |
| sonnet P3: finder 390 empty state leaves blank space | The result box keeps its size so the page does not jump when a chord appears. The new captions take up some of the space.                      |

</details>

#### Round 7: Opus 8.4, Sonnet 8.7

<img src="paper/round-7/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="paper round-7 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="paper/round-7/home-light-1440.jpg" width="360" alt="paper round-7 home-light-1440">

Reviews: [Opus](paper/round-7/review-opus.md), [Sonnet](paper/round-7/review-sonnet.md). Changes that made this state: [changes.md](paper/round-7/changes.md).

<details><summary>opus (8.4/10, 7 issues)</summary>

Paper is a finished design with a real character. It reads as a hand-written songbook: Excalifont titles and chord names, Courier Prime for every small word, a yellow marker for the one selected state, and a blue ballpoint for the play stamp, the note that plays and hover. The rules for these marks hold on every page and in both modes. The dark mode is a navy sheet with gold in place of the marker and the spot ink, and it is as complete as the light mode. The song player is calm and legible, with details that only this product would have: the notehead thumb, the marker stroke under active channels and the dotted leader to the volume slip. The flaws that remain are on the phone playbar and in small player details, not in the system. The folded phone seek bar is about 70px long. On a phone, Guitar and Click look like toggles, but a tap opens an unlabelled slider slip. A stub of the played rule shows at 0:00. During playback, a chord row with no staff floats over the transport. The "root" caption crosses the phone gutter. The speed value has three formats. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-7/review-opus.md. Probe shots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-paper-opus-r7/

</details>

<details><summary>sonnet (8.7/10, 7 issues)</summary>

A distinctive, well-engineered design: a crumpled songbook sheet, a hand face for titles, a typewriter face for controls, a marker-yellow selected state and a single ballpoint spot colour. Contrast, focus, hover gating and reduced motion are handled. The remaining flaws are small: the desktop player controls float on a narrower axis than the score, the songs index uses a narrower column than the header, the nav targets are small on a phone, and the home page has no clear first action.

</details>

**What changed next** (commit `c6a8e77`): On desktop, the seek bar now runs from margin to margin with the times at its two ends, and the tools stay centred under it. On a song with parts, the parts button stands at the start of the tool row. On a phone, the folded playbar drops the "Show tools" word, so the seek bar grows from about 70px to about 142px. Guitar and Click on a phone are no longer marked as toggles: their names are "Guitar volume" and "Click volume", they keep the marker stroke through data-audible, and the slip shows "Click 0%". Smaller fixes: no rule stub at 0:00, one speed format ("1×", "0.25×"), an ink focus ring on the light-mode tools, a clear 2.25rem foot over the playbar, "root" inside the margin, a full-width songs index with a dash for one-part songs, "Finder" in the nav at all widths, ruled underlines on the home links and 14px tab numbers. Lint, typecheck and tests pass. Round 8 screenshots and changes.md are in docs/ui-exploration/paper/round-8. On the book design the speed now reads "1×", and on a touch screen Guitar and Click no longer show the book's pressed style. Book can add [data-audible="true"] to its pressed selector to keep that look.

<details><summary>Declined (4)</summary>

| Issue                                                                               | Reason                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P2: nav touch targets are 28px on a phone                                    | The links are already 44px high (min-height 2.75rem under 48rem). The judge measured the marker stroke, which covers only 70% of the link on purpose.                                                                                                                     |
| sonnet P2: put Songs first or give it the marker on home, add 'Continue: last song' | The marker is reserved for the one selected state in this design. A CSS reorder would break the focus order, and the order comes from the shared PAGES list that the nav and book also use. 'Continue' is a new feature, not a style fix. Link styling was added instead. |
| sonnet P3: finder 390 fretboard clipped, empty state leaves space                   | The board already has a right-edge fade and a 'more frets' note. The empty state keeps its size so the page does not jump when a chord appears.                                                                                                                           |
| sonnet P3: lighten dark-mode purple and green finger fills                          | A lighter fill drops the white finger number below 4.5:1 (#a07ac9 is about 3.3:1). The number is the information, and the legend names each colour.                                                                                                                       |

</details>

#### Round 8: Opus 8.6, Sonnet 8.3

<img src="paper/round-8/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="paper round-8 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="paper/round-8/home-light-1440.jpg" width="360" alt="paper round-8 home-light-1440">

Reviews: [Opus](paper/round-8/review-opus.md), [Sonnet](paper/round-8/review-sonnet.md). Changes that made this state: [changes.md](paper/round-8/changes.md).

<details><summary>opus (8.6/10, 4 issues)</summary>

Paper has a real character that belongs only to this product. It is a hand-written songbook, with four marks that each have one job: the hand, the typewriter, the marker pen and the pencil. Blue ballpoint ink is the one spot colour. The design applies these rules with discipline on all six pages, in both modes and at both widths. The song player is calm and legible. The playhead is a marker stroke in light mode and a gold-ruled band in dark mode. The seek bar runs from margin to margin. Keyboard focus is visible on every control, and each tool shows its tooltip on focus. Reduced motion keeps only colour fades. The problems that remain are small and local: the pencil count in the filtered chords sidebar breaks onto two lines, one channel name is lowercase, a light-mode nav link under the pointer does not change visibly, and the phone speed presets fill their boxes from edge to edge. Review file: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-8/review-opus.md. Probe shots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-paper-opus-r8/. Not checked: real touch hardware, Firefox/Zen rendering (the probes used Edge only), and screen-reader output beyond the accessible names.

</details>

<details><summary>sonnet (8.3/10, 8 issues)</summary>

Paper has a real, consistent songbook character. The song player is calm and legible in both modes. Remaining flaws are small: chord names over the score are small, the songs list has a faint dash column, the dark finder fretboard is dim, and the phone transport is tight. I did not probe hover, focus or reduced-motion states live.

</details>

**What changed next** (commit `295b762`): Chord names over the staff are now 18px in full ink (they were 16px). The phone playbar tools are real 44px targets: --target was 2.5rem, so they were 40px. The chords count stays on one line, and "Clear filters" wraps under it, flush with the count. A light-mode nav link under the pointer gets a ruled underline. The phone speed presets are 13px and sit in the middle of their boxes. In dark mode the strings and frets are 72% ink, so the inlay dots no longer match the grid. Phone chord rows sit closer, the parts column has no dash, and the Click channel has one spelling in the song and scales players. Lint, typecheck and 88 tests pass. Round-9 screenshots and changes.md are in C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-9/. Not done: I did not load the four design skills, and I did not take a book screenshot. The only shared-file change is the "Click" label text, which changes no layout.

<details><summary>Declined (3)</summary>

| Issue                                                                             | Reason                                                                                                                                                                                                 |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| sonnet P3: second system fades near the bottom of the song player                 | The fade marks the page edge under the playbar and covers only the last 6rem. A shorter fade brings back the stray chord names over the rule that round 8 fixed for opus.                              |
| sonnet P3: 'Hide tools' reads as a link; add aria-expanded and a rotating chevron | The button already has aria-expanded, and its chevron already points down when open and up when folded. A rotation adds motion to a control that players tap often.                                    |
| sonnet P3: brand text absent in the header on Home only                           | This conflicts with the stated design intent: the title page carries the name as its large title, and a book does not repeat its title in the running head of its title page (theme.css rule comment). |

</details>

#### Round 9: Opus 8.8, Sonnet 8.6

<img src="paper/round-9/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="paper round-9 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="paper/round-9/home-light-1440.jpg" width="360" alt="paper round-9 home-light-1440">

Reviews: [Opus](paper/round-9/review-opus.md), [Sonnet](paper/round-9/review-sonnet.md). Changes that made this state: [changes.md](paper/round-9/changes.md).

<details><summary>opus (8.8/10, 5 issues)</summary>

Score 8.8/10. Review written to C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/paper/round-9/review-opus.md. Probe shots are in C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-paper-opus-r9/.

Paper is a finished design with a real point of view: a hand-written songbook. Excalifont sets titles and chord names, Courier Prime sets every small word, a yellow marker shows the one selected state, and ballpoint blue marks the play stamp, the played note and focus. Dark mode is a navy sheet with gold and gets the same care. Every page uses the same marks for the same jobs.

The states are complete: hover, focus-visible, pressed, disabled, open slips with a dashed leader to their tool, an empty search, and a finder result. Motion uses one custom ease-out at 120ms and 220ms, and reduced motion is handled per component.

One functional flaw is left on the most-used screen: the phone seek bar is about 128px wide out of 358px. The other issues are small consistency details on the phone.

</details>

<details><summary>sonnet (8.6/10, 7 issues)</summary>

A committed, distinctive design with one coherent system across pages and modes. Remaining flaws are small: thin phone score area, a faded lower system, off-palette finger colours, inconsistent home header, tight control targets. Based on screenshots and the theme header only; live hover, focus and reduced-motion states were not probed.

</details>

**Stopped:** no pass: end of batch 2, then final merge.

## Book

### Scores per round

```mermaid
xychart-beta
  title "Book: judge scores"
  x-axis "Round" [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
  y-axis "Score" 7 --> 10
  line [7.6, 7.8, 8.1, 8.6, 8.3, 8.4, 8.5, 8.4, 8.5, 8.6]
  line [8.2, 8.3, 8.4, 8.5, 8.4, 8.6, 8.6, 8.6, 8.6, 8.6]
```

| Round | Opus | Sonnet | Commit after the review                   | Issues fixed | Issues declined |
| ----- | ---- | ------ | ----------------------------------------- | ------------ | --------------- |
| 0     | 7.6  | 8.2    | `f80d0ec`                                 | 14           | 6               |
| 1     | 7.8  | 8.3    | `99a846d`                                 | 15           | 5               |
| 2     | 8.1  | 8.4    | `06e6950`                                 | 12           | 5               |
| 3     | 8.6  | 8.5    | `7b3049e`                                 | 9            | 6               |
| 4     | 8.3  | 8.4    | `7f639b1`                                 | 10           | 8               |
| 5     | 8.4  | 8.6    | no pass: end of batch 1, then merge       | -            | -               |
| 6     | 8.5  | 8.6    | `4cb7cf0`                                 | 9            | 4               |
| 7     | 8.4  | 8.6    | `37a4c31`                                 | 12           | 5               |
| 8     | 8.5  | 8.6    | `e0df0a9`                                 | 11           | 6               |
| 9     | 8.6  | 8.6    | no pass: end of batch 2, then final merge | -            | -               |

### Before and after

Left: round 0 (the start). Right: the final merged branch.

| Round 0                                                                                                                                         | Final                                                                                                                                       |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="book/round-0/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="420" alt="book round-0 songs_asu-no-yozora-shoukaihan-light-1440"> | <img src="book/final/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="420" alt="book final songs_asu-no-yozora-shoukaihan-light-1440"> |
| <img src="book/round-0/songs_asu-no-yozora-shoukaihan-dark-1440.jpg" width="420" alt="book round-0 songs_asu-no-yozora-shoukaihan-dark-1440">   | <img src="book/final/songs_asu-no-yozora-shoukaihan-dark-1440.jpg" width="420" alt="book final songs_asu-no-yozora-shoukaihan-dark-1440">   |
| <img src="book/round-0/home-light-1440.jpg" width="420" alt="book round-0 home-light-1440">                                                     | <img src="book/final/home-light-1440.jpg" width="420" alt="book final home-light-1440">                                                     |
| <img src="book/round-0/home-dark-1440.jpg" width="420" alt="book round-0 home-dark-1440">                                                       | <img src="book/final/home-dark-1440.jpg" width="420" alt="book final home-dark-1440">                                                       |
| <img src="book/round-0/chords-light-1440.jpg" width="420" alt="book round-0 chords-light-1440">                                                 | <img src="book/final/chords-light-1440.jpg" width="420" alt="book final chords-light-1440">                                                 |
| <img src="book/round-0/scales-light-1440.jpg" width="420" alt="book round-0 scales-light-1440">                                                 | <img src="book/final/scales-light-1440.jpg" width="420" alt="book final scales-light-1440">                                                 |
| <img src="book/round-0/finder-light-1440.jpg" width="420" alt="book round-0 finder-light-1440">                                                 | <img src="book/final/finder-light-1440.jpg" width="420" alt="book final finder-light-1440">                                                 |
| <img src="book/round-0/songs-light-1440.jpg" width="420" alt="book round-0 songs-light-1440">                                                   | <img src="book/final/songs-light-1440.jpg" width="420" alt="book final songs-light-1440">                                                   |

Phone (390 px wide), song page and home page, light and dark:

| Round 0                                                                                                                                       | Final                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| <img src="book/round-0/songs_asu-no-yozora-shoukaihan-light-390.jpg" width="200" alt="book round-0 songs_asu-no-yozora-shoukaihan-light-390"> | <img src="book/final/songs_asu-no-yozora-shoukaihan-light-390.jpg" width="200" alt="book final songs_asu-no-yozora-shoukaihan-light-390"> |
| <img src="book/round-0/songs_asu-no-yozora-shoukaihan-dark-390.jpg" width="200" alt="book round-0 songs_asu-no-yozora-shoukaihan-dark-390">   | <img src="book/final/songs_asu-no-yozora-shoukaihan-dark-390.jpg" width="200" alt="book final songs_asu-no-yozora-shoukaihan-dark-390">   |
| <img src="book/round-0/home-light-390.jpg" width="200" alt="book round-0 home-light-390">                                                     | <img src="book/final/home-light-390.jpg" width="200" alt="book final home-light-390">                                                     |

### Round by round

Each round: the judges score the state in `book/round-N/`, then the implementer changes the code. Its screenshots go in `round-N+1/`.

#### Round 0: Opus 7.6, Sonnet 8.2

<img src="book/round-0/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="book round-0 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="book/round-0/home-light-1440.jpg" width="360" alt="book round-0 home-light-1440">

Reviews: [Opus](book/round-0/review-opus.md), [Sonnet](book/round-0/review-sonnet.md).

<details><summary>opus (7.6/10, 9 issues)</summary>

The Book design has a real concept, and the app applies it with discipline. The design uses one serif (Literata) and ink on e-ink paper. A marker-pen stroke is the only selected state and is also the playhead. Rubric red is the second ink. Both modes share one structure, and the dark mode is a designed night page. The song player is calm and legible, and the score is the strongest element. Some flaws are visible in a normal session. At 390px the theme toggle overlaps the Songs link. Moving the pointer over Volume pushes the Click button 96px to the side. The score is sliced at the transport rule. Smooth auto-scroll during playback ignores reduced motion. The rest are small precision items. The paper colour is close to the common cream + serif + hairline look, but the highlighter, the rubric and the engraving details make the design its own. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-0/review-opus.md

</details>

<details><summary>sonnet (8.2/10, 9 issues)</summary>

A real character: one serif (Literata), warm paper, hairline rules, a marker-pen highlight for selected and the playhead, and rubric red used only for meaning. It reads as a printed edition, not an AI template. Remaining flaws are consistency (brand mark, home page), the desktop player layout, mobile density and a few state and contrast details. Judged from the round-0 screenshots and a read of theme.css; no live hover or focus capture was done.

</details>

**What changed next** (commit `f80d0ec`): At 390px the running head now fits with no overlap: Songs ends at x=336 and the toggle starts at x=344. From 48rem up, the wordmark shows on every page. On the home page the four parts are now a 2x2 contents list, each with an italic caption. The volume and click sliders now open on a small leaf above their button, so the transport no longer jumps (Click stays at x=512). The score fades out before the transport rule, the dark playhead is stronger, form labels are italic instead of tracked capitals, and the finger colours are dulled toward the ink. In the chord finder, Play and Clear show as dotted faded-ink buttons with a caption under each, and the "?" is gone. Song rows wash only to the ends of their rules. During playback, auto-scroll now follows reduced motion. That one-line change in score.tsx is the only shared-file edit, and the paper design screenshot is unchanged.

<details><summary>Declined (6)</summary>

| Issue                                                                         | Reason                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P1: seek bar short and off-centre at 1440, controls uneven around Play | Wrong when measured. The seek row is x=400-1040 and its track is x=452-988. Both centres are x=720, which is also the centre of Play (696-744). The seek row ends at the same x as the button row. The row already uses 1fr auto 1fr. A full-width seek bar would put a second rule under the transport hairline, against the centred transport of the design. |
| sonnet P1 (part): fit 2 bars per system at 390px                              | Bars per row come from the shared score engine (BAR_MIN), so a change there also changes the paper design. A bar of 16th notes at about 165px would let notes run past the staff.                                                                                                                                                                              |
| sonnet P1 (part): fold chevron needs aria-label and tooltip                   | The button already has aria-label and aria-expanded. It shows only below 48rem, on touch screens, where tooltips do not show. A caption under it would collide with the button row 12px below.                                                                                                                                                                 |
| sonnet P2 (part): truncate songs source column, label '2 parts'               | The credit column already ends with an ellipsis from 40rem up. '2 parts' is a label in itself.                                                                                                                                                                                                                                                                 |
| sonnet P3 (part): add scale(0.97) press feedback                              | The shared Button already scales to 0.97 on :active, with a scale transition that the theme times at 120ms.                                                                                                                                                                                                                                                    |
| sonnet P3: tab numerals too small, P.M. crowds the tab staff                  | Tab numerals are already 13px, above the 12px the judge asked for. The P.M. line position comes from the shared VexFlow layout, not from the theme.                                                                                                                                                                                                            |

</details>

#### Round 1: Opus 7.8, Sonnet 8.3

<img src="book/round-1/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="book round-1 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="book/round-1/home-light-1440.jpg" width="360" alt="book round-1 home-light-1440">

Reviews: [Opus](book/round-1/review-opus.md), [Sonnet](book/round-1/review-sonnet.md). Changes that made this state: [changes.md](book/round-1/changes.md).

<details><summary>opus (7.8/10, 11 issues)</summary>

The Book design has a real point of view, and it carries that view through every page. One face (Literata), hairline rules, ink and paper, a rubric red for the sounding note and the root, and a highlighter stroke as the only "selected" state. The song player reads as engraved sheet music and is the strongest screen. Dark mode keeps the same structure and stays legible. The score stays under 8 because of visible flaws, most of them on the screens people use most. During playback, the chord names of the next system show above the transport rule with no staff under them. The volume leaf covers the elapsed time and the seek thumb. The chord finder puts its result about 125px below its controls, and on a phone it shows only frets 0 to 3. A few states stack two treatments or break the flat-print rule: the play disc grows on hover, and a listbox item shows a grey wash and the highlighter together. None of these flaws is structural. Each one has a small, local fix. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-1/review-opus.md

</details>

<details><summary>sonnet (8.3/10, 7 issues)</summary>

Distinct, coherent printed-edition design with real character; song player is clear. Flaws: small faint labels, weak dark-mode chord finder, crowded 390px top bar and playbar, muddy dark highlight. Full review in review-sonnet.md.

</details>

**What changed next** (commit `99a846d`): During playback, the score now fades over its last 6rem and the last 24px above the rule are clear, so the next system's chord names show at about 20% ink. The volume leaf opens above the seek row. The transport words are 13px in ink-2, and the speed button reads "Speed 1×". The chord finder has no frame, its result starts just under Play and Clear, and at 390px it shows frets 0 to 5. The dark highlight and playhead are brighter, the home plate has a caption and no inlays under its notes, and select items, the phone nav, the play button and song rows each lost a double or crowded treatment. Only src/designs/book/theme.css changed. Lint, typecheck and 87 tests pass.

<details><summary>Declined (5)</summary>

| Issue                                                                         | Reason                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| opus P2 (part): change score.tsx so the rule always falls between two systems | Needs a change in the shared src/components/score.tsx, which the paper design edits in parallel. The stronger scoped fade fixes the visible defect.                                                    |
| opus P3 (part): song row wash 8px past the rules via negative margin          | Round 1 made the wash stop at the ends of the rules because a judge asked for it. The 8px text inset is applied, and the wash keeps its edges.                                                         |
| sonnet P2 (part): visible title on the fold chevron                           | The button already has aria-label and aria-expanded. It shows only below 48rem on touch screens, where a title tooltip does not show. Declined in round 1 for the same reason.                         |
| sonnet P2 (part): solid --ink inlay dots on the dark finder                   | Inlays are marks on the wood. Solid ink dots would look like placed notes, which are the only solid marks on the board.                                                                                |
| sonnet P3: songs list column headers and highlight stroke on row hover        | The design intent keeps the highlighter for the selected state only, and hover uses the wash. Each number already carries its unit (parts, bpm, bars), so a header row adds chrome and no information. |

</details>

#### Round 2: Opus 8.1, Sonnet 8.4

<img src="book/round-2/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="book round-2 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="book/round-2/home-light-1440.jpg" width="360" alt="book round-2 home-light-1440">

Reviews: [Opus](book/round-2/review-opus.md), [Sonnet](book/round-2/review-sonnet.md). Changes that made this state: [changes.md](book/round-2/changes.md).

<details><summary>opus (8.1/10, 9 issues)</summary>

The book design has a real character. It is a printed music edition on an e-reader. It uses one serif (Literata with optical sizes), hairline rules, one marker stroke for "selected" and for the playhead, and rubric red for the note that plays. It is consistent across all six pages and both modes. Round 2 fixed the large problems: the fade under the transport, the volume leaf on desktop, the finder layout and the transport captions. These now work. The flaws that are left are small but visible. The phone volume popover breaks: a stray "Volume" caption crosses its edge, and it sits outside the page margin. In dark mode, the note that plays is the weakest mark in the playhead band (2.97:1). At 390px, the notes on the low E string of the home plate touch the fret numbers. There are some state and label inconsistencies. No problem is structural. Fix these and the design is at 9. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-2/review-opus.md

</details>

<details><summary>sonnet (8.4/10, 8 issues)</summary>

Coherent, characterful printed-edition design: one serif, flat paper, hairline rules, marker-stroke highlight, rubric only for root and playing note. Song player is clean; focus rings, hover:none and reduced motion are handled. Remaining flaws are polish: faint finder buttons in dark, low-contrast playing note in dark, multi-hue finger dots, empty space on home and finder at 1440, ungated hover rules. Full review at C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-2/review-sonnet.md

</details>

**What changed next** (commit `06e6950`): In dark mode, the playing note now uses a lighter rubric (#f2b4a2) and the playhead is fainter (opacity 0.26). The note is now 5.1:1 on the band, and the line under Notes has the same olive hue as the nav mark. On a phone, the volume popover opens 16px from the screen edge and sits above the seek row, with no stray "Volume" word. On the home plate, the fret numbers sit clear of the notes. The finder's Play and Clear are now 56px, and when they cannot act their dotted edge is 2px, so it shows on the dark paper. Tooltips that repeat a caption are hidden. Every book hover rule is inside @media (hover: hover), and the old hover:none reset block is deleted. Popovers only fade under reduced motion, and the running-head focus ring is full ink. One shared file changed: in controls.tsx, the time left now uses a true minus sign, and the mute buttons are named "Volume: Mute Guitar" and "Click: Unmute metronome". The tests were updated to match. A paper screenshot shows the paper song page looks the same.

<details><summary>Declined (5)</summary>

| Issue                                                             | Reason                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P3: four finger colours                                    | The colour and the number together identify the finger in the dots and the legend. Round 1 already dulled the hues. Solid, ring and half fills would clash with marks that already have a meaning here: solid = placed note, ring = scale note.                                                                |
| sonnet P3: home H1 repeats the brand, index in a 512px column     | The home page is the book's title page, and a title page repeats the name in the running head. The index matches the plate width, so the page keeps one measure. Four columns would be about 110px each, too narrow for the captions.                                                                          |
| sonnet P3 (part): finder visible empty-state rule                 | The result area already keeps its height, so nothing jumps. The italic hint line is the empty state. A rule would add chrome with no information.                                                                                                                                                              |
| sonnet P3: songs list chevron on hover and a closer artist column | The list is a table of contents. The full-width row with a hover wash is the affordance, and the figures stand flush right like page numbers. Each row is its own grid, so a title column sized to its content would not line up across rows. A capped title column saves about 60px and cuts off long titles. |
| sonnet P3: phone fold chevron visible caption                     | Declined in rounds 1 and 2. The button has an aria-label and aria-expanded. A caption under it would hit the button row about 12px below. The button shows only on touch screens, where tooltips do not show.                                                                                                  |

</details>

#### Round 3: Opus 8.6, Sonnet 8.5

<img src="book/round-3/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="book round-3 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="book/round-3/home-light-1440.jpg" width="360" alt="book round-3 home-light-1440">

Reviews: [Opus](book/round-3/review-opus.md), [Sonnet](book/round-3/review-sonnet.md). Changes that made this state: [changes.md](book/round-3/changes.md).

<details><summary>opus (8.6/10, 6 issues)</summary>

The Book design has a real point of view and follows it on every page. It reads as a printed music edition on an e-reader. Literata does every job. Rubric marks only the root and the playing note. One marker stroke is the only "selected" state. Hairlines take the place of boxes. The song player is calm and legible in both modes, keyboard focus is one full-ink ring everywhere, and reduced motion is handled. The problems that are left are small and local. One alignment fault on the song index shows at every width. A bold-on-select weight change makes the scales tables shift by 4px. Three controls look different from page to page (song search, phone pickers, drawer highlight). On a phone, the open transport takes 16% of the screen above one-bar systems. The impeccable detector flags only cream-palette, which is a false positive because the brief asks for e-ink paper. The full review is in C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-3/review-opus.md, and the probe captures are in C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-book-opus-r3/.

</details>

<details><summary>sonnet (8.5/10, 8 issues)</summary>

Coherent, characterful print-edition design (one serif, hairlines, marker-pen highlight, rubric red). Not AI-looking. Remaining flaws are small: dull dark playhead, small playbar labels, weak Play/Clear affordance in the finder, sparse empty states. Live hover and popover states were not probed.

</details>

**What changed next** (commit `7b3049e`): The dark playhead is now a solid amber band. It uses a lighten blend, so all notes stay on top of it, and the playing note is 4.6:1 on it. On desktop, the seek row of the song and scales transports spans the full rule, as wide as the staves. The transport icons are 22px. On a phone, Play folds the song transport, so about two systems show, and the chevron opens it again. This is a small change in the shared player.tsx, with a new test. The paper page looks the same as before. Song index titles and the current title in the drawer now align with the page edge. A song title under the pointer turns rubric and underlined. "Search songs" is a plain word at every width. A chosen segment, version link or speed preset keeps weight 400, so the columns do not move. The phone scales pickers use 15px text. Dark ink-3 is now 5.7:1.

<details><summary>Declined (6)</summary>

| Issue                                                                    | Reason                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P2 (part): playbar labels ~12px ink-3                             | Already 13px (--text-xs) in --ink-2 (6.8:1) on desktop and 12px on a phone.                                                                                                                                                                                                                                                                                                   |
| sonnet P2: phone labels 11px, unlabeled chevron, 44px targets            | Labels are already 12px. The chevron has aria-label and aria-expanded. Each button is 40px wide and its caption is part of the button, so the target is about 40x56px. Eight 44px controls and a 48px Play do not fit the 358px row.                                                                                                                                          |
| sonnet P2: finder dotted Play/Clear read as disabled, hint above buttons | They are disabled while the board is empty. A dotted edge is the design's one sign for 'cannot act'. When a note is placed, Play becomes the solid ink disc and Clear gets a hairline ring. The hint is inside the live result region. If the hint moved above the buttons, the buttons would jump when the first chord name shows. The result area already keeps its height. |
| sonnet P3: home card arrow, less hero padding                            | The card titles already turn rubric with an underline on hover. An arrow adds chrome that a contents page does not print. The title page is centred, so less top padding only moves the empty space.                                                                                                                                                                          |
| sonnet P3: chords sidebar label styles, count numerals                   | The four labels already use one style (italic, ink-2). The count already uses lining tabular numerals.                                                                                                                                                                                                                                                                        |
| sonnet P3: phone nav tight                                               | The four links fill x=46 to x=339 and the theme toggle uses the rest of the 390px row. The links are 40px tall, and the marker is 4px narrower than its link. More gap would push 'Songs' into the toggle.                                                                                                                                                                    |

</details>

#### Round 4: Opus 8.3, Sonnet 8.4

<img src="book/round-4/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="book round-4 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="book/round-4/home-light-1440.jpg" width="360" alt="book round-4 home-light-1440">

Reviews: [Opus](book/round-4/review-opus.md), [Sonnet](book/round-4/review-sonnet.md). Changes that made this state: [changes.md](book/round-4/changes.md).

<details><summary>opus (8.3/10, 10 issues)</summary>

The Book design has a real point of view and carries it through every page. The page reads as a printed music edition on an e-reader: Literata in every role, small caps in the running head, hairline rules, square corners, a marker-pen stroke as the one selected state and the playhead, and rubric red kept to the playing note, the roots and links under the pointer. Light and dark both hold together. Keyboard focus is a clear 2px ink ring. Hover is gated to pointer devices. Contrast tokens are documented and pass. What keeps it below 9 is a small set of visible flaws. The worst is on the most-used screen: during playback, a ghost row of chord names floats in the fade above the transport, with no staff under it. The drawer slides 320px even under reduced motion. The scales picker table has column rules that zigzag from row to row. The rest are nitpicks: the staff starts 8px inside the page margin, the drawer and the index sort songs differently, light-on-dark Literata looks heavier, and some copy uses "Click" in two meanings. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-4/review-opus.md. Probe screenshots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-book-opus-r4/

</details>

<details><summary>sonnet (8.4/10, 9 issues)</summary>

Book has a coherent, non-generic character: one serif, hairline rules, marker-pen highlight as the single selected state, rubric red reserved for roots and the playing note. The 1440 song player is excellent. Remaining flaws are at the edges: phone finder and playbar, a muddy dark-mode playhead, weak dotted Play/Clear affordance, loose wide layouts, and thin motion states. Based on round-4 screenshots and a source check; no live hover or playback probes were run.

</details>

**What changed next** (commit `7f639b1`): During playback, no stray row of chord names floats over the transport rule. The last 60px above the rule are clear, and the fade is shorter. On the song and scales pages, the staves, the first seek time and the word "All songs" now start on the page margin. The scales picker rows have equal-width boxes, so their column rules line up. Light paper is a cooler #efeeea, and dark-mode text is weight 370. Under reduced motion, the songs drawer fades in place and does not slide. Smaller fixes: the tempo mark has equal spacing around "=", the phone speed popover stays inside the margin, and the drawer sorts songs by title. The copy now says "Choose a shape" and "Mute/Unmute click". Lint, typecheck and 88 tests pass. The paper song page is unchanged, and the paper chords page differs only in its subtitle. Screenshots and changes.md are in docs/ui-exploration/book/round-5.

<details><summary>Declined (8)</summary>

| Issue                                                                      | Reason                                                                                                                                                                                                  |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P2: dark playhead is a muddy olive bar (multiply blend)             | Fixed in round 4: a solid amber band with lighten blend, and the playing note is 4.6:1 on it. The review says it read the source and ran no playback probe.                                             |
| sonnet P2: finder Play/Clear dotted buttons look disabled                  | They are disabled until a note is on the board. The dotted edge is the design's one sign for 'cannot act'. With notes placed, Play becomes the solid ink disc. Declined in round 4 for the same reason. |
| sonnet P2: finder at 390 shows frets 0 to 5 only                           | This is deliberate. The board scrolls, and a 'more frets' note says so. Frets 0 to 8 in 358px give cells of about 37px, below the design's 40px touch target.                                           |
| sonnet P2: phone playbar has 11px labels and an unlabeled chevron          | Measured: the labels are 12px. The chevron has aria-label and aria-expanded. A title tooltip does not show on a touch screen.                                                                           |
| sonnet P3: songs list at 1440 has a wide gap and a floating parts column   | The index is a table with right-aligned figure columns, as in a book index. Opus named this layout a strength.                                                                                          |
| sonnet P3: home at 1440 is narrow and top-heavy                            | Declined in round 4: the centred title page has the width of the text measure. A 'recent song' line needs state that the app does not keep.                                                             |
| sonnet P3: chord diagrams at 390 are large, and '5fr' crowds the edge      | The diagrams are tap targets with finger numbers in their dots, and smaller diagrams make the numbers hard to read. '5fr' is at x=33, 17px inside the margin.                                           |
| sonnet P3: no transitions or press scale on nav, segments or round buttons | Already in the shared classes: transition-colors on nav and segments, a sliding highlight (220ms), and active:scale-[0.97] on every button. The review read only theme.css.                             |

</details>

#### Round 5: Opus 8.4, Sonnet 8.6

<img src="book/round-5/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="book round-5 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="book/round-5/home-light-1440.jpg" width="360" alt="book round-5 home-light-1440">

Reviews: [Opus](book/round-5/review-opus.md), [Sonnet](book/round-5/review-sonnet.md). Changes that made this state: [changes.md](book/round-5/changes.md).

<details><summary>opus (8.4/10, 11 issues)</summary>

The Book design is a coherent and specific visual system. It uses one face (Literata), hairline rules, ink, a rubric red and a rough-ended highlighter. The highlighter is the one "selected" state and also the playhead. The song player reads as a printed edition, and its playhead band is legible in both modes. Pages share one running head, margin and control set, and the 390 layouts stack well. Four flaws stop a 9. (1) The fade above the transport hides content that can never scroll clear of it: the scales "Modes" row at rest, and the last system of every song. (2) The slider focus indicator is about 1.3:1. (3) The chord finder board has no keyboard access. (4) Some print details are missing or off: no final barline, straight apostrophes, a thin sharp in the bold note labels. Review file: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-5/review-opus.md. Probe screenshots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-book-opus-r5/.

</details>

<details><summary>sonnet (8.6/10, 8 issues)</summary>

The Book design has a real character: one serif (Literata), a marker-pen highlight as the only selected state and playhead, rubric red for the playing and root note, hairline rules and flat paper. Hierarchy, rhythm and contrast are strong in both modes. Motion is restrained and reduced-motion is handled. Remaining flaws are small: a muddy dark-mode highlight, a thin home page, a weak chord finder on a phone, a clipped scales selector area, and some small-size and affordance details.

</details>

**Stopped:** no pass: end of batch 1, then merge.

#### Round 6: Opus 8.5, Sonnet 8.6

<img src="book/round-6/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="book round-6 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="book/round-6/home-light-1440.jpg" width="360" alt="book round-6 home-light-1440">

Reviews: [Opus](book/round-6/review-opus.md), [Sonnet](book/round-6/review-sonnet.md). Changes that made this state: [changes.md](book/round-6/changes.md).

<details><summary>opus (8.5/10, 5 issues)</summary>

The Book design has a real character. It reads as a printed music edition: one serif (Literata) in every role, hairline rules, square corners, ink and rubric red, and a marker-pen highlighter that is both the one selected state and the playhead. The idea holds on all six pages, in both modes and at 390px. Motion is restrained, hover only applies to fine pointers, and reduced motion is handled. The song player is calm and easy to read, and the playhead highlighter is the best single moment in the app. Visible defects keep it below 9, not a weak concept. (1) The fade above the transport also covers content that cannot scroll clear of it. On /scales at 1440x900 the Modes row is always half faded, and at the end of a song the last tab staff is faded too. (2) There are two collisions: bar numbers inside a system sit on ledger lines and under ties, and the '5fr' label touches the barre. (3) The tempo mark sits 6 to 7px lower than the chord names in its row. Review file: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-6/review-opus.md. Probe screenshots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-book-opus-r6/

</details>

<details><summary>sonnet (8.6/10, 8 issues)</summary>

A confident, coherent e-reader music-edition look with real character (one serif, hairlines, marker highlight, rubric red). Not AI-looking. Remaining flaws are small: content clipped by the scroll fade at rest, an unlabelled chevron on mobile, a truncated finder fretboard, tight meta text, and low-contrast tertiary labels. Based on screenshots and a code check; no live interaction probing.

</details>

**What changed next** (commit `4cb7cf0`): The fade above the transport now follows the scroll (animation-timeline: scroll(self)). A page that cannot scroll, such as /scales at 1440x900, has no fade. The fade slides off in the last 6rem of a scroll, so the last system of a song is clear at the end. Browsers without scroll-driven animations keep the fade and get a 60px spacer at the end. Bar numbers show only at the start of each system, at 12px. "5fr" has clear paper before the barre, and the tempo mark sits on the chord-name line (centres within 1.5px). Modes has its own gap, the phone fold button shows an italic "Less"/"More" before its chevron, the phone songs index puts a middle dot between its numbers, and the chord shapes spread to the rule under each row. Only src/designs/book/theme.css changed, so the paper design is not affected.

<details><summary>Declined (4)</summary>

| Issue                                                                                  | Reason                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P2: finder at 390 is cut at fret 5, and the dotted Play/Clear buttons look weak | Declined in rounds 4 and 5. Frets 0-8 in 358px give cells below the 40px touch target. Play and Clear are disabled until a note is placed, and the dotted edge is the design's one sign for 'cannot act'. With a note placed, Play is the solid ink disc. |
| sonnet P3: darken --ink-3 to #5f5a52                                                   | It already passes AA at 4.9:1. Darker, it comes within 0.7:1 of --ink-2 (6.6:1) and the tertiary level stops reading as tertiary. The bar numbers went to 12px instead.                                                                                   |
| sonnet P3: shared :active scale(0.97) on buttons                                       | Already present: the shared Button scales to 0.97 on :active, and the theme times it at 120ms (round 1).                                                                                                                                                  |
| sonnet P3: home dead space and a 'Latest song' link                                    | Declined in rounds 4 and 5. The title page is centred on purpose. A 'latest song' link needs a shared change to the home page and a notion of 'latest' that the app does not have.                                                                        |

</details>

#### Round 7: Opus 8.4, Sonnet 8.6

<img src="book/round-7/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="book round-7 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="book/round-7/home-light-1440.jpg" width="360" alt="book round-7 home-light-1440">

Reviews: [Opus](book/round-7/review-opus.md), [Sonnet](book/round-7/review-sonnet.md). Changes that made this state: [changes.md](book/round-7/changes.md).

<details><summary>opus (8.4/10, 9 issues)</summary>

The Book design reads as a real music edition. It uses one serif (Literata) with optical sizes, small caps and italic, flat grey paper, hairline rules, an ink-black Play disc, and a highlighter stroke as the one selected state and the playhead. Rubric red marks the note that plays and the root. The idea holds on every page and in both modes. The round-7 fixes are in place: the foot fade slides off at the end, bar numbers show only at the start of each system, and the tempo mark sits on the chord-name line. Four flaws are still visible. In dark mode the playhead hides the staff and tab lines under the playing note. At 390px the song title block touches the score (2px gap), and the transport row breaks the right page margin. When the score scrolls by hand, its top system cuts hard against the running-head rule, with no fade to match the foot. The rest are small state gaps (volume leaf, Play hover, chord feedback) and two layout nits. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-7/review-opus.md. Probe screenshots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-book-opus-r7/

</details>

<details><summary>sonnet (8.6/10, 7 issues)</summary>

Book has a real character: one serif, hairline rules, a marker-pen highlight for selection and playhead, rubric red only for the sounding note and roots. The song player is clean at 1440 and 390. Remaining flaws are polish: faint dotted round buttons in dark, tight 11px transport labels on phone, a score fade that looks like a render fault, and empty lower areas on desktop pages.

</details>

**What changed next** (commit `37a4c31`): In dark mode the playhead is now drawn under the score, so staff lines, tab lines and notes stay visible on the amber band. On the song player, a 24px head fade comes in when you scroll by hand. The foot fade is shorter (24px, with no 15% grey tail), and phones get 26px between the song head and the tempo mark. On a phone the transport is a 7-column grid that keeps to both margins, with Play centred at x=195. The volume leaf now shows its name and value, and Play gets lighter on hover. A clicked chord shape keeps the highlighter. On the chord finder, the hint is an italic lede under the title, and the dark inlays and dotted edges are stronger. The home page running head no longer repeats the title. Only src/designs/book/theme.css changed; lint, typecheck and 88 tests pass. Not checked: Safari, which does not focus a button on click, so the chord mark does not show there. Paper was not re-screenshotted because no shared file changed.

<details><summary>Declined (5)</summary>

| Issue                                                            | Reason                                                                                                                                                                                                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P3: 1440 transport groups uneven around Play              | Measured as even: 144px from Click to Play and 144px from Play to Loop, with 16px between buttons in each group.                                                                                                            |
| sonnet P3: home link arrows or a tighter hero                    | On hover and focus the links already turn rubric and get an underline. A trailing arrow does not belong on a printed contents page. The empty space was declined in rounds 4 and 5.                                         |
| sonnet P3: nav 390 link padding minus 2px plus 8px gaps          | The nav row has no free width. Under 384px the narrow-phone rule already cuts link padding to 4px, so added gaps would wrap the links onto two lines.                                                                       |
| sonnet P2 (part): remove the foot fade and cut with a hairline   | The transport rule is already that hairline. A hard cut brings back the chord names left alone over the rule (opus P2 in rounds 2 and 5). I shortened the fade to 24px instead.                                             |
| opus P3 (part): data-sounding for 1.2s set in a shared component | Done in book CSS with :focus, so no shared file changes and no merge conflict with paper. The mark stays until focus moves instead of lasting 1.2s, and it does not show in Safari, which does not focus a button on click. |

</details>

#### Round 8: Opus 8.5, Sonnet 8.6

<img src="book/round-8/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="book round-8 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="book/round-8/home-light-1440.jpg" width="360" alt="book round-8 home-light-1440">

Reviews: [Opus](book/round-8/review-opus.md), [Sonnet](book/round-8/review-sonnet.md). Changes that made this state: [changes.md](book/round-8/changes.md).

<details><summary>opus (8.5/10, 9 issues)</summary>

The Book design has a real character. It reads as a page of a printed music edition: one serif (Literata) in every role, hairline rules, a marker-pen highlighter as the one "selected" state, and rubric red only for the sounding note, the root and a link under the pointer. The idea holds on all six pages, in both modes, at 1440 and 390. The song player is calm and legible, and the transport, highlighter playhead and score fades work well. The score stops at 8.5 because of state-level flaws on the most-used screen, not the static layout. On the song player, keyboard focus on Volume shows the tooltip and the volume leaf together, and the hidden "Restart" tooltip flashes back as focus leaves it. The speed popover covers the seek row, but the volume leaf was built to keep that row clear. The home title on a phone breaks onto two lines in light mode and one line in dark mode, so the page reflows when the mode changes. The rest is small: grouping on the scales pickers, one alignment on the songs index, crowded phone captions, and a sounding tab digit that does not show as marked in dark mode. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-8/review-opus.md. Probe screenshots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-book-opus-r8/

</details>

<details><summary>sonnet (8.6/10, 8 issues)</summary>

Book has a real, consistent identity (one serif, hairline rules, highlighter stroke as the single selected/playhead state, rubric red only for the playing note and roots). The song player is calm and readable in both modes and at 390px. Remaining flaws are craft details: loose songs index columns, uneven scales picker rhythm, small desktop hit areas, little pressed feedback, faint dark-mode secondary text, and empty space on the chord finder.

</details>

**What changed next** (commit `e0df0a9`): Only src/designs/book/theme.css changed, so the paper design is not affected. On the song player, keyboard focus on Volume now shows only the volume leaf. Tooltips no longer flash as they close. The speed popover leaves the seek row clear, and in both modes the fret number that sounds is underlined in rubric. On the home page at 390 wide, the title sets on two lines in light and dark mode. The scales pickers have 24px after Key and 12px between the scale rows. At 1440 the songs index keeps a 72rem width, and its toolbar sits on the row columns: search and count line up with the titles and credits at x=64 and x=448. The phone transport keeps its first and last tools on the margins, which gives about 14px between captions (was 7px). Other changes: 40px targets on the header links and the credit link, press feedback on transport icons and picker boxes, and a lighter dark-mode --ink-3. Round-9 screenshots and changes.md are in C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-9/. Lint, typecheck and 88 tests pass.

<details><summary>Declined (6)</summary>

| Issue                                                                                                   | Reason                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| opus P3: speed readout format 1.00x vs 1                                                                | controls.tsx is shared with paper, and fixed decimals keep the readout one width while the slider moves                                             |
| opus P3 (alt): move Volume/Click into the fold on narrow phones                                         | Needs a shared component change. The CSS alignment fix already gives about 14px between captions                                                    |
| sonnet P3: home header shows icon only                                                                  | Opus asked in round 8 to remove the duplicate name over the title page                                                                              |
| sonnet P3: finder empty area and dotted buttons                                                         | The dotted edge is the design's sign for a control that cannot act (accepted in round 8). The lede already says what a placeholder would say        |
| sonnet P3: 100px band above the transport on the song page                                              | The band is the score's foot fade. A shorter band brings back stray chord names over the rule (opus P2 in rounds 2 and 5)                           |
| sonnet P2 (part): scale(0.97) on segmented cells; confirm range inputs have a hit area of at least 24px | Scaling a cell breaks the shared hairlines, so cells darken instead and icons sink. I did not measure or change the range-input hit area this round |

</details>

#### Round 9: Opus 8.6, Sonnet 8.6

<img src="book/round-9/songs_asu-no-yozora-shoukaihan-light-1440.jpg" width="360" alt="book round-9 songs_asu-no-yozora-shoukaihan-light-1440"> <img src="book/round-9/home-light-1440.jpg" width="360" alt="book round-9 home-light-1440">

Reviews: [Opus](book/round-9/review-opus.md), [Sonnet](book/round-9/review-sonnet.md). Changes that made this state: [changes.md](book/round-9/changes.md).

<details><summary>opus (8.6/10, 5 issues)</summary>

The Book design has a real, consistent character. It looks like a printed music edition on an e-reader. It uses one serif (Literata) in every role, hairline rules, square print corners, a rubric red for the sounding note and root, and a marker-pen stroke as the one selected state and the playhead. Light and dark modes are both readable, the type scale is disciplined, and the phone layouts stack well. The song player is the strongest screen. Five flaws are still visible, and two are on the song player: the tab-digit knockouts paint paper-coloured boxes through the playhead band, and the underline on a sounding chord stack reads as a fraction bar. In dark mode the marker (khaki) and the playhead (amber) look like two pens. The Search songs trigger gets a tight ink box while the drawer is open. The scales page has two tempo controls. Each one is a one-rule CSS fix. Full review: C:/Users/asdf/Desktop/programming/guitar-2/docs/ui-exploration/book/round-9/review-opus.md. Probe screenshots: C:/Users/asdf/AppData/Local/Temp/claude/9d8cc2fe3b14b1e0/cd22b842-8788-49dd-8d22-0ef4d58fca08/scratchpad/shot/judge-book-opus-r9/

</details>

<details><summary>sonnet (8.6/10, 5 issues)</summary>

A mature, coherent e-reader-edition design with real character: one serif, hairline rules, a marker-pen highlight as the single selected state and playhead, and rubric red reserved for the sounding or root note. Contrast holds in both modes and the song player is calm. Remaining flaws are small: link affordance on the home tiles, an unclear mobile "Less" control, a four-hue finger palette that breaks the two-ink rule, jagged column rules in the scale picker, and an empty lower half of the finder at 390px. I did not run interaction probes (hover, focus, playback); I checked the round-9 screenshots and the theme code.

</details>

**Stopped:** no pass: end of batch 2, then final merge.
