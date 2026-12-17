#!/bin/sh
# Rebuild src/assets/models/tupac_amaru_hero.glb from the reference sheet (not in the repo).
# Usage: TUPAC_SHEET=/path/to/sheet.png yarn models:tupac
# Needs Blender 4.2+ on PATH and python3 with numpy, scipy and Pillow. Work files go to $TUPAC_WORK
# (default review/tupac_hero/). See docs/development.md.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
: "${TUPAC_SHEET:?set TUPAC_SHEET to the 1536x1024 reference sheet}"
export TUPAC_SHEET
blender_run() { blender --background --python "$HERE/$1" 2>&1 | grep -E "^(STAGE_A|CURL|THUMB|UV|EXPORTED|rest)|Error|Traceback" || true; }
python3 "$HERE/segment.py"
blender_run stage_a.py
python3 "$HERE/run_fit.py"
python3 "$HERE/build_c.py"
blender_run uv.py
python3 "$HERE/bake.py"
blender_run final.py
node "$HERE/../../simplify_caral_worker.mjs" --file=src/assets/models/tupac_amaru_hero.glb --hero
