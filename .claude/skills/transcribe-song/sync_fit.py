"""Fits score time -> video time for each version: t = rate * s + offset, from note onsets against the onset
envelope over the whole version, then local offsets per window within +-local seconds.
Usage: fit.py score.json audio.wav version:guess_start[:rate_lo:rate_hi] ... [--span N] [--local S]"""
import json, sys
import numpy as np, librosa

args = [a for a in sys.argv[3:] if not a.startswith("--")]
opts = dict(zip(sys.argv[3:][::1], sys.argv[4:]))
span = int(opts.get("--span", 4)); local = float(opts.get("--local", 0.25))
args = [a for a in args if ":" in a]
score = {v["version"]: v for v in json.load(open(sys.argv[1]))}
y, sr = librosa.load(sys.argv[2], sr=22050, mono=True)
HOP = 128; fps = sr / HOP
env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=HOP, lag=1, max_size=3)
env = (env - np.median(env)).clip(0)
env = np.maximum.reduce([np.roll(env, d) for d in (-1, 0, 1)])

def score_at(onsets, rate, offset):
    idx = np.round((onsets * rate + offset) * fps).astype(int)
    idx = idx[(idx >= 0) & (idx < len(env))]
    return env[idx].sum()

out = {}
for a in args:
    ver, guess, *rr = a.split(":")
    guess = float(guess)
    lo, hi = (float(rr[0]), float(rr[1])) if rr else (0.99, 1.01)
    v = score[ver]; bars = np.array(v["bars"])
    onsets = np.array(sorted({round(at, 4) for _, at, _ in v["notes"]}))
    best = (-1, 1, guess)
    for rate in np.linspace(lo, hi, 41):
        for off in np.arange(guess - 4, guess + 4, 1 / fps):
            s = score_at(onsets, rate, off)
            if s > best[0]: best = (s, rate, off)
    _, rate, off = best
    # how sharp: score at +-1 beat
    beat = 60 / 87
    print(ver, "rate", round(rate, 5), "offset", round(off, 3), "peak vs +-beat",
          round(best[0] / max(score_at(onsets, rate, off - beat), score_at(onsets, rate, off + beat)), 2), file=sys.stderr)
    wins = []
    for i in range(0, len(bars) - 1, span):
        b0, b1 = bars[i], bars[min(i + span, len(bars) - 1)]
        sel = onsets[(onsets >= b0) & (onsets < b1)]
        if len(sel) < 3: continue
        lags = np.arange(-local, local, 1 / fps)
        sc = [score_at(sel, rate, off + l) for l in lags]
        j = int(np.argmax(sc))
        wins.append([i + 1, round(float(rate * b0 + off + lags[j]), 3), round(float(lags[j]), 3)])
    print("  local lags:", [w[2] for w in wins], file=sys.stderr)
    out[ver] = {"rate": rate, "offset": off, "windows": wins, "bars": [rate * b + off for b in bars]}
print(json.dumps(out))
