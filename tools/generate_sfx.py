#!/usr/bin/env python3
"""
『대한민국 1999 — 기묘한 여행』 효과음 생성기 (DSP + ffmpeg)
"""
import math
import random
import struct
import subprocess
from pathlib import Path

RATE = 24000
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets/audio"
OUT.mkdir(parents=True, exist_ok=True)
rng = random.Random(1999)


def tone(f: float, t: float) -> float:
    return math.sin(2 * math.pi * f * t)


def env(t: float, start: float, length: float) -> float:
    if t < start or t >= start + length:
        return 0.0
    v = (t - start) / length
    return min(1.0, v * 20.0) * (1.0 - v) ** 2


def render_ogg(out_path: Path, duration: float, fn, af: str = "highpass=f=70,loudnorm=I=-20:TP=-2:LRA=7"):
    pcm = bytearray()
    total = round(duration * RATE)
    for n in range(total):
        v = max(-1.0, min(1.0, fn(n / RATE)))
        pcm.extend(struct.pack("<h", round(v * 32767)))
    subprocess.run(
        [
            "ffmpeg", "-loglevel", "error", "-y",
            "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0",
            "-af", af,
            "-ac", "2", "-c:a", "vorbis", "-strict", "-2", "-q:a", "4",
            str(out_path),
        ],
        input=pcm,
        check=True,
    )
    print(f"[SFX] {out_path.relative_to(ROOT)} ({out_path.stat().st_size} bytes)")


# 1. sfx_choice.ogg: 따뜻한 책장 넘김 / 선택지 클릭음
render_ogg(
    OUT / "sfx_choice.ogg",
    0.14,
    lambda t: (
        0.20 * (rng.random() * 2 - 1) * env(t, 0.0, 0.08)
        + 0.22 * tone(540 - 120 * t, t) * math.exp(-32 * t)
    ),
)

# 2. sfx_smoke.ogg: 연기가 스르륵 피어오르는 부드러운 속삭임
render_ogg(
    OUT / "sfx_smoke.ogg",
    0.45,
    lambda t: 0.14 * (rng.random() * 2 - 1) * env(t, 0.02, 0.42),
    af="lowpass=f=650,highpass=f=110,loudnorm=I=-24:TP=-3:LRA=8",
)

# 3. sfx_type.ogg: 90년대 기계식 타자기 / 키보드 타건음
render_ogg(
    OUT / "sfx_type.ogg",
    0.055,
    lambda t: (0.28 * (rng.random() * 2 - 1) + 0.22 * tone(1420, t)) * math.exp(-65 * t),
)

# 4. sfx_item.ogg: 유품/단서 획득 맑은 종소리
render_ogg(
    OUT / "sfx_item.ogg",
    0.65,
    lambda t: (
        0.22 * tone(784.0, t) * env(t, 0.0, 0.35)
        + 0.24 * tone(1174.66, t) * env(t, 0.09, 0.50)
    ),
)

# 5. sfx_ending.ogg: 엔딩 여운을 남기는 잔잔한 화음
render_ogg(
    OUT / "sfx_ending.ogg",
    1.5,
    lambda t: (
        0.20 * tone(392.0, t) * env(t, 0.0, 1.4)
        + 0.18 * tone(493.88, t) * env(t, 0.12, 1.3)
        + 0.20 * tone(587.33, t) * env(t, 0.24, 1.2)
    ),
)
