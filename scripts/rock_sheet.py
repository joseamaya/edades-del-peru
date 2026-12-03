#!/usr/bin/env python3
"""Compose the before/after sheet for the highland fieldstone prop.

The two inputs are `scripts/shots_rock.mjs` captures of the same seed and anchor, so they share the
camera and the cluster's screen point. The sheet carries the full frame (the player's framing) and a
crop enlarged 3.3x (the facets).

Usage:
  node scripts/shots_rock.mjs --anchor=110,120 --out=review/rock-before   # other tree
  node scripts/shots_rock.mjs --anchor=110,120 --out=review/rock-after
  python3 scripts/rock_sheet.py --before=review/rock-before.png --after=review/rock-after.png \\
      --out=docs/media/tambotoco-andes-rock.webp

Requires Pillow.
"""

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
HEADER = 46
FRAME_W = 792
CROP = 240
ZOOM = 3.3


def frame(path: Path) -> Image.Image:
    image = Image.open(path).convert('RGB')
    return image.resize((FRAME_W, round(image.height * FRAME_W / image.width)), Image.LANCZOS)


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
    parser.add_argument('--center', default='800,441', help='screen point of the rock cluster')
    parser.add_argument('--before-label', default='ANTES · tres icosaedros primitivos')
    parser.add_argument('--after-label', default='DESPUÉS · racimo de piedra de campo')
    args = parser.parse_args()

    cx, cy = (int(v) for v in args.center.split(','))
    before, after = frame(args.before), frame(args.after)
    crop_before, crop_after = crop(args.before, (cx, cy)), crop(args.after, (cx, cy))

    width = FRAME_W * 2 + 16
    height = HEADER + before.height + HEADER + crop_before.height
    sheet = Image.new('RGB', (width, height), (14, 12, 10))
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype(FONT, 24)

    draw.text((8, 12), args.before_label, font=font, fill=(255, 230, 120))
    draw.text((FRAME_W + 24, 12), args.after_label, font=font, fill=(255, 230, 120))
    sheet.paste(before, (0, HEADER))
    sheet.paste(after, (FRAME_W + 16, HEADER))

    top = HEADER + before.height + 8
    draw.text((8, top), 'El mismo racimo a 1600×900, ampliado ×3.3', font=font, fill=(200, 195, 185))
    top += HEADER - 8
    sheet.paste(crop_before, (0, top))
    sheet.paste(crop_after, (FRAME_W + 16, top))

    args.out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(args.out, format='WEBP', quality=86, method=6)
    print(f'rock sheet {args.out} {sheet.size}')


if __name__ == '__main__':
    main()
