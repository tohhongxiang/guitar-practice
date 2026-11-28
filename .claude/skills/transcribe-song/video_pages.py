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
Each page is the lightest pixel over all its frames, which drops the moving playhead highlight.
"""
import argparse
import cv2
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("video"); ap.add_argument("out")
ap.add_argument("--strip", action="append", default=[], help="name=y0:y1, pixel rows of one tab strip")
ap.add_argument("--frame", type=float, help="just save the frame at this many seconds, to find the strips")
a = ap.parse_args()
cap = cv2.VideoCapture(a.video)
if a.frame is not None:
    cap.set(cv2.CAP_PROP_POS_MSEC, a.frame * 1000)
    cv2.imwrite(f"{a.out}/frame.png", cap.read()[1]); raise SystemExit
strips = {k: tuple(map(int, v.split(":"))) for k, v in (s.split("=") for s in a.strip)}
assert strips, "give at least one --strip"
ink = lambda img: cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) < 120  # dark ink only, not the highlight
last, stack, pages = {k: None for k in strips}, {k: [] for k in strips}, {k: [] for k in strips}

def flush(k):
    if stack[k]:
        pages[k].append(np.max(np.stack(stack[k]), axis=0)); stack[k] = []

n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
for i in range(n):  # read straight through: seeking re-decodes from the last keyframe, very slow on AV1
    if not cap.grab(): break
    if i % 6: continue  # every ~0.2 s at 30 fps
    ok, f = cap.retrieve()
    if not ok: break
    for k, (y0, y1) in strips.items():
        s = f[y0:y1]; m = ink(s)
        if last[k] is None or (m ^ last[k]).mean() > 0.01:  # the ink changed: a new page
            flush(k); last[k] = m
        stack[k].append(s)
for k in strips:
    flush(k)
    for j, p in enumerate(pages[k]): cv2.imwrite(f"{a.out}/{k}_{j:03d}.png", p)
    sep = np.full((8, pages[k][0].shape[1], 3), (0, 0, 200), np.uint8)
    for j in range(0, len(pages[k]), 3):
        group = sum(([p, sep] for p in pages[k][j:j + 3]), [])[:-1]
        cv2.imwrite(f"{a.out}/S_{k}_{j // 3:02d}.png", np.vstack(group))
    print(k, len(pages[k]), "pages")
