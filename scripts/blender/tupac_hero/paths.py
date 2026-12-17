"""Shared locations: the reference sheet stays outside the repo and is passed in by path."""

import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
WORK = os.environ.get('TUPAC_WORK', os.path.join(ROOT, 'review', 'tupac_hero')).rstrip('/') + '/'
SHEET = os.environ.get('TUPAC_SHEET', WORK + 'sheet.png')
os.makedirs(WORK + 'debug', exist_ok=True)
