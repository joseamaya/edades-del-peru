"""Build the north-coast adobe architecture kit: the Huacas de Moche and Chan Chan.

One script, twenty pieces and two LODs, following the Caral method (art-direction §4.2): modelled volumes,
box-projected UVs, a per-vertex tint and shared PBR detail sets at runtime. The Huaca de la Luna has three
stages (the old temple, the fill that encases it and the new temple), as the mission's phases rebuild it.
Run with

    blender --background --python scripts/blender/build_moche_architecture_kit.py -- --only=luna_new

The pieces are placed by `src/model/defs/mocheChimuCity.ts`, which also derives the site blockers from the
same layout. Sources: `docs/historia/arquitectura.md`, `docs/design/moche-sacred-site.md`,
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
    'ochre': ('MAT-Arch_MocheOchre', ak.hex_rgb('#c99a3c'), 0.9),
    'cane': ('MAT-Arch_MocheCane', ak.hex_rgb('#c4a972'), 0.95),
}

TILE = {
    'MAT-Arch_MocheAdobe': 2.8,
    'MAT-Arch_MocheAdobeDark': 2.8,
    'MAT-Arch_MochePlaster': 2.4,
    'MAT-Arch_MocheFriezeCream': 1.6,
    'MAT-Arch_MocheFriezeRed': 1.6,
    'MAT-Arch_MocheEarth': 4.0,
    'MAT-Arch_MocheWood': 1.2,
    'MAT-Arch_MocheDark': 1.5,
    'MAT-Arch_MocheOchre': 1.6,
    'MAT-Arch_MocheCane': 1.4,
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
    'platform': 'inferred',
    'plaza': 'documented',
    'niche_wall': 'documented',
    'audiencia': 'inferred',
    'ciudadela_wall': 'documented',
    'ciudadela_gate': 'inferred',
    'depositos': 'inferred',
    'dam_works': 'inferred',
    'dam': 'inferred',
    'inca_tambo_works': 'inferred',
    'inca_tambo': 'inferred',
}

BUDGET = {
    'luna_old': ak.MONUMENT_BUDGET,
    'luna_fill': ak.MONUMENT_BUDGET,
    'luna_new': ak.MONUMENT_BUDGET,
    'sol': ak.MONUMENT_BUDGET,
    'audiencia': ak.MONUMENT_BUDGET,
    'inca_tambo_works': ak.MONUMENT_BUDGET,
    'inca_tambo': ak.MONUMENT_BUDGET,
}


def ramp(kit, cx, y_front, y_back, width, height, key):
    """A stepped access ramp (escalinata) rising from y_front (ground) to y_back (top)."""
    ak.stairs(kit, cx, y_front, y_back, width, height, 6 if kit.lod == 0 else 3, key)


# ------------------------------------------------------------------------------------------- helpers

# The Huaca de la Luna platform shares one front plane through its rebuilds: the old temple and the new one
# that encased it both face the plaza from y = -LUNA_FRONT, so the plaza edge never moves.
LUNA_FRONT = 12.0
FRIEZE_COLOURS = ('frieze_red', 'ochre', 'frieze_cream')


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
    painted bands on the tiers and the rooms on the summit. A representative massing, not a survey."""
    kit = ak.Kit(mats, MATERIALS, lod, 241)
    bodies = ((30.0, 22.0, 0.0, 3.2), (25.0, 17.0, 1.5, 3.0), (19.0, 12.0, 3.0, 3.0), (11.0, 7.0, 4.5, 2.8))
    z = 0.0
    for i, (w, d, back, h) in enumerate(bodies):
        kit.frustum(0.0, back, w, d, z, h, 0.32, 'adobe')
        if lod == 0 or i < 2:
            key = 'frieze_red' if i % 2 == 0 else 'ochre'
            kit.box(0.0, back - d / 2 + 0.14, z + h * 0.45, w - 1.6, 0.14, h * 0.32, key)
            for sx in (-1, 1):
                kit.box(sx * (w / 2 - 0.14), back, z + h * 0.45, 0.14, d - 1.6, h * 0.32, key)
        z += h
    # The summit rooms.
    enclosure(kit, 0.0, 4.5, z, 8.0, 5.0, 1.5, 0.45, 'adobe_dark', gate=1.6)
    # The front arm and its ramp.
    kit.frustum(0.0, -11.0 - 4.0, 12.0, 8.0, 0.0, 4.0, 0.3, 'adobe')
    kit.box(0.0, -15.0 - 3.86, 1.6, 10.6, 0.14, 1.2, 'frieze_red')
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


def platform(mats, lod):
    """Huaca de la Luna and the Chimú terraces: two battered tiers, a summit room and a short ramp."""
    kit = ak.Kit(mats, MATERIALS, lod, 111)
    kit.frustum(0.0, 0.0, 14.0, 10.0, 0.0, 2.3, 0.26, 'adobe')
    kit.frustum(0.0, 0.0, 10.4, 6.9, 2.3, 2.1, 0.22, 'plaster')
    if lod == 0:
        kit.box(0.0, -3.55, 2.4, 6.0, 0.12, 0.5, 'plaster')
    ramp(kit, 0.0, -9.4, -4.6, 3.4, 2.4, 'earth')
    kit.box(0.0, -3.6, 2.3, 2.2, 2.2, 2.1, 'adobe')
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
    """The Chimú audiencia: a raised hall on its own platform, reached by a front ramp, with niches and a
    stepped upper volume. The compound's monument piece."""
    kit = ak.Kit(mats, MATERIALS, lod, 161)
    kit.frustum(0.0, 0.0, 9.0, 7.0, 0.0, 1.3, 0.2, 'adobe')
    inner_w, inner_d, height = 7.0, 5.0, 2.6
    ak.wall(kit, inner_w, inner_d, height, 0.55, front=[(inner_w / 2, 1.4, 1.8, 0.0)], wall_key='plaster')
    kit.box(0.0, 0.0, 1.3 + height, inner_w + 0.3, inner_d + 0.3, 0.26, 'earth')
    if lod == 0:
        for i in range(3):
            x = -2.2 + i * 2.2
            kit.box(x, -inner_d / 2 - 0.03, 2.45, 0.8, 0.08, 1.0, 'dark')
    kit.box(0.0, inner_d / 2 - 0.8, 1.3 + height, 4.2, 2.2, 1.4, 'adobe')
    kit.box(0.0, inner_d / 2 - 0.8, 2.7 + height, 4.5, 2.5, 0.2, 'adobe')
    return kit


# ------------------------------------------------------------------------- Chan Chan and the Inca order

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
    kit.box(0.0, 0.0, h, w + 0.1, d + 0.1, 0.16, 'adobe_dark')
    return kit


def dam_works(mats, lod):
    """The Inca crew's yard at the canal intake before the cut: heaps of earth and fieldstone, bundles of
    cane and the stakes that will hold them, laid out beside the gate."""
    kit = ak.Kit(mats, MATERIALS, lod, 431)
    kit.frustum(-1.6, 0.6, 2.6, 2.0, 0.0, 0.9, 0.7, 'earth')
    kit.frustum(1.4, 0.9, 2.2, 1.8, 0.0, 0.7, 0.55, 'earth')
    stones = ((0.2, -1.0), (0.8, -1.3), (-0.5, -1.4), (1.6, -0.8), (-1.4, -1.0), (2.2, -1.5))
    for i, (x, y) in enumerate(stones):
        size = 0.42 + 0.1 * (i % 3)
        kit.box(x, y, 0.0, size, size * 0.9, size * 0.7, 'adobe_dark')
    for i in range(4 if lod == 0 else 2):
        kit.box(-2.4 + i * 0.5, -0.4, 0.0, 0.32, 2.2, 0.3, 'cane')
    for i in range(6 if lod == 0 else 3):
        kit.cylinder(2.6 + (i % 2) * 0.3, -0.2 + i * 0.25, 0.0, 1.4, 0.06, 'wood', 5 if lod == 0 else 4)
    return kit


def dam(mats, lod):
    """The cut: an earth and stone bank thrown across the canal at its intake, faced with fieldstone on the
    upstream side and pinned by rows of stakes and cane fascines. Its form is an abstraction; the cut itself
    is a late tradition (see the dossier)."""
    kit = ak.Kit(mats, MATERIALS, lod, 441)
    length, base, crest, height = 7.0, 3.4, 1.4, 1.5
    battered(kit, 0.0, 0.0, length, base, crest, height, 'earth')
    face = -base / 2 + 0.35
    for i in range(9 if lod == 0 else 4):
        x = -length / 2 + 0.5 + i * (length - 1.0) / (8 if lod == 0 else 3)
        kit.box(x, face, 0.0, 0.62, 0.5, 0.8 + 0.15 * (i % 2), 'adobe_dark')
    for side in (-1, 1):
        for i in range(8 if lod == 0 else 3):
            x = -length / 2 + 0.4 + i * (length - 0.8) / (7 if lod == 0 else 2)
            kit.cylinder(x, side * (crest / 2 + 0.1), height - 0.3, height + 0.5, 0.06, 'wood',
                         5 if lod == 0 else 4)
    kit.box(0.0, 0.0, height, length - 0.4, 0.5, 0.26, 'cane')
    return kit


TAMBO = (24.0, 18.0, 2.8, 0.7)


def tambo_wall(kit, p0, p1, height, thick, door=None, key='plaster'):
    """One wall of the Inca compound; `door` is (u centre, base width) for a trapezoidal doorway."""
    length = math.dist(p0, p1)
    if door:
        uc, width = door
        top = width * 0.72
        outline = [(0.0, 0.0), (uc - width / 2, 0.0), (uc - top / 2, 2.3), (uc + top / 2, 2.3),
                   (uc + width / 2, 0.0), (length, 0.0), (length, height), (0.0, height)]
    else:
        outline = [(0.0, 0.0), (length, 0.0), (length, height), (0.0, height)]
    kit.slab(p0, p1, thick, outline, key)


def kallanka(mats, lod, roofed=True, wall_h=2.6):
    """The great hall of an Inca administrative centre: a long adobe room with doorways on its front and a
    thatched gable roof."""
    kit = ak.Kit(mats, MATERIALS, lod, 451)
    w, d = 15.0, 5.6
    doors = [(x, 1.5, 2.0, 0.0) for x in (3.0, 7.5, 12.0)]
    ak.wall(kit, w, d, wall_h, 0.6, front=doors if wall_h > 2.0 else (), wall_key='plaster',
            hole_key='frieze_red')
    if roofed:
        ak.gable_roof(kit, w, d, wall_h, 2.1, 'cane')
    else:
        for x in (-w / 2 + 0.4, 0.0, w / 2 - 0.4):
            kit.cylinder(x, 0.0, 0.0, wall_h + 1.9, 0.12, 'wood', 6 if lod == 0 else 4)
        kit.box(0.0, 0.0, wall_h + 1.9, w, 0.22, 0.22, 'wood')
    return kit


def ushnu(kit, cx, cy):
    """The ushnu: a small two-tier platform with a stair, where the Inca's representative presided."""
    kit.frustum(cx, cy, 4.4, 4.4, 0.0, 0.8, 0.2, 'earth')
    kit.frustum(cx, cy + 0.4, 3.0, 2.8, 0.8, 0.6, 0.15, 'plaster')
    ak.stairs(kit, cx, cy - 3.2, cy - 2.0, 1.4, 0.8, 3 if kit.lod == 0 else 2, 'earth')


def tambo_enclosure(kit, heights, lod):
    """The compound's four walls; `heights` gives (front, right, back, left) so the works can stand lower."""
    w, d, _, t = TAMBO
    hx, hy = w / 2, d / 2
    corners = [(-hx, -hy), (hx, -hy), (hx, hy), (-hx, hy)]
    for i in range(4):
        p0, p1 = corners[i], corners[(i + 1) % 4]
        door = (w / 2, 2.0) if i == 0 and heights[0] > 2.3 else None
        if i == 0 and heights[0] <= 2.3:
            # The front still open on the works: two stubs either side of the gap.
            tambo_wall(kit, (-hx, -hy), (-2.5, -hy), heights[0], t)
            tambo_wall(kit, (2.5, -hy), (hx, -hy), heights[0], t)
            continue
        tambo_wall(kit, p0, p1, heights[i], t, door)
    if lod == 0 and heights[0] > 2.3:
        face = -hy - t / 2 - 0.02
        for x in (-9.0, -6.0, -3.5, 3.5, 6.0, 9.0):
            trapezoid_niche(kit, x, face, 0.9, 0.7, 1.1, 'frieze_red')
        for sx in (-1, 1):
            kit.box(sx * (w / 2 + 0.02), 0.0, 0.0, 0.06, d, 0.6, 'frieze_red')
        kit.box(0.0, -hy - t / 2 - 0.04, 0.0, w, 0.06, 0.6, 'frieze_red')


def inca_tambo(mats, lod):
    """The Inca administrative centre beside the conquered capital, in coastal adobe with highland forms:
    a walled compound entered by a trapezoidal doorway, the kallanka at the back, an ushnu in the court and a
    row of storerooms. Its plan is inferred from the Inca centres of the north coast, such as Farfán in the
    Jequetepeque valley, built over a Chimú centre (see the dossier)."""
    kit = ak.Kit(mats, MATERIALS, lod, 461)
    w, d, h, t = TAMBO
    tambo_enclosure(kit, (h, h, h, h), lod)
    kit.box(0.0, 0.0, 0.0, w - 2 * t, d - 2 * t, 0.06, 'earth')
    ak.merge_kit(kit, kallanka(mats, lod), (0.0, d / 2 - 3.6, 0.0))
    ushnu(kit, -6.0, -1.2)
    for i in range(4):
        x = w / 2 - 2.0
        y = -d / 2 + 2.2 + i * 2.6
        kit.box(x, y, 0.0, 2.4, 2.3, 2.2, 'plaster')
        kit.box(x, y, 2.2, 2.6, 2.5, 0.16, 'earth')
        if lod == 0:
            kit.box(x - 1.23, y, 0.6, 0.06, 0.8, 1.0, 'frieze_red')
    return kit


def inca_tambo_works(mats, lod):
    """The Inca centre going up: the compound walls at different heights and the front still open, the
    kallanka's walls half raised with its posts and ridge pole waiting for the thatch, stacks of adobes, the
    mud pit and an earth ramp against the back wall."""
    kit = ak.Kit(mats, MATERIALS, lod, 471)
    w, d, _, t = TAMBO
    tambo_enclosure(kit, (1.2, 2.0, 2.4, 1.5), lod)
    kit.box(0.0, 0.0, 0.0, w - 2 * t, d - 2 * t, 0.06, 'earth')
    ak.merge_kit(kit, kallanka(mats, lod, roofed=False, wall_h=1.3), (0.0, d / 2 - 3.6, 0.0))
    for x, y, layers in ((-7.5, -4.5, 6), (-4.5, -5.6, 4), (6.5, -5.0, 5), (8.6, -2.6, 3)):
        adobe_stack(kit, x, y, 0.0, 3, 2, layers)
    kit.box(4.0, 0.6, 0.0, 3.0, 2.4, 0.1, 'earth')
    enclosure(kit, 4.0, 0.6, 0.0, 3.4, 2.8, 0.3, 0.3, 'adobe')
    ak.stairs(kit, -8.0, d / 2 - 5.2, d / 2 - 0.4, 2.2, 2.4, 4 if lod == 0 else 2, 'earth')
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
    'platform': platform,
    'plaza': plaza,
    'niche_wall': niche_wall,
    'audiencia': audiencia,
    'ciudadela_wall': ciudadela_wall,
    'ciudadela_gate': ciudadela_gate,
    'depositos': depositos,
    'dam_works': dam_works,
    'dam': dam,
    'inca_tambo_works': inca_tambo_works,
    'inca_tambo': inca_tambo,
}

def main():
    ak.run_kit(
        kit=KIT,
        materials=MATERIALS,
        tile=TILE,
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
        collision='mocheCityBlockers / chimuCityBlockers in src/model/defs/mocheChimuCity.ts',
        export_dir=EXPORT_DIR,
        game_dir=GAME_DIR,
        source_blend=SOURCE_BLEND,
        tint_sets={'flat': ('earth',), 'earth': ('earth',), 'dark': ('dark', 'wood', 'cane')},
    )


if __name__ == '__main__':
    main()
