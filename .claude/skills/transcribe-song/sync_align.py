"""Aligns a song's score (export.ts JSON) to a recording: chroma + onset features, subsequence DTW.
Usage: align.py score.json audio.wav [version start_s end_s ...]
Prints, per version, the video time of each played bar start."""
import json, sys
import numpy as np, librosa

score = json.load(open(sys.argv[1]))
y, sr = librosa.load(sys.argv[2], sr=22050, mono=True)
HOP = 512
fps = sr / HOP
windows = {a: (float(b), float(c)) for a, b, c in zip(sys.argv[3::3], sys.argv[4::3], sys.argv[5::3])}

def norm(m):
    return m / (np.linalg.norm(m, axis=0, keepdims=True) + 1e-9)

audio_chroma = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=HOP, bins_per_octave=36)
onset = librosa.onset.onset_strength(y=y, sr=sr, hop_length=HOP)
n_audio = min(audio_chroma.shape[1], len(onset))

def score_features(v):
    n = int(v["bars"][-1] * fps) + 2
    c = np.zeros((12, n))
    o = np.zeros(n)
    for midi, at, length in v["notes"]:
        i0 = int(at * fps)
        i1 = max(i0 + 1, int((at + max(length, 0.2)) * fps))
        t = np.arange(i1 - i0)
        c[int(midi) % 12, i0:i1] += np.exp(-t / (fps * 1.5))  # a plucked string fades
        if i0 < n:
            o[i0] += 1
    return c[:, :n], o[:n]

out = {}
for v in score:
    sc, so = score_features(v)
    lo, hi = windows.get(v["version"], (0, n_audio / fps))
    a0, a1 = int(lo * fps), min(n_audio, int(hi * fps))
    ac = audio_chroma[:, a0:a1]
    ao = onset[a0:a1]
    # Cost: chroma cosine distance, plus a little onset mismatch.
    C = 1 - norm(sc).T @ norm(ac)
    so_n = so / (so.max() + 1e-9)
    ao_n = ao / (np.percentile(ao, 99) + 1e-9)
    C += 0.3 * np.abs(np.clip(so_n[:, None], 0, 1) - np.clip(ao_n[None, :], 0, 1))
    D, wp = librosa.sequence.dtw(C=C, subseq=True, step_sizes_sigma=np.array([[1, 1], [1, 2], [2, 1]]),
                                 weights_add=np.array([0, 0, 0]), weights_mul=np.array([1, 1, 1]))
    wp = wp[::-1]
    # Score frame -> audio frame: the mean audio frame per score frame.
    m = {}
    for s_i, a_i in wp:
        m.setdefault(s_i, []).append(a_i)
    sf = np.array(sorted(m))
    af = np.array([np.mean(m[k]) for k in sf])
    times = [float(np.interp(b * fps, sf, af) / fps + lo) for b in v["bars"]]
    out[v["version"]] = times
    rate = np.diff(times) / np.maximum(1e-6, np.diff(v["bars"]))
    print(v["version"], "start", round(times[0], 2), "end", round(times[-1], 2),
          "bar-length ratio min/median/max", np.round([rate.min(), np.median(rate), rate.max()], 3), file=sys.stderr)
print(json.dumps(out))
