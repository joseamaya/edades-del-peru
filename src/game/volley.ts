import { unitClassFor } from '../model/defs/units';
import { angleTo } from '../util/math';
import type { Unit } from '../entities/Unit';

/**
 * Fire by ranks, the player's volley order (plan step 5 of `docs/design/batallas-de-epoca.md`), the same beat
 * the enemy's `volley` tactic plays in `BattleGroups.openFire`. The selected men halt where they stand in a
 * defensive stance, so each shoots what comes within range and none chases; they face the enemy; and the rear
 * half of the shooters starts half a reload behind the front half, so the ranks fire in turn and the fire never
 * stops. The stance holds until the player gives another order.
 *
 * `enemy` is the point the line faces (the nearest enemy); without one the men keep their facing. Returns the
 * number of shooters, 0 when the selection has none (then nothing changes).
 */
export function fireByRanks(units: readonly Unit[], enemy: { x: number; z: number } | null): number {
  const live = units.filter((u) => !u.dead);
  const shooters = live.filter((u) => unitClassFor(u.kind) === 'ranged' && u.stats.range > 0);
  if (shooters.length === 0) return 0;
  const cx = live.reduce((s, u) => s + u.pos.x, 0) / live.length;
  const cz = live.reduce((s, u) => s + u.pos.z, 0) / live.length;
  const yaw = enemy ? angleTo(cx, cz, enemy.x, enemy.z) : null;
  for (const u of live) {
    u.clearOrders();
    u.setCombatStance('defensivo');
    if (yaw !== null) u.targetYaw = yaw;
  }
  // Front to back along the facing; the front half fires first.
  const fx = Math.cos(yaw ?? shooters[0].yaw);
  const fz = Math.sin(yaw ?? shooters[0].yaw);
  const ranked = [...shooters].sort(
    (a, b) => b.pos.x * fx + b.pos.z * fz - (a.pos.x * fx + a.pos.z * fz) || a.id - b.id,
  );
  const front = Math.ceil(ranked.length / 2);
  ranked.forEach((u, i) => {
    u.attackCooldown = i < front ? 0 : u.stats.attackSpeed * 0.5;
  });
  return shooters.length;
}
