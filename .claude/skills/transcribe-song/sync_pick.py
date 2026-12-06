"""Picks among offsets on an eighth-note lattice by chroma: t = s + offset.
Usage: chroma_pick.py score.json audio.wav version:base:step"""
import json, sys
import numpy as np, librosa
score = {v["version"]: v for v in json.load(open(sys.argv[1]))}
y, sr = librosa.load(sys.argv[2], sr=22050, mono=True)
HOP = 512; fps = sr / HOP
ac = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=HOP, bins_per_octave=36)
ac = ac / (np.linalg.norm(ac, axis=0, keepdims=True) + 1e-9)
for a in sys.argv[3:]:
    ver, base, step = a.split(":"); base, step = float(base), float(step)
    v = score[ver]; n = int(v["bars"][-1] * fps) + 2
    c = np.zeros((12, n))
    for midi, at, length in v["notes"]:
        i0 = int(at * fps); i1 = max(i0 + 1, int((at + max(length, 0.2)) * fps))
        c[int(midi) % 12, i0:i1] += np.exp(-np.arange(i1 - i0) / (fps * 1.5))
    c = c / (np.linalg.norm(c, axis=0, keepdims=True) + 1e-9)
    res = []
    for k in range(-12, 21):
        off = base + k * step; s0 = int(round(off * fps))
        lo = max(0, -s0); hi = min(n, ac.shape[1] - s0)
        res.append((round(float((c[:, lo:hi] * ac[:, s0 + lo:s0 + hi]).sum(0).mean()), 4), k, round(off, 3)))
    res.sort(reverse=True)
    print(ver, res[:5])
