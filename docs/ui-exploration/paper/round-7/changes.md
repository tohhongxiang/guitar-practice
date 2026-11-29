# Round 7: paper

Commit `047d410` on `feat/ui-paper`.

## What visibly changed

- Chords: the index finger is plum (`#6a3d7c` light, `#8e5eaa` dark). Blue now means only the spot ink: hover, focus and the note that plays.
- Transport: the guitar channel is captioned "Guitar". It is an on/off toggle like "Click", with the same marker stroke when it sounds. The hover slip still sets the level.
- Transport: the tools and Play stand on equal steps. The gap from a tool to Play is the gap between two tools, at every width.
- Seek bar: the played part is a heavy rule in full ink. The part still to play is a thinner, solid rule in the second ink (6.1:1). The notehead thumb has a ring of paper.
- Song player, light mode: the focus ring of the play stamp is ink, 4px out, so it no longer merges with the stamp's blue ring.
- Finder: "Play" and "Clear" are typed under the two buttons, as under the transport tools.
- Scales: the speed tool is gone. The tempo slider is the one tempo control. "root" is a small caption centred under its letter.
- Home: no arrow after the contents entries. On a phone the neck is cut to frets 3 to 10, so the scale box is about twice as large.
- Songs index: bpm, bars, parts in fixed columns on the title line (one row height). The phone line uses the same order.

Interaction shots: `play-focus-light.png` (keyboard focus on Play) and `guitar-muted-light.png` (Guitar off).

## Addressed

| Judge  | Pri | Issue                                                           | Change                                                                                                    |
| ------ | --- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| opus   | P2  | Finger 1 is almost the spot blue                                | `--finger-1` plum in both modes, 8.2:1 and 4.7:1 against the white numeral                                |
| opus   | P2  | "Volume" caption on a mute button with a different on/off model | Caption "Guitar", `aria-pressed` = audible, marker stroke when on, accessible name is the channel         |
| opus   | P2  | Finder buttons have no captions                                 | "Play" and "Clear" printed under them (paper CSS, `content: "…" / ""`), row has a foot for the words      |
| opus   | P2  | Two tempo controls on scales                                    | Speed tool removed from the scales transport (component change, not a CSS hide)                           |
| opus   | P3  | Light-mode play focus hard to see                               | Ink outline, 4px offset, light mode only                                                                  |
| opus   | P3  | Home board is a thumbnail at 390                                | Neck cut to frets 3 to 10 under 48rem, fret numbers kept and larger                                       |
| opus   | P3  | Trailing arrow on every home link                               | Arrow removed, hover ink and underline kept                                                               |
| opus   | P3  | Songs meta order changes with width                             | bpm, bars, parts at every width                                                                           |
| sonnet | P2  | Weak progress track and thumb                                   | Solid second-ink track, full-ink played rule, notehead with a paper ring                                  |
| sonnet | P2  | Tools unevenly spaced around Play                               | Equal steps at every width. Labels were already 0.9375rem on desktop, larger than the 0.8125rem asked for |
| sonnet | P2  | Ragged meta column on the songs index                           | Fixed third column for parts on the title line, so every row has one height                               |
| sonnet | P2  | "root" caption floats at body size                              | 12px caption centred under the root letter                                                                |

## Declined

| Judge  | Pri | Issue                                     | Reason                                                                                                                                              |
| ------ | --- | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| sonnet | P3  | Home hides the wordmark                   | Only the wordmark text is absent. The mark stays in place. The home title is the same words at full size, so a second copy in the head adds nothing |
| sonnet | P3  | Song dark 390: second staff fades heavily | The 4.5rem fade is deliberate: chord names whose staff is cut off fade with it. A 24px fade would cut noteheads with a hard edge                    |
| sonnet | P3  | Add a shared `:focus-visible` rule        | It exists already: `html[data-design="paper"] :focus-visible` in section 2 gives every control a 2px ring                                           |
| sonnet | P3  | Finder 390 empty state leaves space below | The result box keeps its size so the page does not jump when a chord appears. The new captions take some of the space                               |

## Shared files

- `src/app/songs/[slug]/controls.tsx`: a transport volume button (one with a caption) is a channel toggle. Its name is the channel ("Guitar", "Click", "Guitar: Kita") and `aria-pressed` is true while it sounds. The tooltip still says Mute or Unmute.
- `src/app/songs/[slug]/player.tsx`, `src/app/scales/page.tsx`: caption "Guitar" in place of "Volume". The scales page drops the speed menu.
- Tests: `src/app/scales/page.test.tsx`, `src/app/songs/[slug]/player.test.tsx` use the new names and the tempo slider.
- Effect on book: the guitar button reads "Guitar" and shows the book's own pressed style while it sounds, the same as its "Click". The book scales transport has no speed tool. Layout is otherwise the same.
