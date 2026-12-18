"""Shared relief tools for the authored heightmap generators (scripts/build_*_heightmap.py).

The generators sketch each mission's geography with smooth masks (a terrace, a river, a ring of hills).
These helpers add what hand-made masks lack: fractal relief, gullies cut by running water, scree at the
foot of steep slopes, and the derived maps (slope, curvature, flow) that let the ground paint follow the
relief instead of circles.

All functions work on numpy arrays indexed ``[z, x]`` with a uniform ``cell`` size in metres, and are
deterministic for a given seed, so a regenerated map is identical.
"""
from __future__ import annotations

import math
import random

import numpy as np


def smoothstep(a: float, b: float, x: np.ndarray | float) -> np.ndarray | float:
    t = np.clip((np.asarray(x, dtype=np.float64) - a) / (b - a), 0.0, 1.0)
    out = t * t * (3.0 - 2.0 * t)
    return float(out) if np.ndim(out) == 0 else out


# --- noise -----------------------------------------------------------------------------------------------


def _hash2(ix: np.ndarray, iz: np.ndarray, seed: int) -> np.ndarray:
    """Integer lattice hash in [0, 1)."""
    h = (ix.astype(np.int64) * 374761393 + iz.astype(np.int64) * 668265263 + seed * 2147483647) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h = h ^ (h >> 16)
    return (h & 0xFFFFFF) / float(0x1000000)


def gradient_noise(x: np.ndarray, z: np.ndarray, seed: int = 0) -> np.ndarray:
    """Perlin-style gradient noise in about [-0.7, 0.7]."""
    x0 = np.floor(x)
    z0 = np.floor(z)
    fx = x - x0
    fz = z - z0
    ux = fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0)
    uz = fz * fz * fz * (fz * (fz * 6.0 - 15.0) + 10.0)

    def corner(dx: int, dz: int) -> np.ndarray:
        a = _hash2(x0 + dx, z0 + dz, seed) * (2.0 * math.pi)
        return np.cos(a) * (fx - dx) + np.sin(a) * (fz - dz)

    n00 = corner(0, 0)
    n10 = corner(1, 0)
    n01 = corner(0, 1)
    n11 = corner(1, 1)
    a = n00 + (n10 - n00) * ux
    b = n01 + (n11 - n01) * ux
    return a + (b - a) * uz


def fbm(x: np.ndarray, z: np.ndarray, octaves: int = 5, seed: int = 0, lacunarity: float = 2.03, gain: float = 0.5) -> np.ndarray:
    """Fractal sum of gradient noise, roughly in [-1, 1]; ``x``/``z`` are in noise units (1 = one feature)."""
    total = np.zeros_like(x, dtype=np.float64)
    amp = 1.0
    norm = 0.0
    freq = 1.0
    for o in range(octaves):
        total += amp * gradient_noise(x * freq, z * freq, seed + o * 131)
        norm += amp
        amp *= gain
        freq *= lacunarity
    return total / norm * 1.6


def ridged(x: np.ndarray, z: np.ndarray, octaves: int = 5, seed: int = 0) -> np.ndarray:
    """Ridged multifractal in [0, 1]: sharp crests and soft valleys, the look of eroded hills."""
    total = np.zeros_like(x, dtype=np.float64)
    amp = 0.5
    freq = 1.0
    weight = np.ones_like(x, dtype=np.float64)
    norm = 0.0
    for o in range(octaves):
        n = 1.0 - np.abs(gradient_noise(x * freq, z * freq, seed + o * 977) * 1.4)
        n = np.clip(n, 0.0, 1.0) ** 2
        n *= weight
        weight = np.clip(n * 2.0, 0.0, 1.0)
        total += n * amp
        norm += amp
        amp *= 0.5
        freq *= 2.1
    return total / norm


def warp(x: np.ndarray, z: np.ndarray, strength: float, scale: float, seed: int = 0) -> tuple[np.ndarray, np.ndarray]:
    """Domain warp: bends straight noise features into meanders and spurs."""
    wx = fbm(x * scale + 3.1, z * scale + 7.7, 3, seed + 11)
    wz = fbm(x * scale + 9.4, z * scale + 1.3, 3, seed + 23)
    return x + wx * strength, z + wz * strength


# --- derived maps ----------------------------------------------------------------------------------------


def slope(h: np.ndarray, cell: float) -> np.ndarray:
    """Gradient magnitude (metres per metre)."""
    gz, gx = np.gradient(h, cell)
    return np.hypot(gx, gz)


def curvature(h: np.ndarray, cell: float, radius: int = 2) -> np.ndarray:
    """Mean curvature proxy: positive on crests (convex), negative in gullies (concave), metres."""
    blurred = box_blur(h, radius)
    return (h - blurred) / max(cell, 1e-6)


def box_blur(a: np.ndarray, radius: int) -> np.ndarray:
    if radius <= 0:
        return a.copy()
    p = np.pad(a, radius, mode='edge')
    c = np.cumsum(np.cumsum(p, axis=0), axis=1)
    c = np.pad(c, ((1, 0), (1, 0)))
    k = 2 * radius + 1
    s = c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]
    return s / (k * k)


_D8 = ((-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1))


def flow_accumulation(h: np.ndarray) -> np.ndarray:
    """D8 upstream area in cells (1 on ridges, large along gullies and washes)."""
    rows, cols = h.shape
    padded = np.pad(h, 1, mode='edge')
    best = np.zeros_like(h)
    target = np.full(h.shape, -1, dtype=np.int64)
    idx = np.arange(rows * cols).reshape(rows, cols)
    for dz, dx in _D8:
        nb = padded[1 + dz : 1 + dz + rows, 1 + dx : 1 + dx + cols]
        drop = (h - nb) / math.hypot(dz, dx)
        zz = np.clip(np.arange(rows)[:, None] + dz, 0, rows - 1)
        xx = np.clip(np.arange(cols)[None, :] + dx, 0, cols - 1)
        better = drop > best
        best = np.where(better, drop, best)
        target = np.where(better, idx[zz, xx], target)
    acc = np.ones(rows * cols)
    flat_target = target.ravel()
    order = np.argsort(-h.ravel(), kind='stable')
    for i in order:
        t = flat_target[i]
        if t >= 0:
            acc[t] += acc[i]
    return acc.reshape(rows, cols)


# --- erosion ---------------------------------------------------------------------------------------------


def hydraulic_erosion(
    h: np.ndarray,
    droplets: int,
    seed: int,
    *,
    spawn: np.ndarray | None = None,
    radius: int = 2,
    inertia: float = 0.05,
    capacity: float = 4.0,
    min_slope: float = 0.01,
    erode_rate: float = 0.3,
    deposit_rate: float = 0.3,
    evaporate: float = 0.02,
    gravity: float = 4.0,
    max_steps: int = 64,
) -> np.ndarray:
    """Particle (droplet) erosion: rain runs downhill, picks up sediment on steep ground and drops it where
    the flow slows. Carves branching gullies and builds small fans. ``spawn`` weights where drops fall."""
    rows, cols = h.shape
    hm = h.astype(np.float64).ravel().tolist()
    rng = random.Random(seed)

    offsets: list[tuple[int, int, float]] = []
    wsum = 0.0
    for dz in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            d = math.hypot(dx, dz)
            if d <= radius:
                w = 1.0 - d / (radius + 1e-6)
                offsets.append((dz, dx, w))
                wsum += w
    offsets = [(dz, dx, w / wsum) for dz, dx, w in offsets]

    if spawn is not None:
        weights = np.clip(spawn, 0.0, None).ravel()
        cdf = np.cumsum(weights)
        total = float(cdf[-1])
        cdf_list = (cdf / total).tolist() if total > 0 else None
    else:
        cdf_list = None

    import bisect

    def height_grad(px: float, pz: float) -> tuple[float, float, float]:
        ix = int(px)
        iz = int(pz)
        fx = px - ix
        fz = pz - iz
        i = iz * cols + ix
        h00 = hm[i]
        h10 = hm[i + 1]
        h01 = hm[i + cols]
        h11 = hm[i + cols + 1]
        gx = (h10 - h00) * (1 - fz) + (h11 - h01) * fz
        gz = (h01 - h00) * (1 - fx) + (h11 - h10) * fx
        hh = h00 * (1 - fx) * (1 - fz) + h10 * fx * (1 - fz) + h01 * (1 - fx) * fz + h11 * fx * fz
        return hh, gx, gz

    for _ in range(droplets):
        if cdf_list is not None:
            cell = bisect.bisect_left(cdf_list, rng.random())
            pz = cell // cols + rng.random()
            px = cell % cols + rng.random()
        else:
            px = rng.random() * (cols - 1)
            pz = rng.random() * (rows - 1)
        if px >= cols - 2 or pz >= rows - 2 or px < 1 or pz < 1:
            continue
        dx = dz = 0.0
        speed = 1.0
        water = 1.0
        sediment = 0.0
        for _step in range(max_steps):
            ix = int(px)
            iz = int(pz)
            fx = px - ix
            fz = pz - iz
            hh, gx, gz = height_grad(px, pz)
            dx = dx * inertia - gx * (1 - inertia)
            dz = dz * inertia - gz * (1 - inertia)
            ln = math.hypot(dx, dz)
            if ln < 1e-9:
                break
            dx /= ln
            dz /= ln
            npx = px + dx
            npz = pz + dz
            if npx < 1 or npz < 1 or npx >= cols - 2 or npz >= rows - 2:
                break
            nh, _, _ = height_grad(npx, npz)
            dh = nh - hh
            cap = max(-dh, min_slope) * speed * water * capacity
            i = iz * cols + ix
            if sediment > cap or dh > 0:
                amount = min(dh, sediment) if dh > 0 else (sediment - cap) * deposit_rate
                sediment -= amount
                hm[i] += amount * (1 - fx) * (1 - fz)
                hm[i + 1] += amount * fx * (1 - fz)
                hm[i + cols] += amount * (1 - fx) * fz
                hm[i + cols + 1] += amount * fx * fz
            else:
                amount = min((cap - sediment) * erode_rate, -dh)
                for oz, ox, w in offsets:
                    zz = iz + oz
                    xx = ix + ox
                    if 0 <= zz < rows and 0 <= xx < cols:
                        j = zz * cols + xx
                        take = amount * w
                        hm[j] -= take
                sediment += amount
            speed = math.sqrt(max(0.0, speed * speed - dh * gravity))
            water *= 1 - evaporate
            px, pz = npx, npz
    return np.array(hm).reshape(rows, cols)


def thermal_erosion(h: np.ndarray, cell: float, talus: float, iterations: int, rate: float = 0.25) -> np.ndarray:
    """Material slides off slopes steeper than ``talus`` (rise per metre) and piles as scree below."""
    out = h.astype(np.float64).copy()
    limit = talus * cell
    for _ in range(iterations):
        p = np.pad(out, 1, mode='edge')
        delta = np.zeros_like(out)
        rows, cols = out.shape
        for dz, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nb = p[1 + dz : 1 + dz + rows, 1 + dx : 1 + dx + cols]
            diff = out - nb
            move = np.where(diff > limit, (diff - limit) * rate * 0.25, 0.0)
            delta -= move
            # the neighbour gains what this cell loses
            gain = np.zeros_like(out)
            src = move
            if dz == -1:
                gain[:-1, :] = src[1:, :]
            elif dz == 1:
                gain[1:, :] = src[:-1, :]
            elif dx == -1:
                gain[:, :-1] = src[:, 1:]
            else:
                gain[:, 1:] = src[:, :-1]
            delta += gain
        out += delta
    return out
