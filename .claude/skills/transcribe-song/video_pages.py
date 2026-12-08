# /// script
# requires-python = ">=3.10"
# dependencies = ["opencv-python-headless>=4.8", "numpy"]
# ///
import argparse
from pathlib import Path
import sys
import cv2
import numpy as np

PLAYHEAD_DARK_SHARE = 0.7
DARK_BAND_MAX = 110

def turned(before, after):
    a, b = before[..., 2].astype(int), after[..., 2].astype(int)
    changed = ((a < 180) & (b >= 210)) | ((b < 180) & (a >= 210))
    head = ((a < 180).mean(axis=0) > PLAYHEAD_DARK_SHARE) | ((b < 180).mean(axis=0) > PLAYHEAD_DARK_SHARE)
    changed[:, np.convolve(head, np.ones(9), "same") > 0] = False
    w, h, area = cv2.connectedComponentsWithStats(changed.astype(np.uint8))[2][1:, 2:].T
    return area[(w >= 3) & (h >= 5) & (area >= 10)].sum() > 30

def paper(strip):
    page = 255 - np.clip((strip[..., 1].astype(int) - DARK_BAND_MAX) * 2, 0, 255).astype(np.uint8)
    page[:, ((strip[..., 2].astype(int) - strip[..., 1]) > 60).sum(axis=0) > 20] = 0
    return cv2.cvtColor(page, cv2.COLOR_GRAY2BGR)

def selftest():
    def page(number, playhead=None, highlight=False):
        img = np.full((258, 600, 3), 245, np.uint8)
        img[60:180:24] = 200
        cv2.putText(img, number, (80, 38), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (130, 130, 130), 1, cv2.LINE_AA)
        if highlight: img[20:240, 60:300, 0] = 180
        if playhead is not None: img[20:255, playhead:playhead + 4] = (255, 60, 60)
        return img
    assert not turned(page("37", playhead=100), page("37", playhead=400, highlight=True))
    assert turned(page("37"), page("41")), "only the bar number differs"
    assert turned(page("37"), page("")), "ink that disappears is a turn too"
    specks = page("37")
    specks[200:250:5, 50:550:25] = 100
    assert not turned(page("37"), specks)
    def dark(number, playhead):
        img = np.full((258, 600, 3), (100, 90, 78), np.uint8)
        cv2.putText(img, number, (80, 38), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (250, 250, 250), 1, cv2.LINE_AA)
        img[100:200, playhead:playhead + 4] = (74, 75, 173)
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
Path(a.out).mkdir(parents=True, exist_ok=True)
cap = cv2.VideoCapture(a.video)
assert cap.isOpened(), f"cannot read {a.video}"
if a.frame is not None:
    cap.set(cv2.CAP_PROP_POS_MSEC, a.frame * 1000)
    cv2.imwrite(f"{a.out}/frame.png", cap.read()[1]); raise SystemExit
strips = {k: tuple(map(int, v.split(":"))) for k, v in (s.split("=") for s in a.strip)}
assert strips, "give at least one --strip"
last, stack, pages, secs = ({k: None for k in strips}, *({k: [] for k in strips} for _ in range(3)))
fps = cap.get(cv2.CAP_PROP_FPS) or 30

def flush(k):
    if stack[k]:
        pages[k].append(np.max(np.stack(stack[k]), axis=0)); secs[k].append(len(stack[k]) * 6 / fps); stack[k] = []

i = -1
while cap.grab():
    i += 1
    if i % 6: continue
    ok, f = cap.retrieve()
    if not ok: break
    for k, (y0, y1) in strips.items():
        s = paper(f[y0:y1]) if a.dark else f[y0:y1]
        if last[k] is None or turned(last[k], s):
            flush(k)
        last[k] = s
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
