#!/usr/bin/env python3
"""Compose the before/after sheet for the highland fieldstone prop.

The two inputs are `scripts/shots_rock.mjs` captures of the same seed and anchor, so they share the
camera and the cluster's screen point. The sheet carries the full frame (the player's framing) and a
crop enlarged 3.3x (the facets).

Usage:
  yarn shots:rock --anchor=110,120 --out=review/rock-before   # other tree
  yarn shots:rock --anchor=110,120 --out=review/rock-after
  python3 scripts/rock_sheet.py --before=review/rock-before.png --after=review/rock-after.png \\
      --out=docs/media/tambotoco-andes-rock.webp

The crop is centred on the screen point the capture wrote to `<image>.json`; `--center` overrides it for
a capture without the sidecar. Requires Pillow.
"""

import argparse
import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from compare_evidence import font  # noqa: E402

HEADER = 46
FRAME_W = 792
CROP = 240
ZOOM = 3.3


def center_of(image: Path, override: str | None) -> tuple[int, int]:
    if override:
        return tuple(int(v) for v in override.split(','))  # type: ignore[return-value]
    sidecar = image.with_suffix('.json')
    if not sidecar.exists():
        raise SystemExit(f'{image} has no {sidecar.name}; pass --center=x,y')
    point = json.loads(sidecar.read_text())['screen']
    return point['x'], point['y']


def frame(path: Path) -> tuple[Image.Image, tuple[int, int]]:
    image = Image.open(path).convert('RGB')
    size = image.size
    return image.resize((FRAME_W, round(image.height * FRAME_W / image.width)), Image.LANCZOS), size


def crop(path: Path, center: tuple[int, int]) -> Image.Image:
    image = Image.open(path).convert('RGB')
    half = CROP // 2
    box = (center[0] - half, center[1] - half, center[0] + half, center[1] + half)
    size = (round(CROP * ZOOM), round(CROP * ZOOM))
    return image.crop(box).resize(size, Image.LANCZOS)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--before', type=Path, required=True)
    parser.add_argument('--after', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--center', help='screen point of the rock cluster; defaults to the capture JSON')
    parser.add_argument('--before-label', default='ANTES · tres icosaedros primitivos')
    parser.add_argument('--after-label', default='DESPUÉS · racimo de piedra de campo')
    args = parser.parse_args()

    center = center_of(args.before, args.center)
    (before, source), (after, _) = frame(args.before), frame(args.after)
    crop_before, crop_after = crop(args.before, center), crop(args.after, center)

    width = FRAME_W * 2 + 16
    height = HEADER + before.height + HEADER + crop_before.height
    sheet = Image.new('RGB', (width, height), (14, 12, 10))
    draw = ImageDraw.Draw(sheet)

    draw.text((8, 12), args.before_label, font=font(24), fill=(255, 230, 120))
    draw.text((FRAME_W + 24, 12), args.after_label, font=font(24), fill=(255, 230, 120))
    sheet.paste(before, (0, HEADER))
    sheet.paste(after, (FRAME_W + 16, HEADER))

    top = HEADER + before.height + 8
    draw.text(
        (8, top),
        f'El mismo racimo a {source[0]}×{source[1]}, ampliado ×{ZOOM}',
        font=font(24),
        fill=(200, 195, 185),
    )
    top += HEADER - 8
    sheet.paste(crop_before, (0, top))
    sheet.paste(crop_after, (FRAME_W + 16, top))

    args.out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(args.out, format='WEBP', quality=86, method=6)
    print(f'rock sheet {args.out} {sheet.size}')


if __name__ == '__main__':
    main()
