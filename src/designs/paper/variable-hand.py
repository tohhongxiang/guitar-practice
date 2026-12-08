import math
import sys
from pathlib import Path

from fontTools.designspaceLib import AxisDescriptor, DesignSpaceDocument, SourceDescriptor
from fontTools.ttLib import TTFont
from fontTools.varLib import build

HERE = Path(__file__).parent
FILES = ["excalifont-latin.woff2", "excalifont-latin-ext.woff2", "accidentals.woff2"]
MASTERS = {300: -17, 400: 0, 700: 30}


def offset_contour(pts, d):
    n = len(pts)
    out = []
    for i, (x, y) in enumerate(pts):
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
