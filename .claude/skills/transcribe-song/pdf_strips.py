# /// script
# requires-python = ">=3.10"
# dependencies = ["pymupdf>=1.24"]
# ///
"""
Cut guitar tab sheets into zoomed PNGs, one per system (tab staff plus the notation and chord names
above it), big enough to read fret numbers from. Takes a PDF (any number of pages) or an image
(PNG/JPG screenshot or scan).

    uv run .claude/skills/transcribe-song/pdf_strips.py <file.pdf|png|jpg> <out_dir> [--cols 2] [--zoom 2.2]

Writes, per page:
  page<N>.png                     the whole page, to see the layout first
  page<N>_c<col>_sys<K>.png       each system (tab staff plus whatever sits above it), top to bottom
  page<N>_c<col>_strip<K>.png     fallback when no staves are found: overlapping fixed-height strips

Look at page<N>.png first: `--cols 2` is only for pages laid out as two side-by-side columns of
music (bar numbers on the staves give the reading order); ordinary sheets are one column.

Systems are found by their tab staff: six evenly spaced rows darker than the rows around them across
a good part of the column, so faint scanned lines and crisp vector lines both work, at any print size.
"""

import argparse
from pathlib import Path

import pymupdf

def find_tab_staves(page: pymupdf.Page, clip: pymupdf.Rect) -> list[tuple[float, float]]:
    """Tab staves in `clip` as (top, bottom) in page points: six evenly spaced lines."""
    scale = 2  # detect at 2x so small-print staves keep a few pixels between lines
    pix = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), clip=clip, colorspace=pymupdf.csGRAY, alpha=False)
    w = pix.width
    # Grey level that 30% of the row is at least as dark as: dark only where a line crosses a good part
    # of the column. Lower lets rows of beams and chord noteheads pass for lines; a staff shorter than
    # 30% of the column (a lone bar) is missed, and its page falls back to strips.
    level = [sorted(pix.samples[y * pix.stride : y * pix.stride + w])[int(0.3 * w)] for y in range(pix.height)]

    def find_lines(d: int) -> list[float]:
        """Rows clearly darker than the rows `d` pixels above and below: works for faint grey lines on a
        scan and solid black ones in a vector file alike, where any fixed darkness cut-off would not."""
        out: list[float] = []
        run: list[int] = []
        for y in range(len(level)):
            if d <= y < len(level) - d and level[y] < min(level[y - d], level[y + d]) - 8:
                run.append(y)
            elif run:
                out.append(clip.y0 + sum(run) / len(run) / scale)
                run = []
        return out

    lines = find_lines(3)
    if len(lines) < 6:
        return []
    # Most gaps between neighbouring lines are inside a staff, so the median gap is about the line spacing.
    spacing = sorted(b - a for a, b in zip(lines, lines[1:]))[(len(lines) - 1) // 2]
    # Again, comparing each row with the rows halfway to the next line: fret numbers sit centred on a
    # line and darken the rows just above and below it, which hid lines in busy bars on the first pass.
    lines = find_lines(max(3, round(spacing * scale / 2)))
    # A tab staff is six evenly spaced lines; allow one to go unseen under a row of fret numbers.
    found = []
    for i, top in enumerate(lines):
        for bottom in lines[i + 1 :]:
            sp = (bottom - top) / 5
            if sp > 2 * spacing:
                break
            if sp < 0.5 * spacing:
                continue
            seen = sum(any(abs(y - (top + k * sp)) <= 0.15 * sp for y in lines[i:]) for k in range(6))
            if seen >= 5:
                found.append((top, bottom, sp, seen))
    # Tab lines sit wider apart than notation lines, so a notation staff plus a stray ledger or beam row
    # can't pass: take the spacing of the fully seen staves, and keep only staves spaced like them.
    tab_sp = max((sp for *_, sp, seen in found if seen == 6), default=0)
    staves: list[tuple[float, float]] = []
    for top, bottom, sp, seen in sorted(found, key=lambda f: -f[3]):
        if abs(sp - tab_sp) <= 0.12 * tab_sp and all(bottom < t or top > b for t, b in staves):
            staves.append((top, bottom))
    return sorted(staves)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("pdf", type=Path, help="PDF or image file")
    ap.add_argument("out", type=Path)
    ap.add_argument("--cols", type=int, default=1, help="side-by-side columns per page (default 1)")
    ap.add_argument("--zoom", type=float, default=2.2, help="render scale (default 2.2)")
    ap.add_argument("--below", type=float, default=20, help="points kept below a system")
    args = ap.parse_args()

    args.out.mkdir(parents=True, exist_ok=True)
    zoom = pymupdf.Matrix(args.zoom, args.zoom)
    for n, page in enumerate(pymupdf.open(args.pdf), 1):
        page.get_pixmap().save(args.out / f"page{n}.png")
        w, h = page.rect.width, page.rect.height
        col_w = w / args.cols
        for c in range(args.cols):
            x0, x1 = max(0, c * col_w - 5), min(w, (c + 1) * col_w + 5)  # small overlap so edge notes show in both
            tabs = find_tab_staves(page, pymupdf.Rect(x0, 0, x1, h))
            if tabs:
                # A system runs from just under the previous tab staff to a little below its own, so the
                # notation, chord names and bends above each tab staff come with it. Crops may overlap a
                # little; on tightly spaced pages that beats slicing through the next row of chord names.
                above = 0.0
                for k, (_, bottom) in enumerate(tabs, 1):
                    clip = pymupdf.Rect(x0, above, x1, min(h, bottom + args.below))
                    page.get_pixmap(matrix=zoom, clip=clip).save(args.out / f"page{n}_c{c + 1}_sys{k:02}.png")
                    above = bottom + 3
                print(f"page {n} column {c + 1}: {len(tabs)} systems")
            else:
                y, k = 0.0, 1
                while y < h:
                    clip = pymupdf.Rect(x0, y, x1, min(h, y + 400))
                    page.get_pixmap(matrix=zoom, clip=clip).save(args.out / f"page{n}_c{c + 1}_strip{k:02}.png")
                    y, k = y + 250, k + 1
                print(f"page {n} column {c + 1}: no staves found, wrote {k - 1} overlapping strips")
    print(f"wrote PNGs to {args.out}")


if __name__ == "__main__":
    main()
