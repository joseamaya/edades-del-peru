"""Build the north-coast adobe architecture kit: the Huacas de Moche and Chan Chan.

One script, nineteen pieces and two LODs, following the Caral method (art-direction §4.2): modelled volumes,
box-projected UVs, a per-vertex tint and shared PBR detail sets at runtime. The Huaca de la Luna has three
stages (the old temple, the fill that encases it and the new temple), as the mission's phases rebuild it.
Run with

    blender --background --python scripts/blender/build_moche_architecture_kit.py -- --only=luna_new

The pieces are placed by `src/model/defs/mocheCity.ts` and `chimuCity.ts`, which also derive the site
blockers from the same layouts. Sources: `docs/historia/arquitectura.md`, `docs/design/moche-sacred-site.md`,
`docs/design/chimu-site.md`, `docs/historia/civilizaciones/moche.md` and the Chimú campaign notes.
"""

from __future__ import annotations

import math
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import arch_kit as ak  # noqa: E402  (needs the script directory on sys.path)

KIT = 'moche'
EXPORT_DIR = os.path.join(ROOT, 'art-src', 'blender', 'exports', 'moche', 'architecture')
GAME_DIR = os.path.join(ROOT, 'src', 'assets', 'architecture', 'moche')
SOURCE_BLEND = os.path.join(ROOT, 'art-src', 'blender', 'scenes', 'moche_architecture_kit.blend')

# Ten materials for the whole kit: adobe, its shadowed face, plaster, the three frieze colours, the packed
# earth, the timber, the openings and the cane roofs. Adobe and plaster are the coastal identity Moche and Chimú share.
MATERIALS = {
    'adobe': ('MAT-Arch_MocheAdobe', ak.hex_rgb('#c9a878'), 0.96),
    'adobe_dark': ('MAT-Arch_MocheAdobeDark', ak.hex_rgb('#a8835c'), 0.96),
    'plaster': ('MAT-Arch_MochePlaster', ak.hex_rgb('#dcc39c'), 0.92),
    'frieze_cream': ('MAT-Arch_MocheFriezeCream', ak.hex_rgb('#d9c48f'), 0.9),
    'frieze_red': ('MAT-Arch_MocheFriezeRed', ak.hex_rgb('#8f3b2c'), 0.9),
    'earth': ('MAT-Arch_MocheEarth', ak.hex_rgb('#b99a6b'), 0.98),
    'wood': ('MAT-Arch_MocheWood', ak.hex_rgb('#6b4a33'), 0.9),
    'dark': ('MAT-Arch_MocheDark', ak.hex_rgb('#241b15'), 1.0),
    # The Huaca de la Luna friezes add ochre to the red, white and black; the urban roofs are cane mats.
    'frieze_black': ('MAT-Arch_MocheFriezeBlack', ak.hex_rgb('#2a2320'), 0.9),
    'ochre': ('MAT-Arch_MocheOchre', ak.hex_rgb('#c99a3c'), 0.9),
    'cane': ('MAT-Arch_MocheCane', ak.hex_rgb('#c4a972'), 0.95),
    # The still water of the ciudadelas' sunken pools.
    'water': ('MAT-Arch_MocheWater', ak.hex_rgb('#3a4238'), 0.2),
}

# The charcoal black is the red panel under a dark tint: no fifth material on the facade.
FOLDS = {'frieze_black': ('frieze_red', (0.09, 0.38, 0.6))}

TILE = {
    'MAT-Arch_MocheAdobe': 2.8,
    'MAT-Arch_MocheAdobeDark': 2.8,
    'MAT-Arch_MochePlaster': 2.4,
    'MAT-Arch_MocheFriezeCream': 1.6,
    'MAT-Arch_MocheFriezeRed': 1.6,
    'MAT-Arch_MocheFriezeBlack': 1.6,
    'MAT-Arch_MocheEarth': 4.0,
    'MAT-Arch_MocheWood': 1.2,
    'MAT-Arch_MocheDark': 1.5,
    'MAT-Arch_MocheOchre': 1.6,
    'MAT-Arch_MocheCane': 1.4,
    'MAT-Arch_MocheWater': 3.0,
}

CONFIDENCE = {
    'luna_old': 'inferred',
    'luna_fill': 'inferred',
    'luna_new': 'inferred',
    'plaza_luna': 'documented',
    'sol': 'inferred',
    'compound': 'inferred',
    'compound_elite': 'inferred',
    'workshop': 'inferred',
    'adobe_yard': 'inferred',
    'burial_platform': 'inferred',
    'podium': 'inferred',
    'huachaque': 'inferred',
    'plaza': 'documented',
    'niche_wall': 'documented',
    'audiencia': 'inferred',
    'ciudadela_wall': 'documented',
    'ciudadela_gate': 'inferred',
    'depositos': 'inferred',
    'fortaleza': 'inferred',
}

BUDGET = {
    'luna_old': ak.MONUMENT_BUDGET,
    'luna_fill': ak.MONUMENT_BUDGET,
    'luna_new': ak.MONUMENT_BUDGET,
    'sol': ak.MONUMENT_BUDGET,
    'fortaleza': ak.MONUMENT_BUDGET,
}


def ramp(kit, cx, y_front, y_back, width, height, key):
    """A stepped access ramp (escalinata) rising from y_front (ground) to y_back (top)."""
    ak.stairs(kit, cx, y_front, y_back, width, height, 6 if kit.lod == 0 else 3, key)


# ------------------------------------------------------------------------------------------- helpers

# The Huaca de la Luna platform shares one front plane through its rebuilds: the old temple and the new one
# that encased it both face the plaza from y = -LUNA_FRONT, so the plaza edge never moves.
LUNA_FRONT = 12.0
# Red, yellow, white and black: the four paints of the reliefs (Wright 2010). Their order on the tiers is the game's.
FRIEZE_COLOURS = ('frieze_red', 'frieze_cream', 'frieze_black', 'ochre')


def frieze_panel(kit, cx, y, z, width, height, key, lod):
    """One painted register on a façade tier: the colour field with adobe frames between its modules (the
    repeated panels of the north façade), not a copy of any figure."""
    kit.box(cx, y - 0.06, z, width, 0.14, height, key)
    if lod == 0:
        modules = max(2, int(width / 2.6))
        for i in range(modules + 1):
            x = cx - width / 2 + width * i / modules
            kit.box(x, y - 0.12, z, 0.18, 0.12, height, 'adobe')
        kit.box(cx, y - 0.12, z + height - 0.12, width, 0.12, 0.12, 'adobe')


def stepped_facade(kit, w, depth, tiers, tier_h, step, colours, lod, painted=True, first=0):
    """A platform whose front (-Y) rises in stepped tiers, each with its frieze register; the sides and back
    are battered. Tier i is set back `step` metres from the one below."""
    front = -LUNA_FRONT
    for i in range(first, tiers):
        y0 = front + i * step
        sy = depth - i * step
        kit.frustum(0.0, y0 + sy / 2, w - i * 0.5, sy, i * tier_h, tier_h, 0.12, 'adobe')
        if painted:
            frieze_panel(kit, 0.0, y0 + 0.12, i * tier_h + 0.25, w - i * 0.5 - 1.6, tier_h * 0.68,
                         colours[i % len(colours)], lod)
    return tiers * tier_h


def enclosure(kit, cx, cy, z, w, d, h, t, key, gate=0.0):
    """Four adobe walls; `gate` opens the front (-Y) wall in its middle."""
    if gate > 0:
        side = (w - gate) / 2
        kit.box(cx - (gate + side) / 2, cy - d / 2 + t / 2, z, side, t, h, key)
        kit.box(cx + (gate + side) / 2, cy - d / 2 + t / 2, z, side, t, h, key)
    else:
        kit.box(cx, cy - d / 2 + t / 2, z, w, t, h, key)
    kit.box(cx, cy + d / 2 - t / 2, z, w, t, h, key)
    kit.box(cx - w / 2 + t / 2, cy, z, t, d - 2 * t, h, key)
    kit.box(cx + w / 2 - t / 2, cy, z, t, d - 2 * t, h, key)


def cane_roof(kit, cx, cy, z, w, d, h, posts=True, key='cane', post_key='wood'):
    """A flat roof of cane mats on timber posts: the shade roof of patios and workshops."""
    kit.box(cx, cy, z + h, w, d, 0.16, key)
    if posts:
        nx = 2 if w < 5 else 3
        for i in range(nx):
            x = cx - w / 2 + 0.3 + (w - 0.6) * i / (nx - 1)
            kit.cylinder(x, cy - d / 2 + 0.3, z, z + h, 0.11 if post_key == 'wood' else 0.3, post_key,
                         6 if kit.lod == 0 else 4)


def jar(kit, x, y, z, r, h, key='adobe_dark'):
    """A large storage or brewing jar (paccha): a body and a narrower neck."""
    sides = 7 if kit.lod == 0 else 5
    kit.cylinder(x, y, z, z + h * 0.8, r, key, sides)
    kit.cylinder(x, y, z + h * 0.8, z + h, r * 0.55, key, sides)


def adobe_stack(kit, x, y, z, nx, ny, layers, key='adobe'):
    """Moulded adobes stacked to cure: individual bricks at LOD0, one block at LOD1."""
    bw, bd, bh = 0.62, 0.32, 0.16
    if kit.lod == 1:
        kit.box(x, y, z, nx * bw, ny * bd, layers * bh, key)
        return
    for k in range(layers):
        off = (bw / 2) * (k % 2)
        for i in range(nx - (k % 2)):
            for j in range(ny):
                kit.box(x - nx * bw / 2 + bw / 2 + i * bw + off, y - ny * bd / 2 + bd / 2 + j * bd,
                        z + k * bh, bw - 0.04, bd - 0.04, bh - 0.02, key)


def summit_temple(kit, z, w, d, lod, roofed=True):
    """The upper temple on the platform: a walled patio with a raised back room roofed on adobe pillars."""
    enclosure(kit, 0.0, 0.0, z, w, d, 1.6, 0.5, 'adobe', gate=2.4)
    kit.box(0.0, d / 2 - 1.8, z, w - 1.2, 2.6, 0.6, 'adobe')
    if roofed:
        cane_roof(kit, 0.0, d / 2 - 1.8, z + 0.6, w - 1.0, 3.0, 1.8, key='adobe', post_key='adobe')


# ------------------------------------------------------------------------------- Huaca de la Luna

def luna_old(mats, lod):
    """The older temple of the Huaca de la Luna: five stepped and painted tiers facing the plaza, the
    upper temple and the front ramp at the north end. Uceda and Morales document superposed temples, each
    filled and buried by the next; this is the representative older stage, not a survey."""
    kit = ak.Kit(mats, MATERIALS, lod, 201)
    w, depth, tiers, tier_h, step = 22.0, 20.0, 5, 1.7, 1.1
    top = stepped_facade(kit, w, depth, tiers, tier_h, step, FRIEZE_COLOURS, lod)
    summit_temple(kit, top, 10.0, 7.0, lod)
    # The summit frame sits over the set-back core (between y = -LUNA_FRONT + 5 * step and the back).
    ramp(kit, -w / 2 + 2.4, -LUNA_FRONT - 7.0, -LUNA_FRONT, 3.4, top, 'adobe')
    return kit


def luna_fill(mats, lod):
    """The rebuild in progress: the old temple's lower tiers already buried in the wider new platform, its
    upper tiers still showing, and the chambered fill (adobe cells packed with adobes and earth) rising
    around them, with adobe stacks on the working tiers."""
    kit = ak.Kit(mats, MATERIALS, lod, 211)
    w, depth, tier_h, step = 30.0, 24.0, 1.7, 1.0
    # The new platform's first three tiers, raised but not yet painted.
    base = stepped_facade(kit, w, depth, 3, tier_h, step, FRIEZE_COLOURS, lod, painted=False)
    # The old temple's tiers 3-5 standing out of the fill (its front is set back by the old step).
    old_w, old_depth, old_step = 22.0, 20.0, 1.1
    for i in range(3, 5):
        y0 = -LUNA_FRONT + i * old_step
        sy = old_depth - i * old_step
        kit.frustum(0.0, y0 + sy / 2, old_w - i * 0.5, sy, i * tier_h, tier_h, 0.12, 'adobe')
        frieze_panel(kit, 0.0, y0 + 0.12, i * tier_h + 0.25, old_w - i * 0.5 - 1.6, tier_h * 0.68,
                     ('frieze_red', 'frieze_cream')[i % 2], lod)
    # The chambered fill: a grid of open adobe cells on the side and back working tiers, at uneven heights.
    cell = 3.0 if lod == 0 else 4.5
    xs = [-w / 2 + 1.0 + cell * i for i in range(int((w - 2.0) / cell) + 1)]
    for x in xs:
        for y in (-LUNA_FRONT + 3.6, 4.0, 8.5):
            if abs(x) < old_w / 2 - 1.5 and y < 6.0:
                continue
            h = 0.9 + 0.8 * kit.rng.random()
            kit.box(x, y, base, 0.45, cell, h, 'adobe_dark')
            kit.box(x + cell / 2, y - cell / 2, base, cell, 0.45, h * 0.85, 'adobe_dark')
    for x, y in ((-11.0, -6.5), (10.5, -5.5), (-6.0, 9.0), (7.5, 9.5)):
        adobe_stack(kit, x, y, base, 4, 3, 4)
    ramp(kit, -w / 2 + 2.4, -LUNA_FRONT - 7.0, -LUNA_FRONT, 3.4, base, 'adobe_dark')
    return kit


def luna_new(mats, lod):
    """The new temple that encased the old one: seven stepped tiers on the plaza front, each with its painted
    frieze register (the north façade's sequence of registers; the figures are not reproduced), the upper
    temple on the wider summit and the long ramp at the north end."""
    kit = ak.Kit(mats, MATERIALS, lod, 221)
    w, depth, tiers, tier_h, step = 30.0, 24.0, 7, 1.7, 1.0
    top = stepped_facade(kit, w, depth, tiers, tier_h, step, FRIEZE_COLOURS, lod)
    summit_temple(kit, top, 14.0, 9.0, lod)
    ramp(kit, -w / 2 + 2.4, -LUNA_FRONT - 9.0, -LUNA_FRONT, 4.0, top, 'adobe')
    return kit


def plaza_luna(mats, lod):
    """Plaza 1 in front of the Huaca de la Luna: a packed floor closed by low adobe walls on three sides, the
    temple façade being the fourth (+Y), with its gate in the front wall. Walkable; no footprint."""
    kit = ak.Kit(mats, MATERIALS, lod, 231)
    w, d, h, t = 26.0, 20.0, 0.7, 0.6
    kit.box(0.0, 0.0, -0.3, w, d, 0.42, 'earth')
    gate = 7.0
    side = (w - gate) / 2
    for sx in (-1, 1):
        kit.box(sx * (gate + side) / 2, -d / 2 + t / 2, 0.0, side, t, h, 'adobe')
        kit.box(sx * (w / 2 - t / 2), 0.0, 0.0, t, d, h, 'adobe')
        kit.box(sx * (gate + side) / 2, -d / 2 + t / 2, h, side + 0.1, t + 0.12, 0.12, 'adobe_dark')
        kit.box(sx * (w / 2 - t / 2), 0.0, h, t + 0.12, d + 0.1, 0.12, 'adobe_dark')
    # A low altar bench in the plaza's south-west corner, off the processional line to the ramp.
    kit.box(w / 2 - 3.2, -d / 2 + 3.0, 0.0, 3.0, 2.2, 0.55, 'adobe')
    return kit


# ------------------------------------------------------------------------------- Huaca del Sol

def sol(mats, lod):
    """The Huaca del Sol: the largest adobe platform of the site, built in segments of marked adobes. Four
    battered bodies stepping up toward the back, the cruciform front arm with its ramp (north, as documented),
    and the rooms on the summit, all in plain clay: no paint is reported for it. A representative massing, not a survey."""
    kit = ak.Kit(mats, MATERIALS, lod, 241)
    bodies = ((30.0, 22.0, 0.0, 3.2), (25.0, 17.0, 1.5, 3.0), (19.0, 12.0, 3.0, 3.0), (11.0, 7.0, 4.5, 2.8))
    z = 0.0
    for w, d, back, h in bodies:
        kit.frustum(0.0, back, w, d, z, h, 0.32, 'adobe')
        z += h
    # The summit rooms.
    enclosure(kit, 0.0, 4.5, z, 8.0, 5.0, 1.5, 0.45, 'adobe_dark', gate=1.6)
    # The front arm and its ramp.
    kit.frustum(0.0, -11.0 - 4.0, 12.0, 8.0, 0.0, 4.0, 0.3, 'adobe')
    ramp(kit, 0.0, -27.0, -19.0, 4.0, 4.0, 'adobe')
    ramp(kit, 0.0, -11.0, -6.0, 3.4, 9.2, 'adobe')
    return kit


# --------------------------------------------------------------------------------- urban zone

def compound(mats, lod):
    """A residential compound of the urban core between the huacas: a walled patio, partition walls, two
    rooms under a cane roof at the back, a bench and storage jars. The plan is representative."""
    kit = ak.Kit(mats, MATERIALS, lod, 251)
    w, d, h, t = 10.0, 8.0, 2.3, 0.5
    ak.wall(kit, w, d, h, t, front=[(3.0, 1.1, 1.8, 0.0)], wall_key='adobe', hole_key='dark')
    kit.box(1.2, 0.6, 0.0, t, d / 2 + 0.4, h * 0.85, 'adobe')
    kit.box(-1.6, d / 2 - 3.0, 0.0, w - 3.4, t, h * 0.85, 'adobe')
    cane_roof(kit, 0.0, d / 2 - 1.6, 0.0, w - 0.4, 3.2, h)
    kit.box(-3.4, -0.6, 0.0, 1.6, 0.7, 0.45, 'adobe')
    for x, y in ((3.6, -2.6), (4.1, -1.8)):
        jar(kit, x, y, 0.0, 0.35, 0.9, 'dark')
    return kit


def compound_elite(mats, lod):
    """An elite residence: taller plastered walls with a red dado, a bench patio facing a roofed portico on
    posts, and inner rooms."""
    kit = ak.Kit(mats, MATERIALS, lod, 261)
    w, d, h, t = 14.0, 11.0, 2.8, 0.6
    ak.wall(kit, w, d, h, t, front=[(5.0, 1.3, 2.0, 0.0)], wall_key='plaster', hole_key='frieze_red')
    if lod == 0:
        for sx in (-1, 1):
            kit.box(sx * (w / 2 + 0.03), 0.0, 0.0, 0.08, d - 0.2, 0.7, 'frieze_red')
        kit.box(0.0, -d / 2 - 0.03, 0.0, w - 0.2, 0.08, 0.7, 'frieze_red')
    kit.box(0.0, d / 2 - 3.6, 0.0, w - 1.2, 0.8, 0.5, 'plaster')
    cane_roof(kit, 0.0, d / 2 - 2.0, 0.5, w - 1.4, 3.2, 2.0)
    kit.box(0.0, d / 2 - 2.0, 0.0, w - 1.2, 3.4, 0.5, 'plaster')
    kit.box(-w / 2 + 3.2, -1.0, 0.0, t, 4.4, h * 0.85, 'plaster')
    return kit


def workshop(mats, lod):
    """A workshop of the urban core (pottery, metal or chicha): a low-walled yard, a ramada of cane on posts
    over the work floor, large jars and a hearth. Workshops of these crafts are excavated between the
    huacas; this plan is representative."""
    kit = ak.Kit(mats, MATERIALS, lod, 271)
    w, d, h, t = 10.0, 8.0, 1.4, 0.45
    ak.wall(kit, w, d, h, t, front=[(5.0, 2.4, h, 0.0)], wall_key='adobe', hole_key='adobe_dark')
    cane_roof(kit, -1.0, 1.4, 0.0, 7.0, 4.4, 2.3)
    for i, (x, y) in enumerate(((2.8, 2.6), (3.6, 1.6), (2.2, 1.0), (3.9, 2.9), (-3.6, -2.4))):
        jar(kit, x, y, 0.0, 0.42 if i % 2 == 0 else 0.34, 1.05, 'adobe_dark')
    kit.cylinder(-1.4, -1.6, 0.0, 0.3, 0.7, 'adobe_dark', 8 if lod == 0 else 5)
    kit.box(-3.2, 2.6, 0.0, 2.2, 1.2, 0.6, 'adobe')
    return kit


def adobe_yard(mats, lod):
    """The adobe makers' yard: the mud pit fed by the canal, rows of moulded adobes drying in the sun, cured
    stacks ready to haul, and a ramada for the moulds. The Huacas were built of marked adobes made by work
    groups (the marks are documented; the yard's plan is not)."""
    kit = ak.Kit(mats, MATERIALS, lod, 281)
    # The mud pit: a low rim around a dark wet floor.
    kit.box(-4.6, 1.6, 0.0, 3.4, 3.0, 0.12, 'adobe_dark')
    enclosure(kit, -4.6, 1.6, 0.0, 3.8, 3.4, 0.3, 0.3, 'adobe')
    # Drying rows: separate bricks at LOD0, one strip per row at LOD1.
    for r in range(5):
        y = -3.2 + r * 0.8
        if lod == 0:
            for i in range(9):
                kit.box(-1.8 + i * 0.72, y, 0.0, 0.6, 0.3, 0.1, 'adobe')
        else:
            kit.box(1.1, y, 0.0, 6.4, 0.3, 0.1, 'adobe')
    for x, y, layers in ((3.6, 2.0, 6), (5.0, 0.6, 4), (1.4, 2.6, 5)):
        adobe_stack(kit, x, y, 0.0, 3, 2, layers)
    cane_roof(kit, -4.6, -2.4, 0.0, 3.6, 2.6, 2.0)
    return kit


def burial_platform(mats, lod):
    """A Chimú burial platform: one low battered body at the back of the ciudadela, climbed by a ramp along its
    side, with the lord's T-shaped tomb open in the middle of the top and rows of small cells round it. The
    parts are documented; their sizes and number are the game's."""
    kit = ak.Kit(mats, MATERIALS, lod, 111)
    h, cx, w, d = 2.6, 1.1, 10.4, 7.0
    kit.frustum(cx, 0.0, w, d, 0.0, h, 0.14, 'adobe')
    top_w, top_d = w - 1.2, d - 1.2
    enclosure(kit, cx, 0.0, h, top_w, top_d, 0.45, 0.3, 'plaster')
    # The tomb: the bar of the T to the north, its stem to the south, and a low kerb round the opening.
    kit.box(cx, -0.7, h, 3.4, 1.3, 0.05, 'dark')
    kit.box(cx, 0.6, h, 1.2, 1.4, 0.05, 'dark')
    if lod == 0:
        for x, y, sx, sy in ((0.0, -1.45, 3.8, 0.2), (-1.8, -0.7, 0.2, 1.5), (1.8, -0.7, 0.2, 1.5),
                             (-1.25, 0.05, 1.1, 0.2), (1.25, 0.05, 1.1, 0.2), (-0.7, 0.7, 0.2, 1.4),
                             (0.7, 0.7, 0.2, 1.4), (0.0, 1.4, 1.6, 0.2)):
            kit.box(cx + x, y, h, sx, sy, 0.22, 'adobe')
        for side in (-1, 1):
            for i in range(4):
                kit.box(cx + side * 3.4, -2.1 + i * 1.4, h, 1.3, 0.9, 0.05, 'dark')
    # The ramp climbs the side to a landing level with the top.
    ramp(kit, -5.4, -3.5, 1.7, 2.0, h, 'adobe')
    kit.box(-5.2, 2.6, 0.0, 2.4, 1.8, h, 'adobe')
    kit.box(-6.45, 0.0, 0.0, 0.22, 7.0, 0.5, 'plaster')
    return kit


def podium(mats, lod):
    """The low bench that closes a ciudadela's first plaza, and the ramp up to it (front, -Y)."""
    kit = ak.Kit(mats, MATERIALS, lod, 113)
    h = 0.9
    kit.frustum(0.0, 0.7, 10.0, 1.7, 0.0, h, 0.08, 'plaster')
    kit.box(0.0, 0.7, h, 9.9, 1.6, 0.1, 'adobe')
    steps = 5 if lod == 0 else 2
    for i in range(steps):
        y0 = -1.5 + 1.4 * i / steps
        kit.box(0.0, (y0 - 0.1) / 2, 0.0, 2.8, -0.1 - y0, h * (i + 1) / steps, 'adobe')
    if lod == 0:
        for sx in (-1, 1):
            checker = [(sx * (2.0 + 0.8 * i), r) for i in range(4) for r in range(1)]
            for x, r in checker:
                kit.box(x, -0.17, 0.3 + r * 0.4, 0.4, 0.1, 0.36, 'adobe')
    return kit


def huachaque(mats, lod):
    """A ciudadela's sunken pool: the reservoir with plants and fish of the excavated plans. The ground of the
    game is not dug, so the pool reads as a stepped adobe basin with the water low inside it."""
    kit = ak.Kit(mats, MATERIALS, lod, 117)
    w, d = 9.0, 7.0
    enclosure(kit, 0.0, 0.0, 0.0, w, d, 0.55, 0.5, 'adobe')
    enclosure(kit, 0.0, 0.0, 0.0, w - 1.0, d - 1.0, 0.32, 0.6, 'adobe_dark')
    kit.box(0.0, 0.0, 0.0, w - 2.2, d - 2.2, 0.14, 'water')
    rng = kit.rng
    for corner_x, corner_y in ((-1, -1), (1, 1), (-1, 1)):
        for _ in range(9 if lod == 0 else 3):
            x = corner_x * (w / 2 - 1.3 - abs(rng.gauss(0.0, 0.5)))
            y = corner_y * (d / 2 - 1.3 - abs(rng.gauss(0.0, 0.4)))
            kit.box(x, y, 0.1, 0.07, 0.07, rng.uniform(0.6, 1.2), 'cane')
    return kit


def plaza(mats, lod):
    """Packed-earth ceremonial floor inside a low adobe kerb; walkable, no footprint."""
    kit = ak.Kit(mats, MATERIALS, lod, 121)
    w, d = 30.0, 20.0
    kit.box(0.0, 0.0, 0.0, w, d, 0.12, 'earth')
    for sx, sy, lx, ly in ((0, -1, w, 0.5), (0, 1, w, 0.5), (-1, 0, 0.5, d), (1, 0, 0.5, d)):
        kit.box(sx * (w / 2 - 0.25), sy * (d / 2 - 0.25), 0.12, lx, ly, 0.22, 'adobe_dark')
    return kit


def niche_wall(mats, lod):
    """A Chimú adobe wall with four recessed niches on its front face, as at Chan Chan."""
    kit = ak.Kit(mats, MATERIALS, lod, 141)
    length, height, thick = 10.0, 3.0, 1.3
    kit.box(0.0, 0.0, 0.0, length, thick, height, 'adobe')
    kit.box(0.0, 0.0, height, length + 0.14, thick + 0.18, 0.2, 'adobe_dark')
    if lod == 0:
        for i in range(4):
            x = -length / 2 + length * (i + 0.5) / 4
            kit.box(x, -thick / 2 - 0.03, 1.15, 1.15, 0.1, 1.2, 'dark')
            kit.box(x, -thick / 2 - 0.06, 2.35, 1.45, 0.12, 0.14, 'adobe_dark')
    return kit


def audiencia(mats, lod):
    """A Chimú audiencia: three walls in a U open to the front (-Y) on a raised floor, niches in their inner
    faces and a gabled roof. The plan, the raised floor and the gable are documented (the real rooms are about
    4 m²: the game draws them larger, to be read); cane under mud for the roof is the game's."""
    kit = ak.Kit(mats, MATERIALS, lod, 161)
    w, d, floor, h, t = 6.6, 5.4, 0.5, 2.3, 0.9
    kit.frustum(0.0, 0.0, w + 0.6, d + 0.6, 0.0, floor, 0.06, 'earth')
    kit.box(0.0, -d / 2 - 0.45, 0.0, 2.2, 0.5, floor / 2, 'earth')
    kit.box(0.0, d / 2 - t / 2, floor, w, t, h, 'plaster')
    for sx in (-1, 1):
        kit.box(sx * (w / 2 - t / 2), -t / 2, floor, t, d - t, h, 'plaster')
        # The gable closes over the side walls.
        half = d / 2

        def gable(sx=sx, half=half):
            x = sx * (w / 2 - t / 2)
            kit.slab((x, -half), (x, half), t * 0.8, [(0.0, floor + h), (d, floor + h), (d / 2, floor + h + 1.15)],
                     'plaster')

        kit.shell(gable)
    ak.gable_roof(kit, w, d, floor + h, 1.25, 'earth', overhang=0.3, end_overhang=0.25, thick=0.16,
                  ridge_key='cane')
    # The cane shows under the mud along both eaves.
    for sy in (-1, 1):
        kit.box(0.0, sy * (d / 2 + 0.3), floor + h - 0.26, w + 0.5, 0.14, 0.14, 'cane')
    # The beam over the open side and its two posts.
    kit.box(0.0, -d / 2 + 0.2, floor + h - 0.2, w - 2 * t, 0.2, 0.2, 'earth')
    if lod == 0:
        inner = d / 2 - t - 0.03
        for x in (-1.5, 0.0, 1.5):
            kit.box(x, inner, floor + 0.8, 0.8, 0.08, 0.9, 'dark')
        for sx in (-1, 1):
            for y in (-1.4, 0.2):
                kit.box(sx * (w / 2 - t - 0.03), y, floor + 0.8, 0.08, 0.8, 0.9, 'dark')
            # The lattice in relief on the ends of the two arms, which face whoever comes to the lord.
            for r in range(4):
                kit.box(sx * (w / 2 - t / 2) + (0.18 if r % 2 else -0.18), -d / 2 - 0.02, floor + 0.35 + r * 0.45,
                        0.34, 0.1, 0.34, 'earth')
    return kit


# ------------------------------------------------------------------------- Chan Chan and Paramonga

def battered(kit, cx, cy, length, base, top, height, key):
    """A wall along X whose section narrows from `base` at the foot to `top` at the coping: the batter of
    the Chan Chan perimeter walls."""
    inset = (base - top) / 2

    def build():
        kit.slab((cx, cy - base / 2), (cx, cy + base / 2), length,
                 [(0.0, 0.0), (base, 0.0), (base - inset, height), (inset, height)], key)

    kit.shell(build)


def checker_frieze(kit, length, face_y, z, rows, size, key):
    """The relief band of a Chan Chan wall at game scale: rows of offset squares standing proud of the face,
    the lattice the excavated walls show (the fish, birds and waves inside it are not modelled)."""
    cols = int(length / (size * 2))
    for r in range(rows):
        off = size if r % 2 else 0.0
        for i in range(cols):
            x = -length / 2 + size + off + i * size * 2
            if x + size / 2 > length / 2 - 0.2:
                continue
            kit.box(x, face_y, z + r * size, size * 0.78, 0.14, size * 0.78, key)


def trapezoid_niche(kit, x, face_y, z, width, height, key='dark'):
    """An Inca trapezoidal niche: a recess narrower at the head than at the sill, set into the face."""
    inset = width * 0.18

    def build():
        kit.slab((x - width / 2, face_y), (x + width / 2, face_y), 0.08,
                 [(0.0, z), (width, z), (width - inset, z + height), (inset, z + height)], key)

    kit.shell(build)


CHAN_CHAN_WALL = (12.0, 2.4, 1.1, 6.5)


def ciudadela_wall(mats, lod):
    """A stretch of a ciudadela's perimeter at Chan Chan: a tall battered adobe wall on a low footing, its
    coping and a relief band of lattice on the front (-Y) face. The real walls reach about 9 m; the game
    keeps the batter and the band at a lower height."""
    kit = ak.Kit(mats, MATERIALS, lod, 401)
    length, base, top, height = CHAN_CHAN_WALL
    kit.box(0.0, 0.0, 0.0, length + 0.2, base + 0.5, 0.4, 'adobe_dark')
    battered(kit, 0.0, 0.0, length, base, top, height, 'adobe')
    kit.box(0.0, 0.0, height, length, top + 0.2, 0.22, 'adobe_dark')
    if lod == 0:
        band_z = 3.0
        face = -(base / 2 - (base - top) / 2 * (band_z + 0.6) / height) - 0.05
        checker_frieze(kit, length, face, band_z, 3, 0.5, 'plaster')
    return kit


def ciudadela_gate(mats, lod):
    """The single narrow doorway of a ciudadela: the perimeter wall broken by a 3 m passage between thick
    jambs that step out from the face (the ciudadelas had one entrance, on the north)."""
    kit = ak.Kit(mats, MATERIALS, lod, 411)
    length, base, top, height = CHAN_CHAN_WALL
    door = 3.0
    half = (length - door) / 2
    for sx in (-1, 1):
        cx = sx * (door / 2 + half / 2)
        kit.box(cx, 0.0, 0.0, half + 0.1, base + 0.5, 0.4, 'adobe_dark')
        battered(kit, cx, 0.0, half, base, top, height, 'adobe')
        kit.box(cx, 0.0, height, half, top + 0.2, 0.22, 'adobe_dark')
        kit.frustum(sx * (door / 2 + 0.6), -base / 2 - 0.6, 1.2, 1.4, 0.0, height * 0.75, 0.15, 'plaster')
        if lod == 0:
            face = -(base / 2 - (base - top) / 2 * 3.6 / height) - 0.05
            for r in range(3):
                for i in range(2):
                    x = cx + (i - 0.5) * 1.6 + (0.5 if r % 2 else 0.0) - sx * 0.6
                    kit.box(x, face, 3.0 + r * 0.5, 0.39, 0.14, 0.39, 'plaster')
    kit.box(0.0, -0.4, 0.0, door, base + 1.6, 0.06, 'earth')
    return kit


def depositos(mats, lod):
    """A block of Chimú storerooms (depósitos): small square cells in rows behind a common wall, each with a
    raised sill, as in the ciudadelas' storage sectors."""
    kit = ak.Kit(mats, MATERIALS, lod, 421)
    w, d, h, t = 9.0, 7.0, 2.4, 0.45
    enclosure(kit, 0.0, 0.0, 0.0, w, d, h, t, 'adobe')
    for i in (1, 2):
        kit.box(-w / 2 + w * i / 3, 0.0, 0.0, t, d - 2 * t, h, 'adobe')
    kit.box(0.0, 0.0, 0.0, w - 2 * t, t, h, 'adobe')
    if lod == 0:
        for i in range(3):
            x = -w / 2 + w * (i + 0.5) / 3
            kit.box(x, -d / 2 - 0.03, 0.7, 0.9, 0.08, 1.1, 'dark')
    # Each cell has its own roof, set below the walls' tops, so the rows read from above.
    cell_w, cell_d = (w - 2 * t) / 3 - t, (d - 3 * t) / 2
    for i in range(3):
        for sy in (-1, 1):
            kit.box(-w / 2 + w * (i + 0.5) / 3, sy * (cell_d + t) / 2, h - 0.4, cell_w + 0.35, cell_d + 0.05, 0.14, 'earth')
    return kit


def fortaleza(mats, lod):
    """The fortress of Paramonga at game scale: battered adobe terraces stepping up a hilltop, bastions standing
    out from the corners of the two lower ones, a stair on the front and rooms on the summit. The terraces, the
    corner bastions and the painted walls are what the ruin shows; the sizes and the rooms are compressed."""
    kit = ak.Kit(mats, MATERIALS, lod, 451)
    tiers = ((21.0, 16.0, 2.4), (16.5, 12.0, 2.3), (12.0, 8.4, 2.2))
    z = 0.0
    for i, (w, d, h) in enumerate(tiers):
        key = 'plaster' if i else 'adobe'
        kit.frustum(0.0, 0.0, w, d, z, h, 0.22, key)
        # The parapet round each terrace's edge, and the painted band under it.
        enclosure(kit, 0.0, 0.0, z + h, w - 0.5, d - 0.5, 0.55, 0.35, 'adobe')
        if lod == 0:
            kit.box(0.0, -d / 2 - 0.02, z + h - 0.75, w - 1.0, 0.1, 0.45, 'ochre')
        if i < 2:
            for sx in (-1, 1):
                for sy in (-1, 1):
                    bx, by = sx * (w / 2 - 0.4), sy * (d / 2 - 0.4)
                    kit.frustum(bx, by, 4.4 - i * 0.8, 4.0 - i * 0.8, z, h + 0.35, 0.2, key)
                    if lod == 0:
                        enclosure(kit, bx, by, z + h + 0.35, 3.8 - i * 0.8, 3.4 - i * 0.8, 0.5, 0.3, 'adobe')
        z += h
    # The stair runs up the front through the two lower terraces.
    ramp(kit, 0.0, -10.6, -7.6, 2.4, tiers[0][2], 'earth')
    ramp(kit, 0.0, -7.6, -5.6, 2.2, tiers[0][2] + tiers[1][2], 'earth')
    for x in (-3.2, 3.2):
        enclosure(kit, x, 0.8, z, 4.2, 4.4, 2.0, 0.35, 'plaster')
        kit.box(x, 0.8, z + 2.0, 4.5, 4.7, 0.18, 'earth')
    return kit


ASSETS = {
    'luna_old': luna_old,
    'luna_fill': luna_fill,
    'luna_new': luna_new,
    'plaza_luna': plaza_luna,
    'sol': sol,
    'compound': compound,
    'compound_elite': compound_elite,
    'workshop': workshop,
    'adobe_yard': adobe_yard,
    'burial_platform': burial_platform,
    'podium': podium,
    'huachaque': huachaque,
    'plaza': plaza,
    'niche_wall': niche_wall,
    'audiencia': audiencia,
    'ciudadela_wall': ciudadela_wall,
    'ciudadela_gate': ciudadela_gate,
    'depositos': depositos,
    'fortaleza': fortaleza,
}

def main():
    ak.run_kit(
        kit=KIT,
        materials=MATERIALS,
        tile=TILE,
        folds=FOLDS,
        assets=ASSETS,
        budgets=BUDGET,
        confidence=CONFIDENCE,
        sources=[
            'docs/historia/arquitectura.md',
            'docs/design/moche-chimu-sites.md',
            'docs/historia/civilizaciones/moche.md',
            'docs/historia/campanas/moche_recuay.md',
            'docs/historia/campanas/chimu_inca.md',
            'docs/design/moche-sacred-site.md',
            'docs/design/chimu-site.md',
        ],
        collision='mocheCityBlockers in src/model/defs/mocheCity.ts, chimuCityBlockers in src/model/defs/chimuCity.ts',
        export_dir=EXPORT_DIR,
        game_dir=GAME_DIR,
        source_blend=SOURCE_BLEND,
        tint_sets={'flat': ('earth',), 'earth': ('earth',), 'dark': ('dark', 'wood', 'cane')},
    )


if __name__ == '__main__':
    main()
