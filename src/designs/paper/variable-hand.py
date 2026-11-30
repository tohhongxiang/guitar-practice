# Makes the hand fonts variable on the weight axis (wght 300 to 700, default 400 = the original drawing).
# Excalifont has one weight. A light master and a bold master come from the same outlines, each point moved along the
# normal of its contour (as FreeType's embolden does), so that the masters have the same points and interpolate.
#
# Run once, from the repository root, with fontTools and brotli installed (pip install fonttools brotli):
#   python src/designs/paper/variable-hand.py
# It writes the variable fonts over the static fonts. Keep the originals in git: run it on the originals only.
import math
import sys
from pathlib import Path

from fontTools.designspaceLib import AxisDescriptor, DesignSpaceDocument, SourceDescriptor
from fontTools.ttLib import TTFont
from fontTools.varLib import build

HERE = Path(__file__).parent
FILES = ["excalifont-latin.woff2", "excalifont-latin-ext.woff2", "accidentals.woff2"]
# The pen of Excalifont is about 85 units wide (1000 units to the em). Each side of a stroke moves by the offset.
MASTERS = {300: -17, 400: 0, 700: 30}


def offset_contour(pts, d):
    """Moves each point d units to the left of the direction of travel: out of the ink for TrueType contours."""
    n = len(pts)
    out = []
    for i, (x, y) in enumerate(pts):
        # The nearest other points before and after, so that a point drawn twice still has a direction.
        a = next((pts[(i - k) % n] for k in range(1, n) if pts[(i - k) % n] != (x, y)), None)
        b = next((pts[(i + k) % n] for k in range(1, n) if pts[(i + k) % n] != (x, y)), None)
        if a is None or b is None:
            out.append((x, y))
            continue
        normals = []
        for (x0, y0), (x1, y1) in (((a[0], a[1]), (x, y)), ((x, y), (b[0], b[1]))):
            length = math.hypot(x1 - x0, y1 - y0)
            normals.append((-(y1 - y0) / length, (x1 - x0) / length))
        (n1x, n1y), (n2x, n2y) = normals
        k = 1 + n1x * n2x + n1y * n2y
        # A miter, limited to two offsets at a sharp turn, so that a spike does not grow from a point.
        k = max(k, 0.5)
        out.append((x + d * (n1x + n2x) / k, y + d * (n1y + n2y) / k))
    return out


def master(path, d):
    font = TTFont(path)
    glyf, hmtx = font["glyf"], font["hmtx"]
    for name in font.getGlyphOrder():
        glyph = glyf[name]
        advance, lsb = hmtx[name]
        if glyph.isComposite():
            sys.exit(f"{path.name}: {name} is a composite glyph. This script moves simple outlines only.")
        if glyph.numberOfContours <= 0 or d == 0:
            hmtx[name] = (advance + 2 * d, lsb) if glyph.numberOfContours <= 0 else (advance, lsb)
            continue
        coords = glyph.coordinates
        start = 0
        for end in glyph.endPtsOfContours:
            moved = offset_contour(list(coords[start : end + 1]), d)
            for j, (x, y) in enumerate(moved):
                # The ink grows by d on each side: move it right by d and widen the advance by 2d, to keep the spacing.
                coords[start + j] = (round(x + d), round(y))
            start = end + 1
        glyph.recalcBounds(glyf)
        hmtx[name] = (advance + 2 * d, glyph.xMin)
    font.flavor = None
    return font


def main():
    for file in FILES:
        path = HERE / file
        if "fvar" in TTFont(path):
            sys.exit(f"{file} is variable already. Restore the static font from git first.")
        doc = DesignSpaceDocument()
        doc.addAxis(AxisDescriptor(tag="wght", name="Weight", minimum=min(MASTERS), default=400, maximum=max(MASTERS)))
        for weight, d in MASTERS.items():
            source = SourceDescriptor()
            source.font = master(path, d)
            source.location = {"Weight": weight}
            source.styleName = str(weight)
            doc.addSource(source)
        vf, _, _ = build(doc)
        vf.flavor = "woff2"
        vf.save(path)
        print(f"{file}: variable, wght {min(MASTERS)} to {max(MASTERS)}")


main()
