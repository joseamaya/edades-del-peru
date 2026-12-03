#!/usr/bin/env python3
"""Build the mission-trailer contact sheets committed under `docs/media/mission-trailers/`.

The frames come from the rendered trailers in `review/mission-trailers-{16x9,9x16}/`; the before/after
sheet needs one captured opening per mission from `main` and one from the branch:

  git fetch origin
  git worktree add /tmp/before origin/main && ln -s "$PWD/node_modules" /tmp/before/node_modules
  (cd /tmp/before && node scripts/mission_trailer.mjs --mission=<ids> --format=16x9 --preview=1 \
      --only=apertura --dir=/tmp/before-frames)
  node scripts/mission_trailer.mjs --mission=<ids> --format=16x9 --preview=1 --only=apertura \
      --dir=/tmp/after-frames
  python3 scripts/trailer_sheets.py --before=/tmp/before-frames --after=/tmp/after-frames

The vertical-framing sheet compares the same two tall-format gameplay beats at mid-shot, before and after their
overrides, so it needs the same preview pairs captured with `--preview=3` (middle frame = `00001.jpg`):

  (cd /tmp/before && node scripts/mission_trailer.mjs --mission=m_miraflores,m6_chimu_inca --format=9x16 \
      --preview=3 --only=momento,juego --dir=/tmp/before-vertical)
  node scripts/mission_trailer.mjs --mission=m_miraflores,m6_chimu_inca --format=9x16 --preview=3 \
      --only=momento,juego --dir=/tmp/after-vertical
  python3 scripts/trailer_sheets.py --only=vertical-framing \
      --vertical-before=/tmp/before-vertical --vertical-after=/tmp/after-vertical

Requires ffmpeg and Pillow (the trailer music script has the same local-only expectations).
"""

import argparse
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
MEDIA = ROOT / 'docs/media/mission-trailers'
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
TILE = (720, 405)
CITY_MISSIONS = [
    ('m_cusco_1536', 'Cusco en llamas · 1536'),
    ('m6b_guerra_civil', 'La Guerra Civil · 1532'),
    ('m_lima', 'La Ciudad de los Reyes · 1535'),
    ('m_lima_1821', 'El cerco de Lima · 1821'),
    ('m_junta_cusco', 'La Junta del Cusco · 1814'),
    ('m7_tupac_amaru', 'La Gran Rebelión · 1780'),
    ('m_miraflores', 'Los reductos · 1881'),
    ('m_tarapaca', 'La quebrada · 1879'),
    ('m_vilcabamba', 'El último Inca · 1572'),
    ('m4_wari', 'El Horizonte Medio · 600–1000'),
    ('m5_yahuar_pampa', 'Yahuar Pampa · 1438'),
]

# The two tall-format gameplay beats that carry a vertical override.
VERTICAL_BEATS = [
    ('m_miraflores', 'momento', 'Los reductos'),
    ('m6_chimu_inca', 'juego', 'La Guerra del Norte'),
]


def load_plan():
    return json.loads((ROOT / 'scripts/mission-trailers.json').read_text())


def frame(video: Path, seconds: float, out: Path) -> Image.Image:
    subprocess.run(
        ['ffmpeg', '-y', '-v', 'error', '-ss', str(seconds), '-i', str(video), '-frames:v', '1', '-q:v', '2', str(out)],
        check=True,
    )
    return Image.open(out).convert('RGB')


def font(size: int):
    return ImageFont.truetype(FONT, size)


def label(draw, x, y, width, height, text, size=20, height_px=32):
    draw.rectangle([x, y + height - height_px, x + width, y + height], fill=(0, 0, 0))
    draw.text((x + 10, y + height - height_px + 4), text, font=font(size), fill=(255, 230, 120))


def posters(plan):
    for fmt, cols, (tw, th), size in (('16x9', 4, (480, 270), 16), ('9x16', 7, (200, 356), 13)):
        ids = list(plan['missions'])
        rows = (len(ids) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * tw, rows * th), 'black')
        draw = ImageDraw.Draw(sheet)
        for i, mid in enumerate(ids):
            img = frame(ROOT / f'review/mission-trailers-{fmt}/{mid}.mp4', 12, Path(f'/tmp/poster-{fmt}-{mid}.jpg'))
            sheet.paste(img.resize((tw, th)), ((i % cols) * tw, (i // cols) * th))
            draw.text(
                ((i % cols) * tw + 5, (i // cols) * th + 3),
                f'{plan["missions"][mid]["number"]}. {plan["missions"][mid]["title"]}',
                font=font(size),
                fill=(255, 230, 120),
                stroke_width=2,
                stroke_fill='black',
            )
        sheet.save(MEDIA / f'posters-{fmt}.webp', format='WEBP', quality=78, method=6)


def before_after(plan, before: Path, after: Path):
    tw, th = TILE
    sheet = Image.new('RGB', (2 * tw, len(CITY_MISSIONS) * th), 'black')
    draw = ImageDraw.Draw(sheet)
    for r, (mid, text) in enumerate(CITY_MISSIONS):
        for col, (tag, base) in enumerate((('ANTES', before), ('DESPUÉS', after))):
            img = Image.open(base / mid / 'apertura' / '00000.jpg').convert('RGB')
            sheet.paste(img.resize((tw, th)), (col * tw, r * th))
            label(draw, col * tw, r * th, tw, th, f'{tag} · {text}')
    sheet.save(MEDIA / 'cities-before-after.webp', format='WEBP', quality=82, method=6)


def openings(plan):
    tw, th = TILE
    cols = 4
    rows = (len(CITY_MISSIONS) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * tw, rows * th), 'black')
    draw = ImageDraw.Draw(sheet)
    for i, (mid, _) in enumerate(CITY_MISSIONS):
        img = frame(ROOT / f'review/mission-trailers-16x9/{mid}.mp4', 2.2, Path(f'/tmp/opening-{mid}.jpg'))
        x, y = (i % cols) * tw, (i // cols) * th
        sheet.paste(img.resize((tw, th)), (x, y))
        label(draw, x, y, tw, th, plan['missions'][mid]['title'], size=15, height_px=26)
    sheet.save(MEDIA / 'cities-aperturas.webp', format='WEBP', quality=80, method=6)


def vertical_framing(before: Path, after: Path):
    tw, th = 300, 533
    cols = 2 * len(VERTICAL_BEATS)
    sheet = Image.new('RGB', (cols * tw, th), 'black')
    draw = ImageDraw.Draw(sheet)
    for beat, (mid, shot, text) in enumerate(VERTICAL_BEATS):
        for side, (tag, base) in enumerate((('ANTES', before), ('DESPUÉS', after))):
            img = Image.open(base / mid / shot / '00001.jpg').convert('RGB')
            x = (beat * 2 + side) * tw
            sheet.paste(img.resize((tw, th)), (x, 0))
            label(draw, x, 0, tw, th, f'{tag} · {text}', size=14, height_px=26)
    sheet.save(MEDIA / 'vertical-framing.webp', format='WEBP', quality=82, method=6)


def lima_eras(traza: Path):
    tw, th = TILE
    tiles = [
        ('Lima 1535 · traza fundacional', Image.open(traza).convert('RGB')),
        ('Lima 1536 · El cerco', frame(ROOT / 'review/mission-trailers-16x9/m_lima.mp4', 9, Path('/tmp/era-1536.jpg'))),
        (
            'Lima 1821 · ciudad',
            frame(ROOT / 'review/mission-trailers-16x9/m_lima_1821.mp4', 2.2, Path('/tmp/era-1821.jpg')),
        ),
    ]
    sheet = Image.new('RGB', (3 * tw, th), 'black')
    draw = ImageDraw.Draw(sheet)
    for i, (text, img) in enumerate(tiles):
        sheet.paste(img.resize((tw, th)), (i * tw, 0))
        label(draw, i * tw, 0, tw, th, text, height_px=30)
    sheet.save(MEDIA / 'lima-eras.webp', format='WEBP', quality=82, method=6)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--before', type=Path, help='directory of the `main` apertura frames, one per mission')
    parser.add_argument('--after', type=Path, help='directory of this branch’s apertura frames')
    parser.add_argument('--lima-traza', type=Path, help='still of Lima 1535 in its `traza` phase')
    parser.add_argument('--vertical-before', type=Path, help='`main` frames of the two tall-format beats')
    parser.add_argument('--vertical-after', type=Path, help='branch frames of the two tall-format beats')
    parser.add_argument(
        '--only', choices=['posters', 'before-after', 'openings', 'lima-eras', 'vertical-framing']
    )
    args = parser.parse_args()
    plan = load_plan()
    MEDIA.mkdir(parents=True, exist_ok=True)
    if args.only in (None, 'posters'):
        posters(plan)
    if args.only in (None, 'before-after'):
        if not (args.before and args.after):
            parser.error('--before and --after are required for the before/after sheet')
        before_after(plan, args.before, args.after)
    if args.only in (None, 'openings'):
        openings(plan)
    if args.only in (None, 'lima-eras'):
        if not args.lima_traza:
            parser.error('--lima-traza is required for the Lima eras sheet')
        lima_eras(args.lima_traza)
    if args.only in (None, 'vertical-framing'):
        if not (args.vertical_before and args.vertical_after):
            parser.error('--vertical-before and --vertical-after are required for the vertical framing sheet')
        vertical_framing(args.vertical_before, args.vertical_after)
    print('sheets written to', MEDIA)


if __name__ == '__main__':
    main()
