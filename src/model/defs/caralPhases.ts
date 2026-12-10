import { standsAt as genericStandsAt, type SitePhasePlan } from './sitePhases';

/** Construction states of the Caral Pyramid Mayor (act III of docs/design/caral-model-mission.md). */
export type CaralMayorPhase = 'aspero' | 'terrace' | 'foundation' | 'fill' | 'finished' | 'in_use' | 'late' | 'sealed';

/**
 * `aspero` is m1's opening: the Huaca de los Ídolos before its act I enlargement (the next phase raises its
 * third platform). `terrace` is the reserved, empty terrace before the works: m1 opens there and nothing of Caral Alto stands
 * until the player starts the monumental project. Act III builds the city and shows it in use; `late` is the city's final built form during the act IV
 * drought, when the dwellings are already granodiorite (docs/historia/campanas/caral.md, issue #436).
 */
export const CARAL_PHASE_PLAN: SitePhasePlan = {
  phases: ['aspero', 'terrace', 'foundation', 'fill', 'finished', 'in_use', 'late', 'sealed'],
  initial: 'in_use',
};

/** Whether a Caral placement stands while the Pyramid Mayor is in `phase`. */
export function standsAt(p: { since?: CaralMayorPhase }, phase: CaralMayorPhase): boolean {
  return genericStandsAt(p.since, phase, CARAL_PHASE_PLAN);
}
