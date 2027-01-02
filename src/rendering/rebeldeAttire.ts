import type { RigVariant } from '../model/defs/modelAssets';
import { isRebeldeVariant, rebeldeRoleForVariant, rebeldeSpecForVariant } from '../model/defs/rebeldeCharacters';
import type { RigInstance } from './RigInstance';
import type { RigVariantHandle } from './rigVariants';
import { dressUniform } from './uniformAttire';

/** Presentation-only homespun of the 1780 and 1814 rebels and of the villages of the Breña. */
export function dressRebelde(rig: RigInstance, variant: RigVariant): RigVariantHandle | null {
  if (!isRebeldeVariant(variant)) return null;
  const role = rebeldeRoleForVariant(variant);
  if (!role) return null;
  return dressUniform(rig, variant, rebeldeSpecForVariant(variant), role);
}
