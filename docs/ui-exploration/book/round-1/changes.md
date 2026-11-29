# Book design, round 1: changes

Commit `f80d0ec` on `feat/ui-book`.

## What changed on screen

- At 384 to 420px, the running head fits. The guitar and the moon stand on the page margins, and their round boxes reach past the margins. At 390px, Songs ends at x=336 and the toggle box starts at x=344, so they do not overlap. The links are 44px tall.
- From 48rem up, the name "THX Guitar Practice" shows in the running head on every page, the home page too.
- Home: the four parts show as a 2 x 2 contents list under a hairline. Each part has an italic line under it. The underline on hover stays.
- Volume and Click: the slider opens on a small leaf above its button. At 1440px, Click stays at x=512 when the pointer is on Volume (see `hover-volume-*.png`). Tooltips do not show while a slider is open.
- Score above the transport: the fade is 3.5rem, and most of it is in its upper half. A system that the rule cuts is near to clear.
- Dark playhead: the fill opacity is 0.32 (it was 0.2), so the band is visible.
- Form and popover labels (Root, Quality, Key, Tempo, Playback speed) are italic text at 15px. The wordmark is the only small-caps text.
- Chord finder: Play and Clear are faded ink with a dotted edge when they cannot act. Each has a word under it ("Play", "Clear"). The large "?" is gone, so the italic line tells what to do.
- Chords: the finger colours are dulled toward the ink. Each colour has 5.5:1 or more against its white number. The frame of a segmented table is a light hairline, the same as its inner rules.
- Song index: the hover wash stops at the ends of the hairlines. A pressed row shows a stronger wash.
- Scales: the note list sits on the baseline of the title.
- Phone: no extra space between the systems of a score, and less padding under the transport.
- Touch screens: the wash of the last tap does not stay on transport buttons, rows, cards and segments.
- Reduced motion: during playback, the score scrolls to the next system without smooth motion (`src/components/score.tsx`). This is the only change to a shared file. The paper design looks the same.

## Addressed

| Judge                     | Issue                                                                          | Fix                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| opus P1, sonnet P1        | Nav overlaps the theme toggle at 390px                                         | Icons stand on the margins, links have no gap, 44px-tall links, 8px before the toggle |
| sonnet P1                 | Wordmark shows on some pages only                                              | Wordmark shows on every page from 48rem up. The phone shows the guitar only           |
| sonnet P1 (part)          | Phone song: large gap between systems, tall transport                          | No gap between systems, transport padding-bottom 20px (was 24px)                      |
| opus P2                   | Volume slider pushes Click 96px                                                | Slider moves out of the flow, onto a leaf above its button                            |
| opus P2                   | Smooth auto-scroll ignores reduced motion                                      | `behavior` is `"auto"` when `prefers-reduced-motion: reduce` matches                  |
| opus P2                   | Score cut at the transport rule                                                | `--fade: 3.5rem` with an eased gradient                                               |
| sonnet P2                 | Home: empty, plain links, uneven wrap at 390                                   | 2 x 2 contents grid with italic captions, at all widths                               |
| sonnet P2, opus P3        | Finder: disabled Play is a heavy disc, Clear is faint, "?" reads as decoration | Dotted faded-ink buttons with a word under each. "?" hidden                           |
| sonnet P2                 | Root grid border heavy, finger colours too saturated                           | Table frame uses `--rule`. Finger inks are dulled toward the ink                      |
| sonnet P2 (part), opus P3 | Song rows: wash past the rules, no pressed state                               | Row has no side margin or padding. `:active` uses `--wash-strong`                     |
| opus P3                   | Dark playhead too faint                                                        | `fill-opacity` 0.32                                                                   |
| opus P3                   | Scales note list floats above the title baseline                               | Title row `align-items: baseline`                                                     |
| opus P3                   | Tracked uppercase labels read as generic eyebrows                              | Labels are italic, 15px, weight 400                                                   |
| sonnet P3 (part)          | Hover is not gated for touch                                                   | On `(hover: none)`, the wash of the last tap does not stay                            |

## Declined

| Judge            | Issue                                                              | Reason                                                                                                                                                                                                                                                                                                                                       |
| ---------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet P1        | Seek bar short and off-centre at 1440. Controls uneven around Play | Measured: the seek row is x=400–1040 and its track is x=452–988. Both centres are x=720, the same as Play (696–744). The seek row ends at the same x as the button row (400 and 1040). The row already uses `1fr auto 1fr`. A 1312px seek bar would put a second rule under the transport hairline. The design intent is a centred transport |
| sonnet P1 (part) | Fit 2 bars per system at 390px                                     | Bars per row come from the shared score engine (`BAR_MIN`). A change there changes the paper design too. A bar of 16th notes at about 165px would let notes run past the staff                                                                                                                                                               |
| sonnet P1 (part) | Fold chevron: add aria-label and a tooltip                         | The button already has `aria-label="All player controls"` and `aria-expanded`. It shows only below 48rem, on touch screens, where tooltips do not show. A visible word under it would hit the button row 12px below                                                                                                                          |
| sonnet P2 (part) | Songs list: truncate the source, label "2 parts"                   | The credit column already ends with an ellipsis from 40rem up. "2 parts" is a label in itself                                                                                                                                                                                                                                                |
| sonnet P3 (part) | No press feedback on most controls                                 | The shared Button already scales to 0.97 on `:active`, with a `scale` transition that the theme times at 120ms                                                                                                                                                                                                                               |
| sonnet P3        | Tab numerals small, P.M. line crowds the tab                       | Tab numerals are 13px (above the 12px asked for). The P.M. line position comes from the shared VexFlow layout, not from the theme                                                                                                                                                                                                            |
