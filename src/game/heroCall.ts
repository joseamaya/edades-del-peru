import { heroCall } from '../model/defs/heroCalls';
import { distance2D } from '../util/math';
import type { Unit } from '../entities/Unit';
import { isCivilianKind } from '../model/defs/units';

/**
 * The commander calls his men (`HERO_CALLS`): every fighter of his side who hears it keeps heart for a while.
 * Returns the men who heard it, none when he cannot call now.
 */
export function callMen(hero: Unit, units: Iterable<Unit>): Unit[] {
  const call = heroCall(hero.tag);
  if (!call || hero.dead || hero.yielded || hero.callCooldown > 0) return [];
  const men = [...units].filter(
    (u) =>
      u.owner === hero.owner &&
      !u.dead &&
      !u.bystander &&
      u.garrisonedIn === null &&
      !isCivilianKind(u.kind) &&
      distance2D(u.pos.x, u.pos.z, hero.pos.x, hero.pos.z) <= call.radius,
  );
  for (const u of men) u.heartened = call.seconds;
  hero.callCooldown = call.cooldown;
  return men;
}
