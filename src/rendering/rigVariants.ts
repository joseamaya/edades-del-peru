import type { RigClipState, RigVariant } from '../model/defs/modelAssets';
import { isAndeanVariant } from '../model/defs/andeanCharacters';
import { isEnslavedVariant, isPeasantVariant, isPostColonialVariant } from '../model/defs/postColonialCharacters';
import { isRebeldeVariant } from '../model/defs/rebeldeCharacters';
import { isModernVariant } from '../model/defs/modernCharacters';
import { dressCaravan } from './caravanAttire';
import { dressPostColonial } from './postColonialAttire';
import { dressRebelde } from './rebeldeAttire';
import { dressModern } from './modernAttire';
import { dressMounted } from './mountedAttire';
import { dressSiege } from './siegeAttire';
import { isMountedVariant } from '../model/defs/mountedCharacters';
import { isSiegeVariant } from '../model/defs/siegeCharacters';
import { isVehicleVariant } from '../model/defs/vehicleCharacters';
import type { WorkTool } from '../campaign/types';
import type { RigInstance } from './RigInstance';
import { dressVehicle } from './vehicleAttire';
import { dressCaralWorker } from './workerAttire';

export interface RigVariantHandle {
  /** `resource` names the load: `food`, `fish`, `wood`, `stone` or `silver` (see `workerLoads.ts`). */
  setCarrying?(carrying: boolean, color?: number, resource?: string): void;
  setTask?(state: RigClipState): void;
  /** Kind of the resource node being worked ('fishing' swaps the tool for a net), or null. */
  setGatherKind?(kind: string | null): void;
  /** The iron tool in the hands during a work turn, or null; only the peoples that have one implement it. */
  setWorkTool?(tool: WorkTool | null): void;
  /** Whether a fisher's net is back in the hand (it is hidden while cast; see FishingNetFx). */
  setNetInHand?(inHand: boolean): void;
  /** Re-tint the body painted under the Andean tunic/skirt after a hero accent changes the cloth. */
  setClothColors?(clothTint: number): void;
  /** Per-frame presentation after the rig's own mixer (a rider seated on a mount). */
  update?(dt: number): void;
  /** The rig started its death clip. */
  onDeath?(): void;
  dispose(): void;
}

/** Apply the presentation-only dressing for a rig variant. */
export function applyRigVariant(rig: RigInstance, variant: RigVariant): RigVariantHandle | null {
  if (variant === 'caravan') return dressCaravan(rig);
  if (isMountedVariant(variant)) return dressMounted(rig, variant);
  if (isSiegeVariant(variant)) return dressSiege(rig, variant);
  if (isVehicleVariant(variant)) return dressVehicle(rig, variant);
  if (isModernVariant(variant)) return dressModern(rig, variant);
  if (isRebeldeVariant(variant)) return dressRebelde(rig, variant);
  if (isPostColonialVariant(variant) || isEnslavedVariant(variant) || isPeasantVariant(variant))
    return dressPostColonial(rig, variant);
  if (variant.startsWith('caral_') || variant.startsWith('inca_') || isAndeanVariant(variant)) {
    return dressCaralWorker(rig, variant);
  }
  return null;
}
