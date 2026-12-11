#!/usr/bin/env python3
import base64
import json
import urllib.request
from pathlib import Path
from PIL import Image
import io

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = json.loads((ROOT / "docs/IMAGE_PROMPTS.json").read_text(encoding="utf-8"))
URL = "http://127.0.0.1:7860/sdapi/v1/txt2img"

for item in MANIFEST["images"]:
    out = ROOT / item["out"]
    out.parent.mkdir(parents=True, exist_ok=True)
    if out.exists() and out.stat().st_size > 2048:
        print(f"[SKIP] {item['id']}")
        continue
    payload = {
        "prompt": item["prompt"],
        "negative_prompt": "text, watermark, signature, logo, frame, border, modern skyscrapers, anime, blurry, deformed",
        "width": item["width"],
        "height": item["height"],
        "steps": 6,
        "cfg_scale": 1.0,
        "sampler_name": "UniPC Trailing",
        "seed": item["seed"],
    }
    req = urllib.request.Request(
        URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=240) as resp:
        res = json.loads(resp.read().decode("utf-8"))
    raw = base64.b64decode(res["images"][0].split(",")[-1])
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    im.save(out, "WEBP", quality=86, method=6)
    print(f"[GEN] {item['id']} -> {item['out']} ({out.stat().st_size} bytes)", flush=True)
