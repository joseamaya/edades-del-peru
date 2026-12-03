#!/usr/bin/env python3
"""Stack two briefing-cast captures into one labelled before/after review sheet.

Usage:
  node scripts/shots_cast.mjs --mission=m_tambotoco --out=review/cast-after --scale=2
  node scripts/shots_cast.mjs --mission=m_tambotoco --out=review/cast-before --scale=2   # other tree
  python3 scripts/cast_sheet.py --before=review/cast-before.png --after=review/cast-after.png \
      --out=docs/media/ayar-portraits.webp

Requires Pillow (the trailer sheets have the same expectation).
"""

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
HEADER = 52


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--before', type=Path, required=True)
    parser.add_argument('--after', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--before-label', default='ANTES · el reparto en la briefing')
    parser.add_argument('--after-label', default='DESPUÉS · cada héroe con su kit y su corona')
    args = parser.parse_args()

    before = Image.open(args.before).convert('RGB')
    after = Image.open(args.after).convert('RGB')
    width = max(before.width, after.width)
    sheet = Image.new('RGB', (width, before.height + after.height + 2 * HEADER), (14, 12, 10))
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype(FONT, 30)

    draw.text((16, 12), args.before_label, font=font, fill=(255, 230, 120))
    sheet.paste(before, (0, HEADER))
    draw.text((16, HEADER + before.height + 10), args.after_label, font=font, fill=(255, 230, 120))
    sheet.paste(after, (0, HEADER + before.height + HEADER))

    args.out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(args.out, format='WEBP', quality=85, method=6)
    print(f'cast sheet {args.out} {sheet.size}')


if __name__ == '__main__':
    main()
