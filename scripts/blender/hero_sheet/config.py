"""The hero being built: its JSON config (scripts/blender/heroes/<HERO_ID>.json), the sheet and the work folder.

HERO_ID picks the config. HERO_SHEET is the reference sheet (it never goes in the repo); HERO_WORK is the
folder for intermediate files (default review/hero_sheet/<id>/).
"""

import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
HERO_ID = os.environ.get('HERO_ID', '')
if not HERO_ID:
    raise SystemExit('set HERO_ID to a config in scripts/blender/heroes/ (e.g. HERO_ID=tupac_amaru)')
with open(os.path.join(ROOT, 'scripts', 'blender', 'heroes', HERO_ID + '.json'), encoding='utf-8') as fh:
    CFG = json.load(fh)
if os.environ.get('HERO_DRAFT'):  # a quick look while tuning a config: a quarter of the texels
    CFG['bake']['size'] = CFG['bake']['ship_size'] = 1024
WORK = os.environ.get('HERO_WORK', os.path.join(ROOT, 'review', 'hero_sheet', HERO_ID)).rstrip('/') + '/'
SHEET = os.environ.get('HERO_SHEET', WORK + 'sheet.png')
os.makedirs(WORK + 'debug', exist_ok=True)
