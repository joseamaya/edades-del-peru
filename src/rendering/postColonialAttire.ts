import type { RigVariant } from '../model/defs/modelAssets';
import {
  ENSLAVED_SPEC,
  PEASANT_SPEC,
  isEnslavedVariant,
  isPeasantVariant,
  isPostColonialVariant,
  postColonialRoleForVariant,
  postColonialSpecForVariant,
} from '../model/defs/postColonialCharacters';
import type { RigInstance } from './RigInstance';
import type { RigVariantHandle } from './rigVariants';
import { dressUniform } from './uniformAttire';

/**
 * Presentation-only colonial/republican uniforms on the shared humanoid rig.
 * The coat/hat/weapon colours and silhouettes follow the abstractions in
 * `docs/historia/atuendos.md` §6; no new historical claim is introduced.
 */
export function dressPostColonial(rig: RigInstance, variant: RigVariant): RigVariantHandle | null {
  if (isEnslavedVariant(variant)) return dressUniform(rig, variant, ENSLAVED_SPEC, 'worker');
  if (isPeasantVariant(variant)) return dressUniform(rig, variant, PEASANT_SPEC, 'worker');
  if (!isPostColonialVariant(variant)) return null;
  const spec = postColonialSpecForVariant(variant);
  if (!spec) return null;
  return dressUniform(rig, variant, spec, postColonialRoleForVariant(variant));
}
