# UI exploration: state

Status: DONE (report: REPORT.md, final merge `ee2d56e` plus the docs commit)

## Setup

- Base branch: `feat/ui-exploration` (main checkout, `guitar-2/`). Base commit: `0ea54dd`.
- Paper theme: worktree `../guitar-2-paper`, branch `feat/ui-paper`, dev server port 3101.
- Book theme: worktree `../guitar-2-book`, branch `feat/ui-book`, dev server port 3102.
- Screenshot tool: `node <scratchpad>/shot/shot.mjs <baseUrl> <design> <outDir> --jpeg` (playwright-core with Edge). Use node, not bun: bun crashes on it.
- Screenshots and reviews: `docs/ui-exploration/<theme>/round-N/` in the main checkout.

## Workflow

- Run `wf_9e40c9a2-bc5` (task `wsjrlf91n`), script `C:/Users/asdf/.claude/projects/C--Users-asdf-Desktop-programming-guitar-2/cd22b842-8788-49dd-8d22-0ef4d58fca08/workflows/scripts/theme-polish-loop-wf_9e40c9a2-bc5.js`.
- Same session: resume with `Workflow({scriptPath, resumeFromRunId: "wf_9e40c9a2-bc5"})`.
- New session: rerun the script with args `{"paper": {"start": N}, "book": {"start": M}}`, where N and M are the latest round number of each theme (the round to judge next). To skip a theme that is done, remove it from THEMES in the script.
- If the workflow is still running when a scheduled resume check arrives, do nothing.
- Batch 1 (`wf_9e40c9a2-bc5`): rounds 0-5, finished at the 6-round cap (scores 8.2-8.6). Result saved in the scratchpad as `wf-result.json`.
- Merge 1: both branches merged into `feat/ui-exploration` at `30ff6d7`. Both worktrees fast-forwarded. `round-6/` is the merged baseline.
- Batch 2 (`wf_91a28d32-4a5`, task `wxbyz5pwf`): rounds 6-9, args `{"maxRounds": 4, "paper": {"start": 6}, "book": {"start": 6}}`. Extra stop rule: neither judge reports a P1 or P2 issue.
- After batch 2: merge both branches again, then write the report.

## How to read progress

- `round-0/` is the baseline.
- `round-N/review-opus.md` and `round-N/review-sonnet.md` are the judges' reviews of the state in `round-N/`.
- `round-N/changes.md` is the implementation pass that produced the state in `round-N/` (N >= 1).
- A theme is done when the latest round has two reviews with score >= 9, or the implementer declined all feedback as not actionable (recorded in the last `changes.md`).
- Next unfinished step for a theme: if the latest round has no reviews, judge it. If it has reviews below 9, implement round N+1.

## After both themes are done

1. Merge `feat/ui-paper` and `feat/ui-book` into `feat/ui-exploration`.
2. Write `docs/ui-exploration/REPORT.md` with the screenshots and scores of each round.
3. Set Status to DONE.
