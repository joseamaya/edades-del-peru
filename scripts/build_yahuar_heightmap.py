#!/usr/bin/env python3
"""Generate Yahuar Pampa's heightfield (m5, `chanca_site`, 320 m map) with the Caral look.

The base is the Cusco relief the game already authors over the shared Chanca field (`yahuarRelief.ts`:
Sacsayhuamán, Carmenca, the andenes, the kancha platforms, the plaza and the battle pampa). This script dumps
it with `scripts/dump_yahuar_base.ts`, then adds what Caral, Tambotoco and Moche have: eroded relief on the open
hills (the ridges round the valley and the outer flanks of Sacsayhuamán and Carmenca), rocks from that relief,
and regional ground paint with variants. The shields, platforms, andenes, mission points and routes keep their
authored heights. Vilcabamba keeps the Chanca field untouched.

A full run reshapes every hill, because the erosion depends on the mission's points. After changing one platform,
`--patch=minX,minZ,maxX,maxZ` (world metres) rewrites only the protected heights inside that rectangle; the hills,
the paint and the rocks stay byte for byte. `--west` rewrites the heights and the paint of the pampa's western
bank (`yahuarWestWeight`) and of the vale under Carmenca (`yahuarValeWeight`), and leaves everything else.
"""

from __future__ import annotations

import base64
import json
import math
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

import terrain_lib
from reencode_heightmaps import encode, reencode_file

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/model/defs/yahuarHeightmap.ts'
# Deepest gully the erosion may cut and highest fan it may build (metres).
MAX_CUT = 2.0
MAX_FILL = 0.9


def smoothstep(a: float, b: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3.0 - 2.0 * t)


def load_base() -> dict:
    with tempfile.TemporaryDirectory() as tmp:
        out = Path(tmp) / 'yahuar_base.json'
        subprocess.run(['npx', 'tsx', 'scripts/dump_yahuar_base.ts', str(out)], cwd=ROOT, check=True)
        return json.loads(out.read_text())


BASE = load_base()
N = BASE['n']
SIZE = float(BASE['worldSize'])
GROUND_SIZE = BASE['groundSize']
CELL = SIZE / (N - 1)


def patch(rect: str) -> None:
    """Copy the authored heights into the committed field where they are protected inside `rect`."""
    x0, z0, x1, z1 = (float(v) for v in rect.split(','))
    values = list(BASE['committed'])
    changed = 0
    for i, height in enumerate(BASE['heights']):
        x, z = (i % N) * CELL, (i // N) * CELL
        if not (x0 <= x <= x1 and z0 <= z <= z1):
            continue
        weight = BASE['protect'][i]
        value = round(values[i] + (height * 1000.0 - values[i]) * weight)
        if abs(value - values[i]) > 30:
            values[i] = value
            changed += 1
    text = OUT.read_text()
    text, count = re.subn(r"const B64 =\s*'[^']+';", f"const B64 =\n  '{encode(values)}';", text, count=1)
    if count != 1:
        raise SystemExit('B64 block not found')
    OUT.write_text(text)
    print(f'patched {changed} heights in {OUT.name}')


def trodden_paint(weights: np.ndarray, trodden: np.ndarray) -> np.ndarray:
    """Patches of trodden earth over (grass, dirt, sand, rock) shares."""
    out = weights.copy()
    out[..., 0] *= 1.0 - 0.3 * trodden
    out[..., 1] += 0.35 * trodden
    return out / out.sum(axis=-1, keepdims=True)


def west() -> None:
    """Lay the western bank and the vale under Carmenca over the committed field: their heights and their paint."""
    weight = np.array(BASE['west']).reshape(N, N)
    old = np.array(BASE['committed'], dtype=np.float64).reshape(N, N)
    new = np.array(BASE['heights']).reshape(N, N) * 1000.0
    values = np.where(weight > 0, np.round(new), old).astype(int)

    texel = SIZE / GROUND_SIZE
    axis = (np.arange(GROUND_SIZE) + 0.5) * texel
    zz, xx = np.meshgrid(axis, axis, indexing='ij')
    near = np.clip(np.round(axis / CELL).astype(int), 0, N - 1)
    inside = weight[np.ix_(near, near)] > 0
    mottle = terrain_lib.smoothstep(-0.2, 0.5, terrain_lib.fbm(xx / 11.0, zz / 11.0, 4, seed=337))
    painted = trodden_paint(np.array(BASE['ground']).reshape(GROUND_SIZE, GROUND_SIZE, 4) / 255.0, mottle)
    before = np.array(BASE['committedGround'], dtype=np.uint8).reshape(GROUND_SIZE, GROUND_SIZE, 4)
    levels = np.clip(np.round(painted * 15) * 17, 0, 255).astype(int)
    iz, ix = np.indices(inside.shape)
    top = painted.argmax(axis=-1)
    levels[iz, ix, top] = np.clip(levels[iz, ix, top] + 255 - levels.sum(axis=-1), 0, 255)
    ground = np.where(inside[..., None], levels, before).astype(np.uint8)

    text = OUT.read_text()
    text, heights = re.subn(r"const B64 =\s*'[^']+';", f"const B64 =\n  '{encode([int(v) for v in values.ravel()])}';", text, count=1)
    paint = base64.b64encode(ground.tobytes()).decode('ascii')
    text, grounds = re.subn(
        r"(export const YAHUAR_GROUND = Uint8Array\.from\(\s*atob\(\s*)'[^']+'", lambda m: f"{m.group(1)}'{paint}'", text, count=1
    )
    if heights != 1 or grounds != 1:
        raise SystemExit('data blocks not found')
    OUT.write_text(text)
    print(f'west bank and vale: {int((values != old).sum())} heights, {int((ground != before).any(axis=-1).sum())} texels')


for arg in sys.argv[1:]:
    if arg == '--west':
        west()
        sys.exit(0)
    if arg.startswith('--patch='):
        patch(arg.split('=', 1)[1])
        sys.exit(0)


def keep_grid() -> np.ndarray:
    """1 where the relief may change the ground, 0 on the protected shape and round the mission's points."""
    coords = np.arange(N) * CELL
    zz, xx = np.meshgrid(coords, coords, indexing='ij')
    keep = 1.0 - np.array(BASE['protect'], dtype=np.float64).reshape(N, N)
    for px, pz in BASE['points']:
        d = np.hypot(xx - px, zz - pz)
        keep *= terrain_lib.smoothstep(10.0, 18.0, d)
    for ax, az, bx, bz, width in BASE['routes']:
        vx, vz = bx - ax, bz - az
        t = np.clip(((xx - ax) * vx + (zz - az) * vz) / max(1e-6, vx * vx + vz * vz), 0.0, 1.0)
        d = np.hypot(xx - (ax + vx * t), zz - (az + vz * t))
        keep *= terrain_lib.smoothstep(width + 6.0, width + 12.0, d)
    return np.clip(keep, 0.0, 1.0)


class Relief:
    """The authored base heights plus fractal relief and erosion on the open hills."""

    def __init__(self) -> None:
        coords = np.arange(N) * CELL
        zz, xx = np.meshgrid(coords, coords, indexing='ij')
        self.base_grid = np.array(BASE['heights'], dtype=np.float64).reshape(N, N)
        keep = keep_grid()
        # The hills: the ridges round the valley and the high flanks, well above the pampa (about 3-5 m).
        hills = keep * terrain_lib.smoothstep(7.0, 10.5, self.base_grid)

        wx, wz = terrain_lib.warp(xx / 34.0, zz / 34.0, 0.55, 0.6, seed=301)
        crests = terrain_lib.ridged(wx, wz, 5, seed=307) - 0.42
        rough = terrain_lib.fbm(xx / 13.0, zz / 13.0, 4, seed=311)
        relief = hills * (6.0 * crests + 1.4 * rough)
        # The open pampa keeps a gentle swell: level enough to fight on, not a table.
        swell = keep * (1.0 - hills) * (
            0.22 * terrain_lib.fbm(xx / 24.0, zz / 24.0, 3, seed=313)
            + 0.04 * terrain_lib.fbm(xx / 4.0, zz / 4.0, 2, seed=317)
        )
        shaped = self.base_grid + relief + swell

        eroded = terrain_lib.hydraulic_erosion(shaped, 60000, seed=331, spawn=hills + 0.02, radius=2, max_steps=80)
        eroded = terrain_lib.thermal_erosion(eroded, CELL, talus=1.1, iterations=12)
        change = np.clip(eroded - shaped, -MAX_CUT, MAX_FILL)
        cut = np.minimum(change, 0.0) * terrain_lib.smoothstep(7.0, 9.5, self.base_grid)
        fill = np.maximum(change, 0.0) * terrain_lib.smoothstep(5.0, 8.0, self.base_grid)
        self.grid = shaped + (cut + fill) * keep

        self.slope = terrain_lib.slope(self.grid, CELL)
        self.curv = terrain_lib.curvature(self.grid, CELL, radius=2)
        self.flow = np.log1p(terrain_lib.flow_accumulation(self.grid))
        self.hills = hills
        self.keep = keep
        self.mottle_grid = terrain_lib.smoothstep(-0.2, 0.5, terrain_lib.fbm(xx / 11.0, zz / 11.0, 4, seed=337))

    def _bilinear(self, a: np.ndarray, x: float, z: float) -> float:
        fx = min(N - 1.001, max(0.0, x / CELL))
        fz = min(N - 1.001, max(0.0, z / CELL))
        ix, iz = int(fx), int(fz)
        tx, tz = fx - ix, fz - iz
        top = a[iz, ix] * (1 - tx) + a[iz, ix + 1] * tx
        bottom = a[iz + 1, ix] * (1 - tx) + a[iz + 1, ix + 1] * tx
        return float(top * (1 - tz) + bottom * tz)

    def height(self, x: float, z: float) -> float:
        return self._bilinear(self.grid, x, z)

    def sample(self, x: float, z: float) -> tuple[float, float, float, float]:
        return (
            self._bilinear(self.slope, x, z),
            self._bilinear(self.curv, x, z),
            self._bilinear(self.flow, x, z),
            self._bilinear(self.hills, x, z),
        )

    def mottle(self, x: float, z: float) -> float:
        return self._bilinear(self.mottle_grid, x, z)

    def protect(self, x: float, z: float) -> float:
        return self._bilinear(self.keep, x, z)


BASE_GROUND = np.array(BASE['ground'], dtype=np.float64).reshape(GROUND_SIZE, GROUND_SIZE, 4) / 255.0


def ground(ix: int, iz: int, relief: Relief) -> tuple[list[float], list[float]]:
    """(weights, variant) for one ground texel: the authored paint, with the relief's paint on the hills."""
    texel = SIZE / GROUND_SIZE
    x, z = (ix + 0.5) * texel, (iz + 0.5) * texel
    grass, dirt, sand, rock = (float(v) for v in BASE_GROUND[iz, ix])
    s, cv, fa, hills = relief.sample(x, z)
    open_ground = relief.protect(x, z)
    h = relief.height(x, z)
    steep = smoothstep(0.25, 0.7, s)
    crest = smoothstep(0.03, 0.25, cv)
    gully = smoothstep(0.03, 0.2, -cv) * smoothstep(1.8, 4.0, fa)
    # The hills as in Tambotoco: ichu on the gentle slopes, bare rock on steep faces and crests, gravel and
    # cobbles down the gullies.
    rough = hills
    grass = grass * (1.0 - rough) + rough * 0.9 * (1.0 - steep) * (1.0 - crest) * (1.0 - gully)
    rock = rock * (1.0 - rough) + rough * (1.4 * steep + 1.0 * crest) * (1.0 - 0.8 * gully)
    sand = sand * (1.0 - rough) + rough * 1.2 * gully
    dirt = dirt * (1.0 - rough) + rough * 0.2
    foot = smoothstep(0.08, 0.3, hills) * (1.0 - smoothstep(0.45, 0.8, hills))
    dirt += foot * 0.45
    rock += foot * 0.2 * steep
    # Dry washes on the pampa where the flow off the hills gathers, and trodden earth in patches.
    wash = smoothstep(4.0, 6.5, fa) * (1.0 - rough) * open_ground
    sand += wash * 1.1
    trodden = relief.mottle(x, z) * open_ground * (1.0 - rough) * (1.0 - wash)
    dirt += trodden * 0.35
    grass *= 1.0 - 0.3 * trodden
    total = max(1e-6, grass + dirt + sand + rock)
    weights = [grass / total, dirt / total, sand / total, rock / total]
    # Variants as Tambotoco's: the valley's green grass on the low ground, scree gravel on the hills' rough
    # ground and their foot, cobbles in the washes and gullies, layered rock on the hills.
    valley = 1.0 - smoothstep(6.0, 8.5, h)
    v_grass = min(1.0, valley * (1.0 - rough) * 0.7)
    v_dirt = min(1.0, 0.7 * rough + 0.6 * foot)
    v_sand = min(1.0, 0.9 * wash + 0.95 * rough * gully)
    v_rock = min(1.0, 0.9 * rough)
    return weights, [v_grass, v_dirt, v_sand, v_rock]


ROCK_OUTCROP, ROCK_BOULDER, ROCK_STONE = 0, 1, 2
ROCK_SIZES = {ROCK_OUTCROP: (2.4, 5.0), ROCK_BOULDER: (0.9, 1.8), ROCK_STONE: (0.25, 0.6)}


def plan_rocks(relief: Relief) -> list[tuple[float, float, float, int, float]]:
    """(x, z, size, kind, yaw) in world metres, from the eroded relief, only on open ground."""
    rng = np.random.default_rng(347)
    rocks: list[tuple[float, float, float, int, float]] = []
    step = 2.5

    def size(kind: int) -> float:
        lo, hi = ROCK_SIZES[kind]
        return float(lo + (hi - lo) * rng.random() ** 1.6)

    def add(x: float, z: float, kind: int) -> None:
        if not (1.0 < x < SIZE - 1.0 and 1.0 < z < SIZE - 1.0):
            return
        if relief.protect(x, z) < 0.9:
            return
        rocks.append((x, z, size(kind), kind, float(rng.random() * math.tau)))

    for gz in np.arange(step / 2, SIZE, step):
        for gx in np.arange(step / 2, SIZE, step):
            x = float(gx + (rng.random() - 0.5) * step)
            z = float(gz + (rng.random() - 0.5) * step)
            if relief.protect(x, z) < 0.9:
                continue
            s, cv, fa, hills = relief.sample(x, z)
            steep = smoothstep(0.25, 0.7, s)
            crest = smoothstep(0.03, 0.25, cv)
            gully = smoothstep(0.03, 0.2, -cv) * smoothstep(1.8, 4.0, fa)
            foot = smoothstep(0.08, 0.3, hills) * (1.0 - smoothstep(0.45, 0.8, hills))
            roll = rng.random()
            if roll < hills * (0.6 * crest + 0.45 * steep) * 0.07:
                add(x, z, ROCK_OUTCROP)
                for _ in range(int(rng.integers(1, 4))):
                    a = rng.random() * math.tau
                    r = 1.6 + rng.random() * 2.6
                    add(x + math.cos(a) * r, z + math.sin(a) * r, ROCK_BOULDER)
            elif roll < hills * (0.25 + steep) * 0.045 + foot * 0.012:
                add(x, z, ROCK_BOULDER)
            elif roll < foot * 0.25 + hills * gully * 0.4 + hills * steep * 0.08:
                for _ in range(int(rng.integers(2, 6))):
                    add(x + (rng.random() - 0.5) * step, z + (rng.random() - 0.5) * step, ROCK_STONE)
    return rocks


RELIEF = Relief()
changed = np.abs(RELIEF.grid - RELIEF.base_grid)
print(f'relief: max change {changed.max():.2f} m, protected max change {(changed * (RELIEF.keep < 0.01)).max():.4f} m')

ground_bytes = bytearray()
variant_bytes = bytearray()
# 16 levels per channel (steps of 17), as Caral; the dominant channel takes the rounding remainder.
for iz in range(GROUND_SIZE):
    for ix in range(GROUND_SIZE):
        weights, variant = ground(ix, iz, RELIEF)
        levels = [max(0, min(255, round(w * 15) * 17)) for w in weights]
        top = max(range(4), key=lambda i: weights[i])
        levels[top] = max(0, min(255, levels[top] + 255 - sum(levels)))
        ground_bytes.extend(levels)
        for v in variant:
            variant_bytes.append(max(0, min(255, round(v * 15) * 17)))
ground_b64 = base64.b64encode(ground_bytes).decode('ascii')
variant_b64 = base64.b64encode(variant_bytes).decode('ascii')

ROCKS = plan_rocks(RELIEF)
rock_bytes = bytearray()
for rx, rz, rsize, rkind, ryaw in ROCKS:
    # 6 bytes a rock: x and z as 16-bit fractions of the map, size in 2.5 cm steps, kind and yaw (64 steps).
    rock_bytes.extend(min(65535, round(rx / SIZE * 65535)).to_bytes(2, 'little'))
    rock_bytes.extend(min(65535, round(rz / SIZE * 65535)).to_bytes(2, 'little'))
    rock_bytes.append(max(1, min(255, round(rsize * 40))))
    rock_bytes.append((rkind << 6) | (round(ryaw / math.tau * 64) & 63))
rocks_b64 = base64.b64encode(rock_bytes).decode('ascii')
print('rocks:', {k: sum(1 for r in ROCKS if r[3] == k) for k in (ROCK_OUTCROP, ROCK_BOULDER, ROCK_STONE)})

values = [max(0, round(float(v) * 1000.0)) for v in RELIEF.grid.ravel()]
raw = bytearray()
for v in values:
    raw.extend(int(v).to_bytes(2, 'little'))
b64 = base64.b64encode(raw).decode('ascii')

OUT.write_text(
    '// Generated by scripts/build_yahuar_heightmap.py. Do not edit by hand.\n'
    'export const YAHUAR_HEIGHTMAP_SIZE = ' + str(N) + ';\n'
    'export const YAHUAR_HEIGHTMAP_WORLD_SIZE = ' + str(int(SIZE)) + ';\n'
    'export const YAHUAR_HEIGHTMAP_SCALE = 0.001;\n'
    'const B64 =\n  \'' + b64 + '\';\n'
    'function decode(): Float32Array {\n'
    '  const bin = atob(B64);\n'
    '  const out = new Float32Array(' + str(len(values)) + ');\n'
    '  for (let i = 0; i < out.length; i++) {\n'
    '    out[i] = (bin.charCodeAt(i * 2) | (bin.charCodeAt(i * 2 + 1) << 8)) * YAHUAR_HEIGHTMAP_SCALE;\n'
    '  }\n'
    '  return out;\n'
    '}\n'
    'export const YAHUAR_HEIGHTMAP = decode();\n'
    '/** RGBA ground weights (grass, dirt, sand, rock) on a ' + str(GROUND_SIZE) + ' x ' + str(GROUND_SIZE) + ' grid. */\n'
    'export const YAHUAR_GROUND_SIZE = ' + str(GROUND_SIZE) + ';\n'
    'export const YAHUAR_GROUND = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + ground_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** RGBA share of grass, dirt, sand and rock drawn with the site variant (sites.ts `variants`), same grid. */\n'
    'export const YAHUAR_GROUND_VARIANT = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + variant_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n'
    '/** Rocks from the relief, 6 bytes each (authoredTerrain.ts `decodeAuthoredRocks`). */\n'
    'export const YAHUAR_ROCKS = Uint8Array.from(\n'
    '  atob(\n'
    "    '" + rocks_b64 + "',\n"
    '  ),\n'
    '  (c) => c.charCodeAt(0),\n'
    ');\n',
    encoding='utf-8',
)
print(f'wrote {OUT} ({len(b64)} base64 chars, {len(values)} samples)')

reencode_file(OUT)
sys.exit(0)
