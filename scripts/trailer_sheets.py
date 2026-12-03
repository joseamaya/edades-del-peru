#!/usr/bin/env python3
"""Build the mission-trailer contact sheets committed under `docs/media/mission-trailers/`.

The frames come from the rendered trailers in `review/mission-trailers-{16x9,9x16}/`. The two comparison
sheets need the same frames captured from a reference tree and from this one; `--from-git` films the before
side in a temporary worktree, the after side here, and cleans up:

  yarn trailer:sheets --only=before-after --from-git
  yarn trailer:sheets --only=vertical-framing --from-git

`--from-git` defaults to `origin/main`; pass a ref to compare against another tree, and note that a bare run
skips the comparison sheets so it never re-shoots historical evidence against the current branch. To reuse
frames you already captured, give the directories instead: `--before`/`--after` for the 16:9 openings and
`--vertical-before`/`--vertical-after` for the tall gameplay beats (mid-shot, `00001.jpg`).
`lima-eras.webp` needs a still of Lima 1535 in its `traza` phase (`--lima-traza`).

Requires ffmpeg and Pillow (the trailer music script has the same local-only expectations).
"""

import argparse
import json
import os
import subprocess
import tempfile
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


def resolve_ref(ref: str, parser) -> str:
    """Fetch best-effort, resolve `ref` to a commit and refuse a comparison against this very commit."""
    env = {**os.environ, 'GIT_TERMINAL_PROMPT': '0'}
    try:
        fetched = subprocess.run(
            ['git', 'fetch', '--quiet', '--no-tags', 'origin'], cwd=ROOT, env=env, timeout=60, check=False
        )
    except subprocess.TimeoutExpired:
        fetched = None
    if fetched is None or fetched.returncode != 0:
        print('could not fetch origin; comparing against the local ref')
    commit = subprocess.run(
        ['git', 'rev-parse', '--verify', f'{ref}^{{commit}}'], cwd=ROOT, capture_output=True, text=True
    )
    head = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True)
    if commit.returncode != 0:
        parser.error(f'--from-git cannot resolve {ref!r}')
    sha = commit.stdout.strip()
    if sha == head.stdout.strip():
        parser.error(f'--from-git {ref} resolves to HEAD; the comparison would be empty')
    print(f'comparing against {ref} ({sha[:8]})')
    return sha


def capture(tmp: Path, commit: str, *, fmt: str, shots: list[str], missions: list[str], preview: int):
    """Film the shots from `ref` (in a temporary worktree) and from this tree; returns both frame directories."""
    tmp.mkdir(parents=True, exist_ok=True)
    worktree = tmp / 'tree'
    command = [
        'node',
        'scripts/mission_trailer.mjs',
        f'--mission={",".join(missions)}',
        f'--format={fmt}',
        f'--preview={preview}',
        f'--only={",".join(shots)}',
    ]
    subprocess.run(['git', 'worktree', 'add', '--detach', str(worktree), commit], cwd=ROOT, check=True)
    try:
        (worktree / 'node_modules').symlink_to(ROOT / 'node_modules')
        subprocess.run([*command, f'--dir={tmp / "before"}'], cwd=worktree, check=True)
    finally:
        # Best effort: a cleanup failure must not hide the capture error.
        subprocess.run(['git', 'worktree', 'remove', '--force', str(worktree)], cwd=ROOT, check=False)
    subprocess.run([*command, f'--dir={tmp / "after"}'], cwd=ROOT, check=True)
    return tmp / 'before', tmp / 'after'


def pair(
    scratch: tempfile.TemporaryDirectory,
    args,
    parser,
    *,
    fmt,
    shots,
    missions,
    preview,
    before,
    after,
    flags,
    sheet,
):
    """The comparison frames: explicit directories win, otherwise both sides are captured from `--from-git`."""
    if bool(before) != bool(after):
        parser.error(f'{flags[0]} and {flags[1]} go together for the {sheet} sheet')
    if before and after:
        return before, after
    if not args.from_git:
        if args.only is None:
            # A bare run must not re-shoot a historical sheet against the current branch.
            print(f'skipping the {sheet} sheet: pass --from-git or both directories')
            return None
        parser.error(f'{flags[0]}/{flags[1]} (or --from-git) are required for the {sheet} sheet')
    return capture(Path(scratch.name), args.from_git, fmt=fmt, shots=shots, missions=missions, preview=preview)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--before', type=Path, help='directory of the `origin/main` apertura frames, one per mission')
    parser.add_argument('--after', type=Path, help='directory of this branch’s apertura frames')
    parser.add_argument('--lima-traza', type=Path, help='still of Lima 1535 in its `traza` phase')
    parser.add_argument('--vertical-before', type=Path, help='`origin/main` frames of the two tall-format beats')
    parser.add_argument('--vertical-after', type=Path, help='branch frames of the two tall-format beats')
    parser.add_argument(
        '--from-git',
        nargs='?',
        const='origin/main',
        help='capture both sides from this ref in a temporary worktree (default: origin/main)',
    )
    parser.add_argument(
        '--only', choices=['posters', 'before-after', 'openings', 'lima-eras', 'vertical-framing']
    )
    args = parser.parse_args()
    plan = load_plan()
    MEDIA.mkdir(parents=True, exist_ok=True)
    with_dirs = (args.before and args.after, args.vertical_before and args.vertical_after)
    needs_capture = (args.only in (None, 'before-after') and not with_dirs[0]) or (
        args.only in (None, 'vertical-framing') and not with_dirs[1]
    )
    # Only resolve the ref when a sheet actually needs filming from it.
    if args.from_git and needs_capture:
        args.from_git = resolve_ref(args.from_git, parser)
    scratch = tempfile.TemporaryDirectory(prefix='trailer-sheets-') if args.from_git else None
    if args.only in (None, 'posters'):
        posters(plan)
    if args.only in (None, 'before-after'):
        frames = pair(
            scratch,
            args,
            parser,
            fmt='16x9',
            shots=['apertura'],
            missions=[mid for mid, _ in CITY_MISSIONS],
            preview=1,
            before=args.before,
            after=args.after,
            flags=('--before', '--after'),
            sheet='before/after',
        )
        if frames:
            before_after(plan, *frames)
    if args.only in (None, 'openings'):
        openings(plan)
    if args.only in (None, 'lima-eras'):
        if args.lima_traza:
            lima_eras(args.lima_traza)
        elif args.only == 'lima-eras':
            parser.error('--lima-traza is required for the Lima eras sheet')
        else:
            print('skipping the Lima eras sheet: no --lima-traza still')
    if args.only in (None, 'vertical-framing'):
        frames = pair(
            scratch,
            args,
            parser,
            fmt='9x16',
            shots=['momento', 'juego'],
            missions=[mid for mid, _, _ in VERTICAL_BEATS],
            preview=3,
            before=args.vertical_before,
            after=args.vertical_after,
            flags=('--vertical-before', '--vertical-after'),
            sheet='vertical framing',
        )
        if frames:
            vertical_framing(*frames)
    if scratch:
        scratch.cleanup()
    print('sheets written to', MEDIA)


if __name__ == '__main__':
    main()
