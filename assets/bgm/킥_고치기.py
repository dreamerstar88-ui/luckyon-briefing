# 17 · 18회차 배경음악을 만든 코드(2026-12-25) — 원래 곡에서 드럼 갈래의 몫만 줄인다
#   python -I assets/bgm/킥_고치기.py <원래 곡을 푼 wav> <드럼 갈래 flac(힉스필드 separate_stems four)> <저장할 폴더>
import sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
x, sr = sf.read(sys.argv[1]); d, _ = sf.read(sys.argv[2]); n = min(len(x), len(d)); x, d = x[:n], d[:n]
low = sosfilt(butter(2, 110, 'low', fs=sr, output='sos'), d, axis=0)            # 킥의 낮은 울림
top = d - sosfilt(butter(1, 350, 'low', fs=sr, output='sos'), d, axis=0)
for name, a in {'ep17-kick-down': x - .5 * d,                                   # 드럼 전체 -6dB
                'ep18-low-thump': x - d + low + .25 * (d - low) + .25 * top}.items():   # 울림은 그대로 · 110~350Hz -12dB · 그 위 -6dB
    sf.write(f'{sys.argv[3]}/lyria-build-v1_{name}.flac', a / max(1, np.abs(a).max() / .98), sr, subtype='PCM_16')
