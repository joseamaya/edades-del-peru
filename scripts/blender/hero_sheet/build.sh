#!/bin/sh
# Build a hero GLB from a reference sheet (the sheet never goes in the repo).
# Usage: HERO_SHEET=/path/to/sheet.png yarn models:hero-sheet <hero_id>
#        (config: scripts/blender/heroes/<hero_id>.json; guide: docs/art/heroes-from-sheet.md)
# Needs Blender 4.2+ on PATH and python3 with numpy, scipy and Pillow. Work files go to $HERO_WORK
# (default review/hero_sheet/<hero_id>/). STEPS=segment,measure stops early (see the guide).
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
HERO_ID=${1:-$HERO_ID}
: "${HERO_ID:?pass the hero id (a config in scripts/blender/heroes/)}"
: "${HERO_SHEET:?set HERO_SHEET to the reference sheet}"
export HERO_ID HERO_SHEET
STEPS=${STEPS:-segment,stage_a,fit,assemble,uv,bake,export}
has() { case ",$STEPS," in *",$1,"*) return 0 ;; esac; return 1; }
blender_run() { blender --background --python "$HERE/$1" 2>&1 | grep -E "^(STAGE_A|CURL|THUMB|FIST|UV|EXPORTED|rest)|Error|Traceback" || true; }
if has segment; then python3 "$HERE/segment.py"; python3 "$HERE/measure.py"; fi
if has stage_a; then blender_run stage_a.py; python3 "$HERE/align.py"; python3 "$HERE/check.py" stage_a; fi
if has fit; then python3 "$HERE/run_fit.py"; python3 "$HERE/check.py" stage_b; fi
if has assemble; then python3 "$HERE/build_c.py"; python3 "$HERE/check.py" stage_c; fi
if has uv; then blender_run uv.py; fi
if has bake; then python3 "$HERE/bake.py"; fi
if has preview; then blender_run preview.py; fi
if has export; then
  blender_run final.py
  OUT=$(python3 -c "import json,sys; print(json.load(open('$HERE/../heroes/$HERO_ID.json'))['out'])")
  node "$HERE/../../simplify_human_base.mjs" --file="$OUT" --hero
fi
