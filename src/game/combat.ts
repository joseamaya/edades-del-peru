import { angleDelta, clamp } from '../util/math';
import type { DamageClass } from '../model/defs/units';

/** Armor of a defender: `light`/`heavy` for units, `building` for structures. */
export interface ArmorProfile {
  light: number;
  heavy: number;
  /** Building armor, used only by `fortified` attacks (siege). */
  building?: number;
}

/** Upper bound on the civilization/technology armor damage reduction. */
export const ARMOR_BONUS_CAP = 0.8;

/** The defender armor a given attack type strikes. */
export function armorForType(damageType: DamageClass, armor: ArmorProfile): number {
  if (damageType === 'light') return armor.light;
  if (damageType === 'heavy') return armor.heavy;
  return armor.building ?? armor.heavy;
}

/**
 * Final damage of an attack: the attacker's `damageType` selects the defender's
 * armor (light/heavy/fortified), then the civilization/technology armor bonus
 * (`armorMult`, e.g. 1.1 = "+10% armor") reduces the remainder. Buildings carry a
 * single armor value, so `Game.resolveDamage` sets all three fields to it and every
 * attack type is reduced by it (siege included). Damage never drops below 1.
 */
export function computeDamage(
  damage: number,
  damageType: DamageClass,
  armor: ArmorProfile,
  armorMult = 1,
  classBonus = 0,
): number {
  const base = armorForType(damageType, armor);
  const bonus = clamp(armorMult - 1, 0, ARMOR_BONUS_CAP);
  return Math.max(1, (damage - base) * (1 - bonus) * (1 + classBonus));
}

/** Damage bonus/penalty per unit of height advantage. */
const ELEVATION_BONUS_PER_UNIT = 0.03;
/** Upper bound on the height-advantage damage change (either direction). */
export const ELEVATION_BONUS_CAP = 0.25;

/**
 * Height advantage (PRP §7): a unit attacking from higher ground deals more
 * damage, one attacking uphill less, clamped to ±25%. Pure and bounded, so it is
 * deterministic and unit-testable.
 */
export function elevationDamageMultiplier(attackerY: number, targetY: number): number {
  if (!Number.isFinite(attackerY) || !Number.isFinite(targetY)) return 1;
  return clamp(1 + (attackerY - targetY) * ELEVATION_BONUS_PER_UNIT, 1 - ELEVATION_BONUS_CAP, 1 + ELEVATION_BONUS_CAP);
}

/** A blow from the side (more than 60° off the target's facing) deals this much more. */
export const FLANK_BONUS = 0.25;
/** A blow from behind (more than 120° off the target's facing) deals this much more. */
export const REAR_BONUS = 0.5;

/**
 * Flank and rear (plan step 4): a man can only parry and dress against what is in front of him. A blow that
 * comes from more than 60° off the way the target faces deals `FLANK_BONUS` more, from more than 120°
 * `REAR_BONUS` more. Shots get half: a volley into a flank enfilades the line, but a musket ball does not
 * need to get round a shield. `targetYaw` is the target's facing (angle from +X, as `angleTo`).
 */
export function flankMultiplier(
  targetYaw: number,
  target: { x: number; z: number },
  attacker: { x: number; z: number },
  ranged: boolean,
): number {
  const dx = attacker.x - target.x;
  const dz = attacker.z - target.z;
  if (!Number.isFinite(targetYaw) || dx * dx + dz * dz < 1e-6) return 1;
  const off = Math.abs(angleDelta(targetYaw, Math.atan2(dz, dx)));
  const bonus = off > (2 * Math.PI) / 3 ? REAR_BONUS : off > Math.PI / 3 ? FLANK_BONUS : 0;
  return 1 + (ranged ? bonus / 2 : bonus);
}
