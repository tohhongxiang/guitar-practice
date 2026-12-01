# Handoff: one model for the lines between notes (ties, slurs, slides)

Do `score-drawing-tests.md` first. Its tests must pass before and after this change.

## Goal

Today, 4 code paths draw "a line or a curve from one note to another note". Replace them with one data model and
one draw function per staff. The drawing must not change: a pixel compare of every song must show no difference.

This came from a strict code review (the "thermo-nuclear" review, finding 3):

> There are four separate ways to draw "a line or curve from one note to the next". Use one model,
> `Link = { from: Anchor; to: Anchor; kind: "tie" | "slur" | "slide" }`. Each bar collects its links. One
> `drawStaveLink` and one `drawTabLink` draw them all.

## Where the lines are drawn now

Line numbers are for the working tree of 2026-12-01. Search for the names if they moved.

All of these are in `render()` in `src/components/score-render.ts`, in the loop over the events of a bar. Each one
pushes a closure into `staveLinks` (drawn with the notation, about line 558) or `tabLinks` (drawn with the tab,
about line 585).

| #   | What                       | Song mark      | Notation (`staveLinks`)                                                                                                                                                   | Tab (`tabLinks`)                                                                                                 | Code                                                                                                    |
| --- | -------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1   | Tie                        | `~`            | `StaveTie`. In a chord, the upper notes' ties bend up and the lower notes' ties bend down.                                                                                | none (a tied note is not printed)                                                                                | about 445-456                                                                                           |
| 2   | Hammer-on, pull-off        | `h`            | `StaveTie`                                                                                                                                                                | `TabTie` between `fretEdges`, 2px clear. One `H` or `P` for each chord (`lettered`) goes into `overTab.letters`. | about 445-490                                                                                           |
| 3   | Slide between notes        | `s`, `S`       | a straight line drawn by hand, from 2px after the first head to 2px before the second head                                                                                | `TabSlide` with its text `""` removed, between `fretEdges`                                                       | about 457-478                                                                                           |
| 4   | Release of a bend in steps | `r` after `~b` | `StaveTie`                                                                                                                                                                | none                                                                                                             | condition `n.release && prev.bent`, about 443                                                           |
| 5   | Tied slash                 | `/~`           | `StaveTie` on index 0, from `carry.slash`                                                                                                                                 | none                                                                                                             | about 296-309                                                                                           |
| 6   | Grace slur                 | `(n)`          | `StaveTie` from the `GraceNote` to the main note, from head middle to head middle, through `drawLink`. One grace note: under the heads. A grace chord: over its top note. | `TabTie` over the highest string, from number middle to number middle                                            | about 312-395                                                                                           |
| 7   | Grace slide                | `(ns)`         | one straight line for each sliding grace note                                                                                                                             | one slanted line for each string, 4px up or down                                                                 | about 312-395. The `GraceNoteGroup` is made `GRACE_SLIDE_ROOM` (10px) wider, so that the line has room. |
| 8   | Slide with one free end    | `/`, `>`, `<`  | a short line by the head, drawn in `render()`                                                                                                                             | a short line by the number, drawn in `drawTabMarks` in `score-marks.ts` (about 269-276)                          | 2 places                                                                                                |

These rules also apply:

- **Across rows:** when the first note is on the row before, the stave tie gets `firstNote: null`, and VexFlow
  starts it at the start of the stave. A slide on the notation then starts 20px before the head. A slide on the tab
  starts 20px before the number.
- **Tab ends:** these come from `fretEdges(note, index, chars?)` in `score-marks.ts`. It reads the drawn SVG text,
  because VexFlow measures in a font that the design replaces. A trill prints `5(7)`, so `chars` keeps its second
  fret out from under a curve.
- **Tab spacing:** `LINK_ROOM` (10px) is the clear space before a number that a slide or curve goes to. It feeds
  the `clear[]` spacing check in `render()`.
- **String state:** `carry.strings` (type `Held`) holds, for each string, the anchor that a tie or slide leaves
  from, the fret, and `bent`. A row that is drawn again restores `carry` (`carried`). Keep that contract.

## The model to build

Create `src/components/score-links.ts`, about 150 lines:

```ts
/** One end of a line: a note and the index of its head or number. null: the note is on the row before. */
type End = { note: VexFlow.Note; index: number } | null;

export type Link =
  | {
      kind: "tie" | "slur";
      staff: "stave" | "tab";
      from: End;
      to: NonNullable<End>;
      direction?: 1 | -1;
      middles?: boolean;
    }
  | { kind: "slide"; staff: "stave" | "tab"; from: End; to: NonNullable<End>; up: boolean }
  | { kind: "slide-free"; staff: "stave" | "tab"; at: NonNullable<End>; way: "in" | "off" | "up" };

export function drawLink(ctx: Context, link: Link): void; // dispatches on staff and kind
```

- The event loop in `render()` stops building closures. It pushes `Link` values into `links: Link[]` for the
  bar. The 2 draw points call `for (const l of links) if (l.staff === "stave") drawLink(ctx, l)` (and the same for
  `"tab"`).
- The H/P letter stays in `render()`. It needs the x of the drawn tab curve, so `drawLink` returns the x range that
  it drew, or the caller computes it from `fretEdges`.
- The grace note gets its own `End` (`{ note: graceNote, index }`). This makes rows 6 and 7 the same as rows 1-3.
  The only differences are `middles: true` and the direction rule.
- A tied slash (row 5) becomes a `tie` on index 0.
- A free slide (row 8) becomes `slide-free` on both staves. Remove the tab code for it from `drawTabMarks`.
- The current `drawLink(ctx, tie, firstX, lastX)` in `score-marks.ts` becomes the private helper of the new module.

### Expected result

- About 120-150 lines fewer in `render()`.
- The local `line` helper and the `slides` split in the grace code go away.
- The 2 places that draw free slides become 1.

## Steps

1. Read `AGENTS.md`, `src/components/score-render.ts` and `src/components/score-marks.ts` in full.
2. Make a pixel baseline of every song before you change code (see "Pixel compare").
3. Write `score-links.ts`. Move the geometry of each row of the table into it. Keep every number: 2px, 20px, 4px,
   `cp2: 12`, `yShift: 7` (stave) and `yShift: 5` (tab).
4. Change the event loop to push `Link` values. Do one row of the table at a time. Run `bun test` after each row.
5. Make the pixel compare again. A difference is a regression unless you can name the cause and it is better.
6. Run `bun test`, `bun node_modules/typescript/bin/tsc --noEmit -p .` and
   `bun node_modules/eslint/bin/eslint.js src`.

## Pixel compare

The user's memory note `pixel-check-harness` has the full method. In short:

- Do not use the user's `next dev` on port 3000, and do not build in the repo while it runs.
- Make a git worktree in the scratchpad: one for the code before the change, one for after.
  1. Copy the working tree into the worktree with `git ls-files -z -m -o --exclude-standard | xargs -0 -I{} cp --parents {} <worktree>/`.
  2. In the worktree, run `bun install --frozen-lockfile`, then `bun run build`, then `bunx next start -p 3111`.
- Drive the system Chrome with `playwright-core` (`channel: "chrome"`, headless). Run the script with `node`, not
  `bun`.
- Use `reducedMotion: "reduce"`. Wait for `document.fonts.ready`, for `[data-row]`, and for
  `[data-slot=score-skeleton]` to go away.
- Screenshot each song page (21 songs; `SONGS` in `src/lib/library.ts`), with the notation on and with it off (the
  "Notes" toggle, key `N`). Compare the PNG files byte for byte.
- To remove a worktree on Windows when `git worktree remove` fails with "Filename too long": delete the folder
  with Python `shutil.rmtree("\\\\?\\" + path)`, then run `git worktree prune`.

This script screenshots the rows that hold the given bars. It helps you look at one place:

```js
// node rows.mjs <out.png> <slug>:<barIndex> ... (index from 0; a pickup bar is index 0)
import { chromium } from "playwright-core";
const [out, ...wants] = process.argv.slice(2);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, reducedMotion: "reduce" });
const shots = [];
let open = "";
for (const want of wants) {
  const [slug, bar] = want.split(":");
  if (slug !== open) {
    open = slug;
    await page.goto(`http://localhost:3111/songs/${slug}`);
    await page.waitForSelector("[data-slot=score-skeleton]", { state: "detached", timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
  }
  const first = await page.$$eval(
    "[data-row]",
    (rows, b) => Math.max(...rows.map((r) => Number(r.dataset.bar)).filter((x) => x <= b)),
    Number(bar),
  );
  shots.push(await page.locator(`[data-row][data-bar="${first}"]`).screenshot());
}
await page.setContent(
  shots.map((s) => `<img style="display:block" src="data:image/png;base64,${s.toString("base64")}">`).join(""),
);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
```

## Done when

- `staveLinks` and `tabLinks` closures are gone from `render()`. All lines between notes go through `Link` values
  and `score-links.ts`.
- The pixel compare shows no difference on all 21 songs, with notation on and off.
- The tests from `score-drawing-tests.md` pass without changes.
- `score-render.ts` is shorter than now (680 lines).

Time: about 2-3 hours, which includes the 2 pixel compares.
