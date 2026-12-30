import { CivId } from '../../core/types';
import { RNG } from '../../util/rng';
import type { SettlementPlan, SettlementScale } from './settlementPlan';
import type { TerrainQuery } from './terrainQuery';

/**
 * Small household/work props that dress a starting settlement. Visual only and
 * deterministic: the props sit between the centre and the dwellings, clear of
 * the buildings and of each other.
 *
 * Historical notes: Caral-Supe has no pottery, so its set uses gourds, baskets
 * (shicras), cotton, fish drying racks, stone hearths and reed screens. Chavín
 * dresses its community like the excavated houses of the periphery (Wacheqsa, La
 * Banda): hearths, baskets, benches and windbreaks. Its carved stelae, tenon heads
 * and offerings belong to the temple, not to a yard, so they are not scattered
 * round the houses. The exact arrangement is an abstraction (see `docs/historia/civilizaciones/caral.md`,
 * `chavin.md` and `docs/historia/atuendos.md`).
 */
export type DressingKind =
  | 'hearth'
  | 'drying_rack'
  | 'basket'
  | 'gourd'
  | 'cotton'
  | 'bench'
  | 'windbreak'
  | 'loom'
  | 'crate'
  | 'barrel'
  | 'fishing_net'
  | 'shell_pile'
  | 'stela'
  | 'offering'
  | 'stone_head'
  | 'megalith';

export type SettlementDressingProfile =
  | 'caral'
  | 'chavin'
  | 'moche'
  | 'wari'
  | 'inca'
  | 'chimu'
  | 'chanca'
  | 'paracas'
  | 'recuay'
  | 'tiahuanaco'
  | 'colonial'
  | 'republican'
  | 'rebel'
  | 'camp';

export interface DressingPlacement {
  kind: DressingKind;
  x: number;
  z: number;
  yaw: number;
  scale: number;
}

export interface DressingQuery extends TerrainQuery {
  getHeight(x: number, z: number): number;
}

/**
 * The household set of each culture, built from the same prop kinds: what changes is the mix and the tint,
 * not the geometry. The coast (Moche, Chimú, Paracas) keeps the fish drying rack and gourds; the highlands
 * (Wari, Inca, Chanca, Recuay, Tiahuanaco) keep baskets, benches and windbreaks. `cotton` is ginned fibre on a
 * mat, so it appears only where cotton use or weaving is documented (Caral, Moche, Chimú, Paracas, Wari, Inca); the
 * Chanca dossier
 * documents organisation and war but no household economy, so its set is the audit's reuse remedy in a highland
 * setting, not a claim about Chanca crafts. Tiahuanaco's dressed stone is architecture; the household kit has no
 * stone prop. Undocumented parts follow the audit's remedy of reusing the Caral set:
 * `docs/release/0.2.0-asset-historical-audit.md` P2-4, and the economy in
 * `docs/historia/civilizaciones/{moche,wari,inca,chimu,chanca,paracas,recuay,tiahuanaco}.md` where it exists.
 * The tints are presentation-only (a multiply that separates cultures at a glance), not a material claim. The
 * loom (`loom`, a four-post frame abstraction) is placed only in the sets whose culture dossier documents
 * textiles/weaving (Paracas, Wari, Inca); Caral keeps cotton but no loom (the Andean loom window starts in the
 * Early Horizon), and the other dossiers do not document household weaving. Its frame is the same four-post
 * abstraction the Tambotoco yard draws, not a reconstruction of a waist-tensioned backstrap loom.
 *
 * The colonial, republican and rebel sets add the supply crate and barrel (`crate`, `barrel`) to the same kit;
 * `colonial` dresses the Spanish and royalist bases, `republican` the patriot, republican and Chilean ones, and
 * `rebel` the 1780 rebellion, whose `avituallamiento` the dossier documents. `camp` is an Inca army in the field
 * (the wars against Chimu and between the brothers, the siege of Lima in 1536): highland household pieces
 * without the loom, the cotton fibre or the supply pieces. Cusco 1536 and Vilcabamba 1572 keep the Inca household
 * because their dossiers keep the loom and quipu technology. The coopered barrel and the nailed crate are assumed
 * forms; see `docs/historia/campanas/{tupac_amaru,lima,independencia,real_felipe}.md`.
 */
export interface DressingSet {
  /** Props placed, in order. */
  sequence: DressingKind[];
  /** Multiplied over the shared kit's own colours. A multiply only darkens, so no channel exceeds 1. */
  tint: number;
}

export const DRESSING_SETS: Record<SettlementDressingProfile, DressingSet> = {
  caral: {
    tint: 0xffffff,
    sequence: [
      'hearth',
      'drying_rack',
      'basket',
      'gourd',
      'bench',
      'drying_rack',
      'basket',
      'cotton',
      'gourd',
      'windbreak',
      'basket',
      'bench',
      'gourd',
      'cotton',
    ],
  },
  // Chavín: a highland household at 3150 m, no cotton or fish rack. The tenon heads were set in the temple walls
  // and the stelae and offerings stood in the temple, so none of them lies about the houses.
  chavin: {
    tint: 0xffffff,
    sequence: ['hearth', 'basket', 'bench', 'windbreak', 'gourd', 'basket', 'hearth', 'bench', 'gourd', 'windbreak'],
  },
  moche: {
    tint: 0xffe4c2,
    sequence: [
      'hearth',
      'drying_rack',
      'basket',
      'gourd',
      'cotton',
      'bench',
      'drying_rack',
      'basket',
      'gourd',
      'bench',
      'cotton',
      'windbreak',
    ],
  },
  wari: {
    tint: 0xdfe4ee,
    sequence: ['hearth', 'basket', 'cotton', 'bench', 'loom', 'basket', 'windbreak', 'gourd', 'cotton', 'bench'],
  },
  inca: {
    tint: 0xffd6a8,
    sequence: ['hearth', 'basket', 'basket', 'cotton', 'bench', 'loom', 'gourd', 'cotton', 'bench', 'windbreak'],
  },
  // Chimú: the irrigated north coast and its fishing/craft economy (canal La Cumbre, caballitos de totora).
  chimu: {
    tint: 0xf7e6d2,
    sequence: ['hearth', 'drying_rack', 'basket', 'gourd', 'cotton', 'bench', 'drying_rack', 'basket', 'gourd'],
  },
  // Chanca: the militarised central-south highland confederation; no household economy is documented, so this
  // is the audit's reuse remedy in a highland setting (no rack, no cotton crop claim).
  chanca: {
    tint: 0xe0e6dc,
    sequence: ['hearth', 'basket', 'basket', 'bench', 'windbreak', 'gourd', 'basket', 'bench'],
  },
  // Paracas: desert-coast fishing, valley agriculture and textiles; the drying rack stays.
  paracas: {
    tint: 0xf3dcc4,
    sequence: ['cotton', 'gourd', 'drying_rack', 'basket', 'hearth', 'loom', 'cotton', 'gourd', 'windbreak'],
  },
  // Recuay: Callejón de Huaylas camelid herding plus agriculture; no cotton at that altitude in the set.
  recuay: {
    tint: 0xd6e4e8,
    sequence: ['hearth', 'basket', 'gourd', 'bench', 'windbreak', 'basket', 'gourd', 'bench'],
  },
  // Tiahuanaco: altiplano waru-waru agriculture and camelids; its dressed stone is architecture, not a household prop.
  tiahuanaco: {
    tint: 0xead9ea,
    sequence: ['hearth', 'basket', 'gourd', 'bench', 'basket', 'gourd', 'bench', 'windbreak'],
  },
  // Spanish and royalist base: a supply patio around the cookfire, crates and barrels doubled; the stores are an
  // abstraction, since the dossiers document the camps rather than their contents.
  colonial: {
    tint: 0xf0e2cc,
    sequence: ['crate', 'barrel', 'hearth', 'basket', 'bench', 'gourd', 'crate', 'barrel', 'bench'],
  },
  // Patriot/republican/Chilean camp: the same supply pieces on a colder, poorer palette.
  republican: {
    tint: 0xe2e8ec,
    sequence: ['crate', 'barrel', 'hearth', 'bench', 'basket', 'crate', 'barrel'],
  },
  // The 1780 rebellion: the dossier documents the provisioning gathered with Micaela Bastidas, so the camp
  // carries the supply crate and barrel around the highland household pieces.
  rebel: {
    tint: 0xeadcc2,
    sequence: ['crate', 'barrel', 'hearth', 'basket', 'gourd', 'windbreak', 'bench', 'basket'],
  },
  // The Inca army besieging Lima in 1536: an army on the march, not a settled household, so no loom or cotton
  // crop claim, and no supply pieces (the dossier does not document its stores).
  camp: {
    tint: 0xe8ddc6,
    sequence: ['hearth', 'basket', 'gourd', 'windbreak', 'bench', 'basket', 'bench'],
  },
};

/** The campaigns whose `INCA` side is an army on the march, not a settled Inca household. */
const CAMP_MISSIONS = new Set(['m6_chimu_inca', 'm6b_guerra_civil']);
/** The 1780 rebellion: a camp with documented provisioning. */
const REBEL_MISSIONS = new Set(['m7_tupac_amaru']);

/**
 * The household set that dresses a base. Keying on the civ alone would dress an army on the march with a settled
 * household, so the 1780 rebellion gets `rebel` and the Inca armies of the northern and civil wars get `camp`. Cusco 1536 and
 * Vilcabamba 1572 keep the Inca household: those dossiers keep the loom and quipu technology
 * (`cusco_1536.md`, `vilcabamba.md`).
 * The post-1532 civs get their camp set by side. A culture with no authored props stays bare rather than
 * borrowing one.
 */
export function dressingProfileFor(civ: CivId, missionId = ''): SettlementDressingProfile | null {
  if (civ === CivId.INCA && REBEL_MISSIONS.has(missionId)) return 'rebel';
  if (civ === CivId.INCA && CAMP_MISSIONS.has(missionId)) return 'camp';
  switch (civ) {
    case CivId.CARAL:
      return 'caral';
    case CivId.CHAVIN:
      return 'chavin';
    case CivId.MOCHE:
      return 'moche';
    case CivId.WARI:
      return 'wari';
    case CivId.INCA:
      return 'inca';
    case CivId.CHIMU:
      return 'chimu';
    case CivId.CHANCA:
      return 'chanca';
    case CivId.PARACAS:
      return 'paracas';
    case CivId.RECUAY:
      return 'recuay';
    case CivId.TIAHUANACO:
      return 'tiahuanaco';
    case CivId.HUESTE_INDIANA:
    case CivId.REALISTAS:
      return 'colonial';
    case CivId.PATRIOTAS:
    case CivId.REPUBLIC:
    case CivId.CHILE:
      return 'republican';
    default:
      return null;
  }
}

const MAX_SLOPE = 0.42;
/**
 * The rendered buildings overhang their grid footprint, so props keep clear of the *walls*, not just the
 * anchor: the clearance covers the footprint's half-diagonal and grows with the prop's own radius.
 * Dwellings read ~3.2 x 2.8 with a plinth; the Plaza Mayor reads 6.46 x 5.27, and its plinth reaches
 * ~4.7 from the centre. Central props are kept outside that footprint (the courtyard stays empty).
 */
const DWELLING_CLEARANCE = 2.45;
/** `buildCaralCenter(3.4)`: 6.46 x 5.27 walls, the plinth adds 12 % per side -> half-diagonal 4.67. */
export const CENTER_CLEARANCE = 4.8;
const MIN_PROP_SCALE = 0.85;
const MAX_PROP_SCALE = 1.15;
/** Air between two props on top of their radii, so touching boxes do not read as one. */
const PROP_MARGIN = 0.1;

/** Half-width of each prop at unit scale, in game metres. */
const PROP_RADIUS: Record<DressingKind, number> = {
  hearth: 0.6,
  drying_rack: 0.75,
  basket: 0.4,
  gourd: 0.35,
  cotton: 0.5,
  bench: 0.6,
  windbreak: 0.7,
  loom: 0.65,
  crate: 0.46,
  barrel: 0.26,
  fishing_net: 1.4,
  shell_pile: 0.55,
  stela: 0.55,
  offering: 0.7,
  stone_head: 0.5,
  megalith: 0.75,
};

/** Centre-to-anchor distance below which a prop would touch the rendered walls. */
export function propClearance(
  kind: DressingKind,
  scale = MAX_PROP_SCALE,
  anchor: 'dwelling' | 'center' = 'dwelling',
  size?: SettlementScale,
): number {
  const walls = anchor === 'center' ? CENTER_CLEARANCE * (size?.center ?? 1) : DWELLING_CLEARANCE * (size?.house ?? 1);
  return walls + PROP_RADIUS[kind] * scale;
}

/** Centre-to-centre distance below which two props overlap (radii plus a small air gap). */
export function propSeparation(a: DressingKind, aScale: number, b: DressingKind, bScale: number): number {
  return PROP_RADIUS[a] * aScale + PROP_RADIUS[b] * bScale + PROP_MARGIN;
}

/** Deterministic household props for a planned base. */
export function planSettlementDressing(
  plan: SettlementPlan,
  seed: number,
  query: DressingQuery,
  profile: SettlementDressingProfile = 'caral',
): DressingPlacement[] {
  const rng = new RNG(seed);
  const sequence = DRESSING_SETS[profile].sequence;
  const anchors = [
    { x: plan.center.x, z: plan.center.z, center: true },
    ...plan.dwellings.map((d) => ({ x: d.x, z: d.z, center: false })),
  ];
  const houses = anchors.filter((a) => !a.center);
  const placed: DressingPlacement[] = [];

  const free = (x: number, z: number, kind: DressingKind, scale: number): boolean => {
    if (query.isWater(x, z) || !query.isBuildable(x, z)) return false;
    if (query.getSlope(x, z) > MAX_SLOPE) return false;
    if (
      anchors.some(
        (a) => Math.hypot(a.x - x, a.z - z) < propClearance(kind, scale, a.center ? 'center' : 'dwelling', plan.scale),
      )
    )
      return false;
    if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < propSeparation(p.kind, p.scale, kind, scale))) return false;
    return true;
  };

  for (const kind of sequence) {
    const central = kind === 'hearth' || kind === 'stela';
    const pool = central ? [anchors[0]] : houses.length ? houses : anchors;
    for (let attempt = 0; attempt < 60; attempt++) {
      const anchor = rng.pick(pool);
      const a = rng.range(0, Math.PI * 2);
      // Central props are outside the plaza's plinth; the band starts at the clearance for the
      // largest scale the planner draws, plus a head of room, and never sits on the dwelling ring.
      const centerMin = CENTER_CLEARANCE * (plan.scale?.center ?? 1) + PROP_RADIUS[kind] * MAX_PROP_SCALE + PROP_MARGIN;
      const radius = anchor.center ? rng.range(centerMin, centerMin + 1.6) : rng.range(3.5, 5.1);
      const x = anchor.x + Math.cos(a) * radius;
      const z = anchor.z + Math.sin(a) * radius;
      const scale = rng.range(MIN_PROP_SCALE, MAX_PROP_SCALE);
      if (!free(x, z, kind, scale)) continue;
      placed.push({ kind, x, z, yaw: rng.range(0, Math.PI * 2), scale });
      break;
    }
  }
  return placed;
}
