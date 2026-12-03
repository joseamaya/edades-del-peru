import { layoutBlockers, type ArchFootprint, type ArchPlacement } from './architectureKit';
import { COLONIAL_KIT_FOOTPRINTS } from './colonialCity';
import { CUSCO_KIT_FOOTPRINTS } from './cuscoCity';
import { REPUBLIC_KIT_FOOTPRINTS } from './republicCity';
import { WARI_KIT_FOOTPRINTS } from './wariChancaCity';
import { CITY_SKIRTS, type CitySkirtKit, type CitySkirtSiteId } from './citySkirts';
import type { SiteBlocker } from './sites';

/**
 * The urban fabric `citySkirts.ts` lays around the authored plazas. The generated module is plain data;
 * this one derives what the game needs from it, so the renderer and the headless match read one list.
 */

const FOOTPRINTS: Record<CitySkirtKit, Partial<Record<string, ArchFootprint>>> = {
  colonial: COLONIAL_KIT_FOOTPRINTS,
  cusco: CUSCO_KIT_FOOTPRINTS,
  republic: REPUBLIC_KIT_FOOTPRINTS,
  wari: WARI_KIT_FOOTPRINTS,
};

const BLOCKERS = new Map<CitySkirtSiteId, SiteBlocker[]>();

/** The fabric a site draws, in addition to its plaza composition. */
export function citySkirtPlacements(id: CitySkirtSiteId): readonly ArchPlacement[] {
  return CITY_SKIRTS[id].placements;
}

/** The blockers of that fabric, from the same placements (walls, not eaves), phases included. */
export function citySkirtBlockers(id: CitySkirtSiteId): SiteBlocker[] {
  const cached = BLOCKERS.get(id);
  if (cached) return cached;
  const out = layoutBlockers(CITY_SKIRTS[id].placements, FOOTPRINTS[CITY_SKIRTS[id].kit]);
  BLOCKERS.set(id, out);
  return out;
}

/** Whether a site has fabric at all: the mission boundary asks about any authored site. */
export function hasCitySkirt(id: string): id is CitySkirtSiteId {
  return Object.hasOwn(CITY_SKIRTS, id);
}

/** Whether (x, z) falls inside the fabric grown by `pad`: the ground a house and its yard occupy. */
export function insideCitySkirt(id: string, x: number, z: number, pad = 0): boolean {
  if (!hasCitySkirt(id)) return false;
  return citySkirtBlockers(id).some(
    (blocker) => Math.abs(x - blocker.x) <= blocker.w / 2 + pad && Math.abs(z - blocker.z) <= blocker.d / 2 + pad,
  );
}
