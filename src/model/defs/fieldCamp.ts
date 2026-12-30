import { CAMP_TENT, CHIEFS_TENT, type TentSize } from '../campTent';
import type { SiteBlocker } from './sites';

/**
 * The tents of an Inca army in the field, drawn by `MissionMarkers` (`field_camp`).
 *
 * Documented: the road storehouses kept «toldos para la gente de guerra» (Cieza, Señorío, ch. XXIII) and Tupac Inca
 * had many made «para dormir en los lugares desiertos» (ch. LX); at Cajamarca in 1532 the tents were of cotton, the
 * leader's in the middle and the men's lances stuck in the ground outside them (Xerez). Inferred or the game's: the
 * shape and size of the tents (the Chanca camp's), their light cloth, their number, and the messes round a hearth.
 */
export interface FieldTent {
  x: number;
  z: number;
  /** Yaw of the door (+Z at 0). */
  yaw: number;
}
export interface FieldCamp {
  tents: readonly FieldTent[];
  /** The leader's larger tent, where no building of the player stands for it. */
  chief?: FieldTent;
  hearths: readonly { x: number; z: number }[];
}

export interface Mess {
  dx: number;
  dz: number;
  tents: number;
  /** The side of the hearth the tents stand on, as a yaw: 0 south, π/2 east, π north, -π/2 west. */
  side: number;
}

const TENT_REACH = 6.6;
const TENT_STEP = 0.85;

/** Lays out a camp round `centre`: each mess is an arc of tents, their doors to its hearth. */
export function fieldCamp(centre: { x: number; z: number }, messes: readonly Mess[], chief?: FieldTent): FieldCamp {
  const hearths = messes.map(({ dx, dz }) => ({ x: centre.x + dx, z: centre.z + dz }));
  const tents = messes.flatMap((mess, index) =>
    Array.from({ length: mess.tents }, (_, k): FieldTent => {
      // Pitched by hand: no two stand quite alike.
      const uneven = (((index * 3 + k * 5) % 7) - 3) / 3;
      const angle = mess.side + (k - (mess.tents - 1) / 2) * TENT_STEP;
      const reach = TENT_REACH + uneven * 0.4;
      return {
        x: hearths[index]!.x + Math.sin(angle) * reach,
        z: hearths[index]!.z + Math.cos(angle) * reach,
        yaw: angle + Math.PI + uneven * 0.14,
      };
    }),
  );
  return { tents, hearths, ...(chief ? { chief } : {}) };
}

/** Nobody walks through a tent: what blocks comes from the layout that is drawn. */
export function fieldCampBlockers(camp: FieldCamp, since?: string): SiteBlocker[] {
  const block = ({ x, z, yaw }: FieldTent, { half }: TentSize): SiteBlocker => {
    const [cos, sin] = [Math.abs(Math.cos(yaw)), Math.abs(Math.sin(yaw))];
    return {
      x,
      z,
      w: 2 * (half.w * cos + half.d * sin),
      d: 2 * (half.w * sin + half.d * cos),
      ...(since ? { since } : {}),
    };
  };
  return [...camp.tents.map((tent) => block(tent, CAMP_TENT)), ...(camp.chief ? [block(camp.chief, CHIEFS_TENT)] : [])];
}
