import { RNG } from '../../util/rng';
import type { GroundCoverPlacement } from './groundCover';
import type { BurnPatch } from './hazards';

/** Tufts per square metre at the heart of the grass. */
const TUFTS_PER_M2 = 1.25;

/** Share of the patch's radius the burnt ground reaches before its ragged edge; the grass stops with it. */
export const BURNT_REACH = 0.88;

/**
 * The long dry grass of a `burn` patch, standing until the fire crosses it (`GroundCover.setBurn`): in drifts, with
 * bare ground between them, and thinning towards the edge of the patch.
 */
export function planDryGrass(
  patch: BurnPatch,
  mapSize: number,
  seed: number,
  blocked: (x: number, z: number) => boolean,
): GroundCoverPlacement[] {
  const rng = new RNG((seed * 2654435761 + 0x6a09e6) >>> 0);
  const [cx, cz, rx, rz] = [patch.x, patch.z, patch.rx, patch.rz].map((v) => v * mapSize) as [
    number,
    number,
    number,
    number,
  ];
  const out: GroundCoverPlacement[] = [];
  const tries = Math.round(4 * rx * rz * TUFTS_PER_M2);
  for (let i = 0; i < tries; i++) {
    const x = rng.range(cx - rx, cx + rx);
    const z = rng.range(cz - rz, cz + rz);
    const keep = rng.float();
    const rotY = rng.range(0, Math.PI * 2);
    const scale = rng.range(1.15, 1.9);
    const reach = Math.hypot((x - cx) / rx, (z - cz) / rz);
    if (reach >= BURNT_REACH) continue;
    const drift = 0.55 + 0.45 * Math.sin(x * 0.21 + Math.sin(z * 0.17) * 1.8) * Math.cos(z * 0.24 - x * 0.06);
    if (keep > drift * Math.min(1, (BURNT_REACH - reach) * 5) || blocked(x, z)) continue;
    out.push({ species: 'ichu', x, z, rotY, scale });
  }
  return out;
}
