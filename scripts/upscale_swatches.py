"""Upscale Redline clrchart swatches without wrecking their colour.

Leather photos (100x60) -> 512x512 RGB webp
Stripe strips (20x60)   -> 128x512 RGB webp

Keeps the source hue/saturation. Only soft-blends edges for RepeatWrapping.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "public" / "clrchart" / "_source"
OUT = ROOT / "public" / "clrchart"

LEATHER_SIZE = 512
STRIPE_W, STRIPE_H = 128, 512


def ease(t: float) -> float:
    return t * t * (3.0 - 2.0 * t)


def edge_wrap(im: Image.Image, blend: int) -> Image.Image:
    """Feather opposite edges into each other. Colour stays intact."""
    arr = np.asarray(im.convert("RGB"), dtype=np.float32)
    h, w, _ = arr.shape
    blend = max(4, min(blend, w // 3, h // 3))
    out = arr.copy()
    for i in range(blend):
        t = ease((i + 1) / (blend + 1))
        out[:, i] = (1 - t) * arr[:, w - blend + i] + t * arr[:, i]
        out[:, w - 1 - i] = (1 - t) * arr[:, blend - 1 - i] + t * arr[:, w - 1 - i]
        out[i, :] = (1 - t) * arr[h - blend + i, :] + t * arr[i, :]
        out[h - 1 - i, :] = (1 - t) * arr[blend - 1 - i, :] + t * arr[h - 1 - i, :]
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB")


def enrich(im: Image.Image, amount: float) -> Image.Image:
    """Mild sharpen only — no colour remap."""
    detail = im.filter(ImageFilter.UnsharpMask(radius=1.1, percent=70, threshold=3))
    base = np.asarray(im, dtype=np.float32)
    hi = np.asarray(detail, dtype=np.float32)
    mix = np.clip(base * (1 - amount) + hi * amount, 0, 255).astype(np.uint8)
    return Image.fromarray(mix, "RGB")


def process_leather(im: Image.Image) -> Image.Image:
    sized = im.resize((LEATHER_SIZE, LEATHER_SIZE), Image.Resampling.LANCZOS)
    seamless = edge_wrap(sized, blend=40)
    return enrich(seamless, 0.22)


def process_stripe(im: Image.Image) -> Image.Image:
    sized = im.resize((STRIPE_W, STRIPE_H), Image.Resampling.LANCZOS)
    seamless = edge_wrap(sized, blend=14)
    return enrich(seamless, 0.15)


def process_one(path: Path) -> tuple[str, tuple[int, int]]:
    im = Image.open(path).convert("RGB")
    stripe = path.name.upper().startswith("STRIPE")
    polished = process_stripe(im) if stripe else process_leather(im)
    polished.save(OUT / path.name, "WEBP", quality=92, method=6)
    return path.name, polished.size


def main() -> None:
    if not SRC.exists():
        raise SystemExit(f"missing source folder: {SRC}")
    files = sorted(SRC.glob("*.webp"))
    print(f"processing {len(files)} swatches -> {OUT}")
    for i, path in enumerate(files, 1):
        name, size = process_one(path)
        if i % 20 == 0 or i == len(files):
            print(f"  {i}/{len(files)} {name} {size}")
    print("done")


if __name__ == "__main__":
    main()
