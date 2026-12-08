import json, sys
import numpy as np, librosa, torch, torchaudio

words_path, score_path, vocals_path, acc_path, version, out_path = sys.argv[1:7]
grid = sys.argv[7] if len(sys.argv) > 7 else None
lines = json.load(open(words_path, encoding="utf-8"))


def romaji(texts):
    import re, pykakasi
    kks = pykakasi.kakasi()
    hira = lambda s: "".join(i["hira"] for i in kks.convert(s))
    letters = lambda s: re.sub("[^a-z]", "", s.lower())
    text = "".join(texts)
    kana = list(text)
    for m in re.finditer(r"([一-鿿々]+)([぀-ゟ]*)", text):
        run, okuri = m.groups()
        read = hira(run + okuri)
        read = read[: len(read) - len(okuri)] if okuri and read.endswith(okuri) else hira(run)
        parts = [hira(c) for c in run]
        if "".join(parts) != read:
            cuts = [round(len(read) * k / len(run)) for k in range(len(run) + 1)]
            parts = [read[cuts[k]:cuts[k + 1]] for k in range(len(run))]
        kana[m.start(1):m.end(1)] = parts
    words, k = [], 0
    for t in texts:
        words.append(letters("".join(i["hepburn"] for i in kks.convert("".join(kana[k:k + len(t)])))))
        k += len(t)
    return "".join(words), [len(w) for w in words]


for line in lines:
    for w in line:
        if any("぀" <= ch <= "ヿ" or "一" <= ch <= "鿿" for ch in "".join(w.get("texts", []))):
            w["word"], w["syllables"] = romaji(w["texts"])
score ={v["version"]: v for v in json.load(open(score_path))}[version]

import os
cache = out_path + ".times.json"
if os.path.exists(cache):
    syllable_times = json.load(open(cache))
else:
    bundle = torchaudio.pipelines.MMS_FA
    model = bundle.get_model(with_star=False)
    tokenizer, aligner = bundle.get_tokenizer(), bundle.get_aligner()
    y, _ = librosa.load(vocals_path, sr=bundle.sample_rate, mono=True)
    wave = torch.from_numpy(y).unsqueeze(0)
    with torch.inference_mode():
        emission, _ = model(wave)
    seconds_per_frame = wave.shape[1] / emission.shape[1] / bundle.sample_rate
    flat = [w for line in lines for w in line]
    transcript = [w["word"].replace("'", "") or "a" for w in flat]
    spans = aligner(emission[0], tokenizer(transcript))
    syllable_times = []
    k = 0
    for line in lines:
        times = []
        for w in line:
            chars = spans[k]
            offset = 0
            for n in w["syllables"]:
                idx = len(w["word"][:offset].replace("'", ""))
                times.append(chars[min(idx, len(chars) - 1)].start * seconds_per_frame)
                offset += n
            k += 1
        syllable_times.append(times)
    print("aligned", k, "words; score per word (mean):",
          round(float(np.mean([np.mean([c.score for c in s]) for s in spans])), 3), file=sys.stderr)

    json.dump(syllable_times, open(cache, "w"))

sr, HOP = 22050, 512
bars = np.array(score["bars"])
starts16 = np.array(score["starts"], dtype=float)
total_beats = int(starts16[-1] // 4)
if grid:
    first_beat, rec_bpm = (float(x) for x in grid.split(":"))
    print("grid: bar 1 at", first_beat, "s,", rec_bpm, "bpm", file=sys.stderr)

    def score_pos(t):
        return 4 * (t - first_beat) * rec_bpm / 60
else:
    acc, _ = librosa.load(acc_path, sr=sr, mono=True)
    tempo, beats = librosa.beat.beat_track(y=acc, sr=sr, hop_length=HOP, tightness=400,
                                           start_bpm=60 * total_beats / (bars[-1] - bars[0]))
    beat_t = librosa.frames_to_time(beats, sr=sr, hop_length=HOP)
    chroma = librosa.feature.chroma_cqt(y=acc, sr=sr, hop_length=HOP, bins_per_octave=36)
    rec = librosa.util.sync(chroma, beats, aggregate=np.median)[:, 1:]
    spb = (bars[-1] - bars[0]) / max(1, total_beats)
    sc = np.zeros((12, total_beats))
    def score_beat(t):
        return np.interp(t, bars, starts16 / 4)
    for midi, at, length in score["notes"]:
        b0 = score_beat(at); b1 = score_beat(at + max(length, 0.3))
        for k in range(int(b0), min(total_beats, int(np.ceil(b1)))):
            sc[int(midi) % 12, k] += np.exp(-(k - b0) / 3)
    norm = lambda m: m / (np.linalg.norm(m, axis=0, keepdims=True) + 1e-9)
    C = 1 - norm(sc).T @ norm(rec)
    D, wp = librosa.sequence.dtw(C=C, subseq=True, step_sizes_sigma=np.array([[1, 1], [1, 0], [0, 1]]),
                                 weights_add=np.array([0, 0.25, 0.25]), weights_mul=np.array([1, 1, 1]))
    wp = wp[::-1]
    print("beats: recording", rec.shape[1], "score", total_beats, "tempo", np.round(tempo, 1),
          "diagonal steps", round(float(np.mean((np.diff(wp[:, 0]) == 1) & (np.diff(wp[:, 1]) == 1))), 3), file=sys.stderr)
    rb = {}
    for s_i, r_i in wp:
        rb.setdefault(r_i, []).append(s_i)
    r_idx = np.array(sorted(rb)); s_idx = np.maximum.accumulate(np.array([min(rb[r]) for r in r_idx]))
    rec_beat_t = beat_t[: rec.shape[1]]

    steady_r = r_idx[0]
    for k in range(len(r_idx) - 8):
        if np.all(np.diff(r_idx[k:k + 9]) == 1) and np.all(np.diff(s_idx[k:k + 9]) == 1):
            steady_r = r_idx[k]
            break
    beat_period = float(np.median(np.diff(beat_t)))
    print("steady from recording beat", int(steady_r), "=", round(float(beat_t[steady_r]), 2), "s", file=sys.stderr)

    def score_pos(t):
        t_steady = rec_beat_t[steady_r]
        if t < t_steady:
            return score_pos(t_steady) - (t_steady - t) / beat_period * 4
        r = np.interp(t, rec_beat_t, np.arange(len(rec_beat_t)))
        whole = int(np.clip(np.floor(r), r_idx[0], r_idx[-1] - 1))
        s0 = np.interp(whole, r_idx, s_idx); s1 = np.interp(whole + 1, r_idx, s_idx)
        return 4 * (s0 + (r - whole) * max(s1 - s0, 0.25))

def place(t):
    p = score_pos(t)
    b = int(np.clip(np.searchsorted(starts16, p, side="right") - 1, 0, len(bars) - 2))
    return b, p - starts16[b], starts16[b + 1] - starts16[b]
out = []
for i, times in enumerate(syllable_times):
    tokens, last = [], None
    for t in times:
        b, pos, bar_len = place(t)
        pos = round(pos)
        if pos >= bar_len: b, pos = b + 1, 0
        if last and last[0] == b and pos <= last[1]: pos = last[1] + 0.5
        if pos >= (starts16[b + 1] - starts16[b]): pos = last[1] + (bar_len - last[1]) / 2
        tokens.append(f"{pos:g}" if last and last[0] == b else f"{b + 1}:{pos:g}")
        last = (b, pos)
    out.append(" ".join(tokens))
    print(f"line {i + 1:2d}: sung {times[0]:6.2f}-{times[-1]:6.2f} s -> {tokens[0]} .. {last[0] + 1}:{last[1]:g}", file=sys.stderr)
json.dump(out, open(out_path, "w"))
