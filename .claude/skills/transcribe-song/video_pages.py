# /// script
# requires-python = ">=3.10"
# dependencies = ["opencv-python-headless>=4.8", "numpy"]
# ///
"""
Save every page of the tab shown in a "tabs on screen" video, for reading like a sheet. Such videos
show the tab as a strip that jumps a page at a time; a video with two guitars shows two strips.

    uvx "yt-dlp[default]" --js-runtimes node -f 137/299 -o <scratchpad>/video/v.mp4 <youtube url>   # 1080p H.264, video only
    uv run .claude/skills/transcribe-song/video_pages.py <v.mp4> <out_dir> --strip top=358:541 --strip bot=899:1080

Grab one frame first (with --frame <seconds>) to find each strip's pixel rows. Writes per strip:
  <name>_<NNN>.png   one image per page, in order; consecutive pages overlap by a bar or two
  S_<name>_<NN>.png  three consecutive pages stacked, for reading in fewer images
It prints how long each page stays on screen. A page held for twice its bars' length is a passage
that plays twice with nothing on the page changing (videos without bar numbers).
Each page is the lightest pixel over all its frames, which drops the moving playhead highlight.
For white tab on a dark band, add `--dark`: each strip is first redrawn as black ink on white.
`--selftest` (no video needed) checks the page-turn detection.
"""
import argparse
from pathlib import Path
import sys
import cv2
import numpy as np

def turned(before, after):
    """True when the ink differs between two frames of a strip (both BGR)."""
    # Red channel: a yellow highlight barely changes it, and grey bar numbers still show.
    a, b = before[..., 2].astype(int), after[..., 2].astype(int)
    # Two thresholds, so a faint barline that the highlight nudges across one level doesn't count.
    changed = ((a < 180) & (b >= 210)) | ((b < 180) & (a >= 210))
    # shortcut: a playhead is a column dark over 70% of the strip; if a video's is shorter (a page per
    # sample comes out), crop the strip tighter or lower this.
    head = ((a < 180).mean(axis=0) > 0.7) | ((b < 180).mean(axis=0) > 0.7)
    changed[:, np.convolve(head, np.ones(9), "same") > 0] = False
    # A repeated passage can differ only in its bar numbers, a few small digits. Compression noise can
    # change more pixels than that, but as thin specks, so count only digit-shaped blobs.
    w, h, area = cv2.connectedComponentsWithStats(changed.astype(np.uint8))[2][1:, 2:].T
    return area[(w >= 3) & (h >= 5) & (area >= 10)].sum() > 30

def paper(strip):
    """White ink on a dark band (BGR) -> black ink on white, so the rest reads it like any page."""
    # shortcut: assumes the band stays below 110 and the ink above 237; tune these if a video's band is lighter.
    page = 255 - np.clip((strip[..., 1].astype(int) - 110) * 2, 0, 255).astype(np.uint8)
    # A red playhead covers the digits under it. Paint its columns black top to bottom, as a playhead
    # on a light page looks: turned() then ignores it, and the lightest-pixel page drops it.
    page[:, ((strip[..., 2].astype(int) - strip[..., 1]) > 60).sum(axis=0) > 20] = 0
    return cv2.cvtColor(page, cv2.COLOR_GRAY2BGR)

def selftest():
    def page(number, playhead=None, highlight=False):
        img = np.full((258, 600, 3), 245, np.uint8)
        img[60:180:24] = 200  # staff lines
        cv2.putText(img, number, (80, 38), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (130, 130, 130), 1, cv2.LINE_AA)
        if highlight: img[20:240, 60:300, 0] = 180
        if playhead is not None: img[20:255, playhead:playhead + 4] = (255, 60, 60)
        return img
    assert not turned(page("37", playhead=100), page("37", playhead=400, highlight=True))
    assert turned(page("37"), page("41")), "only the bar number differs"
    assert turned(page("37"), page("")), "ink that disappears is a turn too"
    specks = page("37")
    specks[200:250:5, 50:550:25] = 100  # 200 changed pixels, none shaped like a digit
    assert not turned(page("37"), specks)
    def dark(number, playhead):
        img = np.full((258, 600, 3), (100, 90, 78), np.uint8)
        cv2.putText(img, number, (80, 38), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (250, 250, 250), 1, cv2.LINE_AA)
        img[100:200, playhead:playhead + 4] = (74, 75, 173)  # red playhead over the tab only
        return paper(img)
    assert not turned(dark("37", 100), dark("37", 400)), "the playhead isn't a turn"
    assert not turned(dark("37", 80), dark("37", 400)), "nor is the playhead over a digit"
    assert turned(dark("37", 100), dark("41", 100))
    print("selftest ok")

if "--selftest" in sys.argv:
    selftest(); raise SystemExit

ap = argparse.ArgumentParser()
ap.add_argument("video"); ap.add_argument("out")
ap.add_argument("--strip", action="append", default=[], help="name=y0:y1, pixel rows of one tab strip")
ap.add_argument("--dark", action="store_true", help="the tab is white on a dark band")
ap.add_argument("--frame", type=float, help="just save the frame at this many seconds, to find the strips")
a = ap.parse_args()
Path(a.out).mkdir(parents=True, exist_ok=True)  # cv2.imwrite writes nothing to a missing folder, and says so only by False
cap = cv2.VideoCapture(a.video)
assert cap.isOpened(), f"cannot read {a.video}"
if a.frame is not None:
    cap.set(cv2.CAP_PROP_POS_MSEC, a.frame * 1000)
    cv2.imwrite(f"{a.out}/frame.png", cap.read()[1]); raise SystemExit
strips = {k: tuple(map(int, v.split(":"))) for k, v in (s.split("=") for s in a.strip)}
assert strips, "give at least one --strip"
last, stack, pages, secs = ({k: None for k in strips}, *({k: [] for k in strips} for _ in range(3)))
fps = cap.get(cv2.CAP_PROP_FPS) or 30  # some files report 0

def flush(k):
    if stack[k]:
        pages[k].append(np.max(np.stack(stack[k]), axis=0)); secs[k].append(len(stack[k]) * 6 / fps); stack[k] = []

i = -1
while cap.grab():  # read straight through: seeking re-decodes from the last keyframe, very slow on AV1
    i += 1  # count frames as read: CAP_PROP_FRAME_COUNT is 0 or wrong for some files
    if i % 6: continue  # every ~0.2 s at 30 fps
    ok, f = cap.retrieve()
    if not ok: break
    for k, (y0, y1) in strips.items():
        s = paper(f[y0:y1]) if a.dark else f[y0:y1]
        if last[k] is None or turned(last[k], s):
            flush(k)
        last[k] = s  # compare neighbouring samples: against the page's first one, compression drift adds up
        stack[k].append(s)
for k in strips:
    flush(k)
    assert pages[k], f"no frames read from {a.video}"
    for j, p in enumerate(pages[k]): cv2.imwrite(f"{a.out}/{k}_{j:03d}.png", p)
    sep = np.full((8, pages[k][0].shape[1], 3), (0, 0, 200), np.uint8)
    for j in range(0, len(pages[k]), 3):
        group = sum(([p, sep] for p in pages[k][j:j + 3]), [])[:-1]
        cv2.imwrite(f"{a.out}/S_{k}_{j // 3:02d}.png", np.vstack(group))
    print(k, len(pages[k]), "pages; seconds on screen:", " ".join(f"{j}:{t:.1f}" for j, t in enumerate(secs[k])))
