Score: 8.6/10

## Summary

A committed, distinctive design. The crumpled-paper ground, hand-drawn titles, typewriter body, marker-yellow selection and ballpoint-blue play stamp form one system across all six pages and both modes. The song player is clear and legible. The remaining flaws are small: off-palette finger colours on chord diagrams, a thin phone score viewport, a faded lower system, and inconsistent header branding on the home page. Review is from the round-9 screenshots and theme.css header only. Hover, focus and reduced-motion states were not probed live.

## Strengths

- Strong character: four named marks with one job each, no gradients, glows or emoji. Not generic.
- Song player: playhead highlight, chord names in the hand font, P.M. bracket and tab are well aligned. The play stamp is the one saturated blue element.
- Dark mode keeps the idea (gold replaces marker and spot) with readable contrast.
- Phone layout holds: nav, score, scrub bar and tool row all fit at 390px with a visible "Hide tools" control.
- Consistent page rhythm: double-rule header, hand title, typewriter subtitle, hairline dividers.

## Issues

| Priority | Area                                  | Problem                                                                                                                                                               | Fix                                                                                                                                                                                             |
| -------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P2       | /songs/[slug] at 390 (light and dark) | The score gets about 380px of height. The second system is cut and faded, so the player shows little music on a phone.                                                | Reduce the footprint of the bottom bar. Collapse the tool row by default after first play, or shrink the title block (put bpm and bars on one line, truncate the YouTube link text to "Video"). |
| P2       | /songs/[slug] at 1440 (light)         | The lower system (bars 6-10) renders in a lighter grey than the first row. It reads as faded or disabled, not as upcoming music.                                      | Limit the fade to the last 24px of the scroll viewport, or lift the opacity floor to about 0.75 so notes keep 4.5:1 contrast.                                                                   |
| P2       | /chords                               | Finger dots use purple, orange, red and green. They are the only multi-hue element and sit outside the ink/marker/ballpoint palette.                                  | Re-tone the four to desaturated pen inks (for example #22449c, #8a5a1c, #8f2d2d, #2f5d46) or encode fingers by number only with one ink.                                                        |
| P3       | / (home)                              | The brand name is missing from the header, while every other page shows "THX Guitar Practice". The H1 repeats it, so the header looks different from the other pages. | Show the brand in the header on home too, or hide it on all pages above 1024px.                                                                                                                 |
| P3       | Player controls                       | Control labels (Restart, Guitar, Click, Loop) are about 13px mono with a 2px marker underline. Hit areas look tight on phone.                                         | Make each control at least 44x44px, with a 13px minimum label. Confirm with a live check of `min-height` on the transport buttons.                                                              |
| P3       | Scrub bar                             | The thumb is a dark blob at 0:00 with low shape definition on the paper.                                                                                              | Give it a 2px paper-coloured ring, or use the ballpoint spot colour for the thumb, so it ties to the play stamp.                                                                                |
| P3       | /finder dark                          | Play and Clear use dashed circles with low-contrast labels. They are easy to miss as the main actions on the page.                                                    | Raise the dashed border to --rule-strong and make the labels --ink.                                                                                                                             |
