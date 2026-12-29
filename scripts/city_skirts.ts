/**
 * Lays the urban fabric that fills an authored city beyond its plaza: rows of houses on a street grid,
 * written to `src/model/defs/citySkirts.ts`.
 *
 * The script owns the layout; the game reads the generated file, so the renderer and the headless match
 * draw and block the same houses. Run `yarn skirts` after changing a site, its blockers or a mission that
 * uses it; `tests/city-skirts.test.ts` fails when the committed file no longer matches the plan.
 */
import { QUIPAIPAN_CUSCO, quipaipanCityBlockers, quipaipanWorksBlockers } from '../src/model/defs/quipaipanCamp';
import { cusco1536WorksBlockers } from '../src/model/defs/cusco1536Works';
import { vilcabambaWorksBlockers } from '../src/model/defs/vilcabambaWorks';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MISSIONS } from '../src/campaign/defs/campaign';
import type { MissionDef, MissionPoint } from '../src/campaign/types';
import { layoutBlockers, type ArchPlacement } from '../src/model/defs/architectureKit';
import { sampleAuthoredHeight, type AuthoredHeightField } from '../src/model/defs/authoredTerrain';
import { COLONIAL_KIT_FOOTPRINTS, colonialCityBlockers } from '../src/model/defs/colonialCity';
import {
  CHANCA_CITY_ANCHOR,
  CHANCA_CITY_LAYOUT,
  VILCABAMBA_REFUGE_ANCHOR,
  WARI_CITY_ANCHOR,
  WARI_KIT_FOOTPRINTS,
  chancaCityBlockers,
  vilcabambaRefugeBlockers,
  wariCityBlockers,
} from '../src/model/defs/wariChancaCity';
import { LIMA_1821_CITY } from '../src/model/defs/lima1821Valley';
import { mirafloresWorksBlockers } from '../src/model/defs/mirafloresWorks';
import { lima1821WorksBlockers } from '../src/model/defs/lima1821Works';
import {
  CUSCO_COLONIAL,
  LIMA_1821_COLONIAL,
  LIMA_COLONIAL,
  colonialHouseBlockers,
} from '../src/model/defs/colonialLayout';
import { CUSCO_CITY_BLOCKERS, CUSCO_CITY_PLAZA, CUSCO_KIT_FOOTPRINTS } from '../src/model/defs/cuscoCity';
import {
  MIRAFLORES_CITY_ANCHOR,
  REPUBLIC_KIT_FOOTPRINTS,
  TARAPACA_CITY_ANCHOR,
  mirafloresCityBlockers,
  tarapacaCityBlockers,
} from '../src/model/defs/republicCity';
import { juntaWorksBlockers } from '../src/model/defs/juntaWorks';
import { TUPAC_CUSCO } from '../src/model/defs/tupacValley';
import { AUTHORED_SITES, LIMA_SITE_ORIGIN } from '../src/model/defs/sites';

export const MAP_SIZE = 256;
/** Metres kept free at the map edge (the ground gives way to the sea and the hills). */
export const EDGE_MARGIN = 14;
/** Lane between two manzanas: two row depths plus this street. */
const STREET = 6;
/** Clearance kept from an existing building, a mission keepout or another manzana. */
export const CLEARANCE = 2;
/** Half-size of the square kept free around a mission base or an objective. */
const BASE_HALF = 18;
/** A base this close to the site focus is the settlement itself: its houses are the authored ones. */
const SETTLEMENT_RADIUS = 14;
/** Most relief a block may span: the houses are seated on the low side, so a steeper slope would sink. */
export const MAX_RELIEF = 2.5;
/** How close a new block must sit to the authored city: a street across, not a satellite hamlet. */
export const CONTIGUITY = 36;

type Kit = 'colonial' | 'cusco' | 'republic' | 'wari';

interface RowSpec {
  asset: string;
  /** Row half-length along its street front. */
  halfLength: number;
  /** Row half-depth (the walls, not the eaves). */
  halfDepth: number;
}

/** A row's street-front size, read from the kit's own footprint so a resized kit cannot drift. */
function rowOf(
  asset: string,
  footprints: Partial<Record<string, { minX: number; maxX: number; minZ: number; maxZ: number }>>,
): RowSpec {
  const footprint = footprints[asset];
  if (!footprint) throw new Error(`no ${asset} footprint in the kit`);
  return {
    asset,
    halfLength: Math.max(Math.abs(footprint.minX), Math.abs(footprint.maxX)),
    halfDepth: Math.max(Math.abs(footprint.minZ), Math.abs(footprint.maxZ)),
  };
}

export const ROWS: Record<Kit, RowSpec> = {
  colonial: rowOf('casona_row', COLONIAL_KIT_FOOTPRINTS),
  cusco: rowOf('wasi_row', CUSCO_KIT_FOOTPRINTS),
  republic: rowOf('adobe_row', REPUBLIC_KIT_FOOTPRINTS),
  wari: rowOf('room_row', WARI_KIT_FOOTPRINTS),
};

export type SkirtSiteId =
  | 'colonial_site'
  | 'cusco_inca_site'
  | 'quipaipan_site'
  | 'cusco_junta_site'
  | 'lima_site'
  | 'lima_1821_site'
  | 'miraflores_site'
  | 'tarapaca_site';

export interface SitePlan {
  id: SkirtSiteId;
  kit: Kit;
  anchor: { x: number; z: number };
  /** The site's own composition, whose buildings the fabric must not overlap. */
  baseBlockers: readonly { x: number; z: number; w: number; d: number }[];
  /** Manzanas to place at most (two facing rows and a street each). */
  target: number;
  /** How far from the authored city a block may stand (metres); rural villages spread further. */
  contiguity?: number;
  /**
   * The buildings the fabric grows from (the contiguity test); omitted, every base blocker. Yahuar Pampa's
   * base blockers include the Carmenca pircas on the Cusco side: the Chanca hamlet grows from the pucará.
   */
  cityBlockers?: readonly { x: number; z: number; w: number; d: number }[];
  /** Keep the enemy columns' spawn points clear (a host forms there in battle order). */
  clearWaveSpawns?: boolean;
  /** Ground no mission claims but the city leaves open (the far bank of a river, the roads out). */
  keepFree?: readonly SkirtRect[];
  /** Phase the whole fabric stands in; omitted, it stands from the opening. */
  since?: string;
  /** Manzanas of the first `early` placements that stand from the opening (a founding traza). */
  early?: number;
}

export const PLANS: readonly SitePlan[] = [
  {
    id: 'colonial_site',
    kit: 'colonial',
    anchor: TUPAC_CUSCO,
    baseBlockers: colonialCityBlockers(TUPAC_CUSCO),
    target: 4,
    // The hill of the siege and the slope down to the city, where its sorties climb; and open country before Acomayo.
    keepFree: [
      { x: 90, z: 48, w: 180, d: 72 },
      { x: 90, z: 240, w: 180, d: 170 },
    ],
  },
  {
    id: 'cusco_junta_site',
    kit: 'colonial',
    anchor: CUSCO_COLONIAL.center,
    baseBlockers: [
      ...colonialCityBlockers(CUSCO_COLONIAL.center, 'ciudad'),
      ...colonialHouseBlockers(CUSCO_COLONIAL, 'ciudad'),
      ...juntaWorksBlockers(),
    ],
    cityBlockers: colonialCityBlockers(CUSCO_COLONIAL.center, 'ciudad'),
    target: 3,
    // The hills close the other three sides: the quarter grows eastward, street behind street.
    contiguity: 53,
  },
  {
    id: 'lima_site',
    kit: 'colonial',
    anchor: LIMA_SITE_ORIGIN,
    baseBlockers: [
      ...colonialCityBlockers(LIMA_SITE_ORIGIN, 'ciudad'),
      ...colonialHouseBlockers(LIMA_COLONIAL, 'ciudad'),
    ],
    target: 6,
    // Lima opens on the traced plaza (1535) and is a built city by 1821: two solares stand from the
    // founding, the rest arrives with the `ciudad` phase.
    since: 'ciudad',
    early: 2,
    // The founding stands on the south bank: the north one and the roads to the sea and to Lurín stay open.
    keepFree: [
      { x: 80, z: 52, w: 36, d: 36 },
      { x: 52, z: 120, w: 36, d: 36 },
      { x: 68, z: 100, w: 19, d: 46 },
      ...segmentRects({ x: 80, z: 52 }, { x: 90, z: 150 }, 5.5),
      ...segmentRects({ x: 90, z: 150 }, { x: 52, z: 120 }, 5.5),
      ...segmentRects({ x: 90, z: 150 }, { x: 154, z: 206 }, 5.5),
      ...segmentRects({ x: 90, z: 150 }, { x: 96, z: 96 }, 5.5),
    ],
  },
  {
    // El cerco de Lima: the built city on its own valley, clear of the fort and of the battery.
    id: 'lima_1821_site',
    kit: 'colonial',
    anchor: LIMA_1821_CITY,
    baseBlockers: [
      ...colonialCityBlockers(LIMA_1821_CITY, 'ciudad'),
      ...colonialHouseBlockers(LIMA_1821_COLONIAL, 'ciudad'),
      ...lima1821WorksBlockers(),
    ],
    cityBlockers: colonialCityBlockers(LIMA_1821_CITY, 'ciudad'),
    target: 5,
  },
  {
    // Cusco en llamas: the same city, its fabric clear of Manco's qollqas and the siege barricades.
    id: 'cusco_inca_site',
    kit: 'cusco',
    anchor: CUSCO_CITY_PLAZA,
    baseBlockers: [...CUSCO_CITY_BLOCKERS, ...cusco1536WorksBlockers()],
    target: 5,
  },
  {
    // La Guerra Civil's Cusco: the same city moved to the north-east of the 320 m map, its fabric clear of the
    // qollqas and the houses of Quiuipay.
    id: 'quipaipan_site',
    kit: 'cusco',
    anchor: QUIPAIPAN_CUSCO,
    baseBlockers: [...quipaipanCityBlockers(), ...quipaipanWorksBlockers()],
    target: 5,
  },
  {
    id: 'miraflores_site',
    kit: 'republic',
    anchor: MIRAFLORES_CITY_ANCHOR,
    baseBlockers: [...mirafloresCityBlockers(), ...mirafloresWorksBlockers()],
    cityBlockers: mirafloresCityBlockers().filter((b) => b.z < 200),
    target: 4,
    // A hamlet of houses set back from the road, not a grid: its blocks stand further out. The line, the ground
    // behind it and the whole field in front stay open.
    contiguity: 40,
    keepFree: [{ x: 160, z: 235, w: 320, d: 190 }],
  },
  {
    id: 'tarapaca_site',
    kit: 'republic',
    anchor: TARAPACA_CITY_ANCHOR,
    baseBlockers: tarapacaCityBlockers(),
    target: 4,
  },
  {
    id: 'vilcabamba_site',
    kit: 'wari',
    anchor: VILCABAMBA_REFUGE_ANCHOR,
    baseBlockers: [...vilcabambaRefugeBlockers(), ...vilcabambaWorksBlockers()],
    target: 3,
    // A cloud-forest refuge: the houses stand back from the road, like Miraflores.
    contiguity: 30,
  },
  {
    id: 'wari_site',
    kit: 'wari',
    anchor: WARI_CITY_ANCHOR,
    baseBlockers: wariCityBlockers(),
    target: 4,
    // The outer manzanas are the city in use, not the opening core.
    since: 'in_use',
  },
  {
    id: 'chanca_site',
    kit: 'wari',
    anchor: CHANCA_CITY_ANCHOR,
    baseBlockers: chancaCityBlockers(),
    cityBlockers: layoutBlockers(CHANCA_CITY_LAYOUT, WARI_KIT_FOOTPRINTS),
    clearWaveSpawns: true,
    // A marching army's camp, not a town: its tents, corral and fires are authored in the layout, so the
    // generator adds no residential fabric round it.
    target: 0,
    contiguity: 30,
  },
];

export interface SkirtRect {
  x: number;
  z: number;
  w: number;
  d: number;
}

interface Rect {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface SkirtData {
  kit: Kit;
  placements: ArchPlacement[];
}

/** Whether `a` and `b` (centre, full size) touch once each is grown by `gap`. */
function overlaps(a: Rect, b: Rect, gap = 0): boolean {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + gap;
}

/** The free distance between two footprints. */
function gapBetween(a: Rect, b: Rect): number {
  return Math.hypot(
    Math.max(0, Math.abs(a.x - b.x) - (a.w + b.w) / 2),
    Math.max(0, Math.abs(a.z - b.z) - (a.d + b.d) / 2),
  );
}

function normalizeRect(r: { x: number; z: number; rx: number; rz: number }, size: number): Rect {
  return { x: r.x * size, z: r.z * size, w: 2 * r.rx * size, d: 2 * r.rz * size };
}

function resolvePoint(point: MissionPoint, mission: MissionDef): { x: number; z: number } | null {
  if (!point.ref) return { x: point.dx, z: point.dz };
  const size = mission.map?.size ?? MAP_SIZE;
  const layout = mission.layout;
  const anchor = {
    enemy: layout?.enemyBase,
    player: layout?.base,
    site: layout?.site?.focus,
    departure: layout?.departure,
  }[point.ref];
  if (!anchor) return null;
  return { x: anchor.x * size + point.dx, z: anchor.z * size + point.dz };
}

/**
 * Rectangles the fabric must keep free: the mission's bases, objectives and roads, the plots it reserves
 * and the keepouts that are not the city itself (each site's own keepout is the plaza the fabric wraps).
 */
export function missionKeepouts(siteId: SkirtSiteId, clearWaveSpawns = false): SkirtRect[] {
  const out: SkirtRect[] = [];
  for (const mission of MISSIONS) {
    const site = mission.layout?.site;
    if (!site || site.id !== siteId) continue;
    const size = mission.map?.size ?? MAP_SIZE;
    const focus = site.focus ?? AUTHORED_SITES[siteId].anchor;
    const fx = site.focus ? focus.x * size : focus.x;
    const fz = site.focus ? focus.z * size : focus.z;
    const outsideCity = (rect: SkirtRect): boolean =>
      Math.abs(fx - rect.x) > rect.w / 2 || Math.abs(fz - rect.z) > rect.d / 2;
    for (const rect of site.keepout ?? []) {
      const world = normalizeRect(rect, size);
      if (outsideCity(world)) out.push(world);
    }
    for (const rect of site.buildKeepout ?? []) {
      const world = normalizeRect(rect, size);
      if (outsideCity(world)) out.push(world);
    }
    for (const plot of site.reservedPlots ?? []) out.push({ x: plot.x, z: plot.z, w: plot.w, d: plot.d });
    for (const anchor of [mission.layout?.base, mission.layout?.enemyBase]) {
      if (!anchor) continue;
      const x = anchor.x * size;
      const z = anchor.z * size;
      // A camp that *is* the site (Tarapacá's base stands on the village) needs no extra square: the
      // authored houses already block, and the fabric wraps them.
      if (Math.hypot(x - fx, z - fz) < SETTLEMENT_RADIUS) continue;
      out.push({ x, z, w: BASE_HALF * 2, d: BASE_HALF * 2 });
    }
    for (const objective of mission.objectives ?? []) {
      // Only a building the player must raise or take is a physical obstacle. A `reach`/`hold` circle is
      // satisfied by any free point inside it, so the fabric may line its neighbourhood.
      if (objective.kind !== 'build' && objective.kind !== 'destroy') continue;
      const point = objective.pos ? resolvePoint(objective.pos, mission) : null;
      if (!point) continue;
      const radius = (objective.radius ?? 8) + 6;
      out.push({ x: point.x, z: point.z, w: radius * 2, d: radius * 2 });
    }
    for (const trigger of clearWaveSpawns ? (mission.triggers ?? []) : []) {
      // A column forms where it spawns: no house may stand in its battle order.
      for (const effect of trigger.effects) {
        if (effect.type !== 'wave') continue;
        const point = resolvePoint(effect.spawn ?? effect.pos, mission);
        if (!point) continue;
        const radius = (effect.radius ?? 8) + 6;
        out.push({ x: point.x, z: point.z, w: radius * 2, d: radius * 2 });
      }
    }
    for (const road of mission.layout?.roads ?? []) {
      const from = resolvePoint(road.from, mission);
      const to = resolvePoint(road.to, mission);
      if (!from || !to) continue;
      out.push(...segmentRects(from, to, (road.width ?? 4) / 2 + 4));
    }
  }
  const def = AUTHORED_SITES[siteId];
  for (const proxy of def.heritageProxies) {
    out.push({ x: proxy.x, z: proxy.z, w: proxy.w + 12, d: proxy.d + 12 });
  }
  return out;
}

/** The rectangles a road segment sweeps, sampled every 4 m so a street stays free along its whole run. */
function segmentRects(from: { x: number; z: number }, to: { x: number; z: number }, half: number): Rect[] {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.max(1, Math.ceil(length / 4));
  const out: Rect[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    out.push({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t, w: half * 2, d: half * 2 });
  }
  return out;
}

const round = (value: number): number => Math.round(value * 100) / 100;

/** Two rows facing each other across a street, centred on (x, z); `axis` is the row's long side. */
function manzana(kit: Kit, x: number, z: number, axis: 'x' | 'z', since?: string): ArchPlacement[] {
  const row = ROWS[kit];
  const offset = row.halfDepth + STREET / 2;
  const placement = (dx: number, dz: number, rotY: number): ArchPlacement => ({
    asset: row.asset,
    x: round(x + dx),
    z: round(z + dz),
    rotY,
    scale: [1, 1, 1],
    ...(since ? { since } : {}),
  });
  if (axis === 'x') return [placement(0, -offset, 0), placement(0, offset, Math.PI)];
  return [placement(-offset, 0, Math.PI / 2), placement(offset, 0, -Math.PI / 2)];
}

export function manzanaRect(kit: Kit, x: number, z: number, axis: 'x' | 'z'): Rect {
  const row = ROWS[kit];
  const half = row.halfDepth + STREET / 2 + row.halfDepth;
  return axis === 'x' ? { x, z, w: row.halfLength * 2, d: half * 2 } : { x, z, w: half * 2, d: row.halfLength * 2 };
}

/**
 * The authored composition's extent around the anchor, per direction. The fabric starts one street beyond
 * it, so a street never runs into the plaza's buildings and the first block does not leave a hole.
 */
function ringOf(anchor: { x: number; z: number }, blockers: readonly { x: number; z: number; w: number; d: number }[]) {
  const acrossX = blockers.filter((b) => Math.abs(b.x - anchor.x) < 26);
  const acrossZ = blockers.filter((b) => Math.abs(b.z - anchor.z) < 26);
  return {
    south: Math.max(anchor.z, ...acrossX.map((b) => b.z + b.d / 2)),
    north: Math.min(anchor.z, ...acrossX.map((b) => b.z - b.d / 2)),
    east: Math.max(anchor.x, ...acrossZ.map((b) => b.x + b.w / 2)),
    west: Math.min(anchor.x, ...acrossZ.map((b) => b.x - b.w / 2)),
  };
}

/**
 * Candidate manzanas on the street grid: horizontal streets (rows facing ±Z) running east-west and
 * vertical streets (rows facing ±X). Each street starts one lane beyond the authored composition and the
 * next runs behind the previous manzana, so the blocks line the streets instead of scattering.
 */
function candidates(
  anchor: { x: number; z: number },
  kit: Kit,
  blockers: readonly { x: number; z: number; w: number; d: number }[],
): { x: number; z: number; axis: 'x' | 'z' }[] {
  const row = ROWS[kit];
  const ring = ringOf(anchor, blockers);
  /** Half a manzana across its street front and along it. */
  const across = 2 * row.halfDepth + STREET / 2;
  const along = 2 * row.halfLength + STREET;
  const slots: { x: number; z: number; axis: 'x' | 'z'; dist: number; order: number }[] = [];
  const push = (x: number, z: number, axis: 'x' | 'z', order: number): void => {
    slots.push({ x, z, axis, dist: Math.hypot(x - anchor.x, z - anchor.z), order });
  };
  for (let street = 0; street < 3; street++) {
    const step = 2 * across + STREET;
    const zSouth = ring.south + STREET / 2 + across + street * step;
    const zNorth = ring.north - STREET / 2 - across - street * step;
    const xEast = ring.east + STREET / 2 + across + street * step;
    const xWest = ring.west - STREET / 2 - across - street * step;
    // Horizontal streets: blocks along X, both sides of the plaza and beyond the built edge.
    for (let k = -4; k <= 4; k++) {
      for (const z of [zSouth, zNorth]) push(anchor.x + k * along, z, 'x', street * 100 + k);
    }
    // Vertical streets: blocks along Z.
    for (let k = -4; k <= 4; k++) {
      for (const x of [xEast, xWest]) push(x, anchor.z + k * along, 'z', street * 100 + 50 + k);
    }
  }
  return slots.sort((a, b) => a.dist - b.dist || a.order - b.order);
}

/** The smallest map of the missions that use the site (the Yahuar Pampa pilot runs on 320 m). */
export function siteMapSize(siteId: SkirtSiteId): number {
  const sizes = MISSIONS.filter((mission) => mission.layout?.site?.id === siteId).map(
    (mission) => mission.map?.size ?? MAP_SIZE,
  );
  return sizes.length ? Math.min(...sizes) : MAP_SIZE;
}

/** The heightfields of every mission that uses the site: the fabric must sit on ground that fits. */
export function missionFields(siteId: SkirtSiteId): AuthoredHeightField[] {
  const fields: AuthoredHeightField[] = [];
  for (const mission of MISSIONS) {
    const site = mission.layout?.site;
    if (!site || site.id !== siteId) continue;
    const field = site.heightField ?? AUTHORED_SITES[siteId].heightField;
    if (field) fields.push(field);
  }
  return fields;
}

/** Clearance from a block to the authored river's water edge (Infinity when the site has no river). */
export function riverDistance(field: AuthoredHeightField, rect: Rect): number {
  const path = field.river?.path;
  if (!path) return Infinity;
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1]!;
    const [bx, bz] = path[i]!;
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 2));
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      const x = ax + (bx - ax) * t;
      const z = az + (bz - az) * t;
      const dx = Math.max(0, Math.abs(x - rect.x) - rect.w / 2);
      const dz = Math.max(0, Math.abs(z - rect.z) - rect.d / 2);
      best = Math.min(best, Math.hypot(dx, dz));
    }
  }
  return best - (field.river?.halfWidth ?? 0);
}

/** Metres between the lowest and highest ground under a block (a 3 x 3 sample of its footprint). */
export function reliefOf(field: AuthoredHeightField, rect: Rect): number {
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i <= 2; i++) {
    for (let j = 0; j <= 2; j++) {
      const x = rect.x - rect.w / 2 + (rect.w * i) / 2;
      const z = rect.z - rect.d / 2 + (rect.d * j) / 2;
      const height = sampleAuthoredHeight(field, x, z);
      low = Math.min(low, height);
      high = Math.max(high, height);
    }
  }
  return high - low;
}

/** The fabric of one site: every manzana the plan accepts, in the order the plan placed it. */
export function skirtFor(plan: SitePlan): SkirtData {
  const keepouts = [...missionKeepouts(plan.id, plan.clearWaveSpawns), ...(plan.keepFree ?? [])];
  const fields = missionFields(plan.id);
  const mapSize = siteMapSize(plan.id);
  const taken: Rect[] = [];
  const placements: ArchPlacement[] = [];
  let manzanas = 0;
  for (const candidate of candidates(plan.anchor, plan.kit, plan.baseBlockers)) {
    if (manzanas >= plan.target) break;
    const rect = manzanaRect(plan.kit, candidate.x, candidate.z, candidate.axis);
    const insideMap =
      rect.x - rect.w / 2 >= EDGE_MARGIN &&
      rect.x + rect.w / 2 <= mapSize - EDGE_MARGIN &&
      rect.z - rect.d / 2 >= EDGE_MARGIN &&
      rect.z + rect.d / 2 <= mapSize - EDGE_MARGIN;
    if (!insideMap) continue;
    if (fields.some((field) => reliefOf(field, rect) > MAX_RELIEF)) continue;
    if (fields.some((field) => field.river && riverDistance(field, rect) < 6)) continue;
    if (plan.baseBlockers.some((blocker) => overlaps(rect, blocker, CLEARANCE))) continue;
    if (keepouts.some((keepout) => overlaps(rect, keepout, CLEARANCE))) continue;
    if (taken.some((other) => overlaps(rect, other, CLEARANCE))) continue;
    const city = plan.cityBlockers ?? plan.baseBlockers;
    if (Math.min(...city.map((other) => gapBetween(rect, other))) > (plan.contiguity ?? CONTIGUITY)) continue;
    const since = plan.early && manzanas < plan.early ? undefined : plan.since;
    placements.push(...manzana(plan.kit, candidate.x, candidate.z, candidate.axis, since));
    taken.push(rect);
    manzanas += 1;
  }
  // A plan may deliberately ask for no fabric (a war camp whose pieces are authored in its layout).
  if (manzanas < 1 && plan.target > 0) {
    throw new Error(`${plan.id}: placed ${manzanas} manzanas; the plan needs at least one`);
  }
  return { kit: plan.kit, placements };
}

/** Every pilot site's fabric, keyed by site id. */
export function computeSkirts(): Record<SkirtSiteId, SkirtData> {
  const out = {} as Record<SkirtSiteId, SkirtData>;
  for (const plan of PLANS) out[plan.id] = skirtFor(plan);
  return out;
}

const ROTATIONS = new Map<number, string>([
  [0, '0'],
  [Math.PI, 'Math.PI'],
  [Math.PI / 2, 'Math.PI / 2'],
  [-Math.PI / 2, '-Math.PI / 2'],
]);

function renderPlacement(placement: ArchPlacement): string {
  const rotY = ROTATIONS.get(placement.rotY);
  if (!rotY) throw new Error(`unexpected yaw ${placement.rotY}`);
  const since = placement.since ? `, since: '${placement.since}'` : '';
  return `    { asset: '${placement.asset}', x: ${placement.x}, z: ${placement.z}, rotY: ${rotY}, scale: ONE${since} },`;
}

/** The generated module: plain data, imported by `cityFabric.ts` (which derives the blockers). */
export function renderSkirts(data: Record<SkirtSiteId, SkirtData>): string {
  const sites = (Object.keys(data) as SkirtSiteId[]).map((id) => {
    const skirt = data[id];
    return `  ${id}: {\n    kit: '${skirt.kit}',\n    placements: [\n${skirt.placements
      .map(renderPlacement)
      .join('\n')}\n    ],\n  },`;
  });
  return `/**
 * Generated by \`yarn skirts\` (scripts/city_skirts.ts). Do not edit by hand: change the plan in the script,
 * regenerate, and commit both.
 *
 * The urban fabric of an authored city: manzanas of three-house rows with a street between them, placed
 * clear of the plaza, the site's own buildings, the mission keepouts, bases, objectives, roads and the map
 * edge. \`cityFabric.ts\` turns these placements into the site's blockers, so the headless match blocks
 * exactly the houses the player sees.
 */
import type { ArchPlacement } from './architectureKit';

const ONE: [number, number, number] = [1, 1, 1];

export type CitySkirtKit = 'colonial' | 'cusco' | 'republic' | 'wari';

export const CITY_SKIRTS = {
${sites.join('\n')}
} satisfies Record<string, { kit: CitySkirtKit; placements: readonly ArchPlacement[] }>;

export type CitySkirtSiteId = keyof typeof CITY_SKIRTS;
`;
}

const OUTPUT = fileURLToPath(new URL('../src/model/defs/citySkirts.ts', import.meta.url));

export function main(): void {
  const data = computeSkirts();
  const next = renderSkirts(data);
  writeFileSync(OUTPUT, next);
  const total = Object.values(data).reduce((sum, skirt) => sum + skirt.placements.length, 0);
  console.log(`wrote ${OUTPUT} (${Object.keys(data).length} sites, ${total} rows)`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(new URL(import.meta.url))) main();
