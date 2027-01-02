import { CivId, Era, HistoricalPeriod, UnitKind } from '../../core/types';
import { getCiv } from './civs';
import { getPeriod } from './periods';
import { genderForId, type PersonGender } from './people';
import { unitBaseKind } from './units';
import {
  ANDEAN_CULTURES,
  ANDEAN_ROLES,
  andeanCultureForEra,
  type AndeanCulture,
  type AndeanRole,
  type AndeanRigVariant,
} from './andeanCharacters';
import {
  ENSLAVED_VARIANTS,
  PEASANT_VARIANTS,
  REPUBLIC_DRESSES,
  POST_COLONIAL_CULTURES,
  POST_COLONIAL_ROLES,
  postColonialCultureForCiv,
  realistaHatFor,
  type EnslavedRigVariant,
  type PeasantRigVariant,
  type PostColonialRigVariant,
  type RepublicDress,
  type PostColonialRole,
  type RealistaHat,
} from './postColonialCharacters';
import { MOUNTED_VARIANTS, mountedVariantForCiv, type MountedRigVariant } from './mountedCharacters';
import type { RebeldeRigVariant } from './rebeldeCharacters';
import { VEHICLE_VARIANTS, vehicleVariantFor, type VehicleRigVariant } from './vehicleCharacters';
import {
  MODERN_CULTURES,
  MODERN_ROLES,
  modernCultureForCiv,
  type ModernRigVariant,
  type ModernRole,
} from './modernCharacters';
import { SIEGE_VARIANTS, siegeVariantFor, type SiegeRigVariant } from './siegeCharacters';

/** Registered rigged models. Add the id here and to the rendering registry. */
export type ModelAssetId =
  | 'ual_mannequin'
  | 'llama'
  | 'alpaca'
  | 'vicuna'
  | 'condor'
  | 'pelican'
  | 'deer'
  | 'human_base'
  | 'manco_capac_hero'
  | 'tupac_amaru_hero'
  | 'manco_inca_hero'
  | 'mama_huaco_hero'
  | 'mama_ocllo_hero'
  | 'mama_ipacura_hero'
  | 'mama_raua_hero'
  | 'ayar_cachi_hero'
  | 'ayar_uchu_hero'
  | 'ayar_auca_hero'
  | 'cusi_yupanqui_hero'
  | 'tupac_yupanqui_hero'
  | 'quizquiz_hero'
  | 'micaela_bastidas_hero'
  | 'curi_paucar_hero'
  | 'chalcuchimac_hero'
  | 'tupac_amaru_i_hero'
  | 'huascar_hero'
  | 'caceres_hero'
  | 'bolognesi_hero'
  | 'san_martin_hero'
  | 'melgar_hero'
  | 'mounted_rig'
  | 'siege_rig'
  | 'vehicle_rig';

/** CC0 Quaternius mannequin: pipeline fixture kept for the model tests, not shipped in `dist`. */
export const MANNEQUIN_ASSET_ID: ModelAssetId = 'ual_mannequin';
/** Finished Caral worker asset (CC0 body/hair/clips + project-authored cotton cloth). */
export const HUMAN_BASE_ASSET_ID: ModelAssetId = 'human_base';
/** Male-only Tambotoco hero (same CC0 body/skeleton/clips, hero outfit). */
export const MANCO_CAPAC_HERO_ASSET_ID: ModelAssetId = 'manco_capac_hero';
/** Male-only Túpac Amaru II hero for m7 (same shared skeleton/clips, late-colonial outfit). */
export const TUPAC_AMARU_HERO_ASSET_ID: ModelAssetId = 'tupac_amaru_hero';
/** Male-only Manco Inca hero for m_cusco_1536 (same shared skeleton/clips, Sapa Inca uncu and llawt'u). */
export const MANCO_INCA_HERO_ASSET_ID: ModelAssetId = 'manco_inca_hero';
/** Mama Huaco and Mama Ocllo for m_tambotoco: the heroine base (same skeleton/clips), anacu and lliclla. */
export const MAMA_HUACO_HERO_ASSET_ID: ModelAssetId = 'mama_huaco_hero';
export const MAMA_OCLLO_HERO_ASSET_ID: ModelAssetId = 'mama_ocllo_hero';
export const MAMA_IPACURA_HERO_ASSET_ID: ModelAssetId = 'mama_ipacura_hero';
export const MAMA_RAUA_HERO_ASSET_ID: ModelAssetId = 'mama_raua_hero';
/** Ayar Cachi, Ayar Uchu and Ayar Auca for m_tambotoco: the hero base with each brother's plain uncu. */
export const AYAR_CACHI_HERO_ASSET_ID: ModelAssetId = 'ayar_cachi_hero';
export const AYAR_UCHU_HERO_ASSET_ID: ModelAssetId = 'ayar_uchu_hero';
export const AYAR_AUCA_HERO_ASSET_ID: ModelAssetId = 'ayar_auca_hero';
/** The captains of the Inca missions, one each (m5, m6, m6b): the hero base in a noble's uncu, mantle and llautu. */
export const CUSI_YUPANQUI_HERO_ASSET_ID: ModelAssetId = 'cusi_yupanqui_hero';
export const TUPAC_YUPANQUI_HERO_ASSET_ID: ModelAssetId = 'tupac_yupanqui_hero';
export const QUIZQUIZ_HERO_ASSET_ID: ModelAssetId = 'quizquiz_hero';
/** Micaela Bastidas for m7: the heroine base in a skirt, a blouse, a chumpi and a lliclla. */
export const MICAELA_BASTIDAS_HERO_ASSET_ID: ModelAssetId = 'micaela_bastidas_hero';
/** Curi Paucar for m_vilcabamba: the hero base in a worn checkered uncu with a red yoke. */
export const CURI_PAUCAR_HERO_ASSET_ID: ModelAssetId = 'curi_paucar_hero';
export const CHALCUCHIMAC_HERO_ASSET_ID: ModelAssetId = 'chalcuchimac_hero';
export const TUPAC_AMARU_I_HERO_ASSET_ID: ModelAssetId = 'tupac_amaru_i_hero';
export const HUASCAR_HERO_ASSET_ID: ModelAssetId = 'huascar_hero';
/** Officers on foot of the independence and the republic: the hero base in a coat of the time, bareheaded. */
export const CACERES_HERO_ASSET_ID: ModelAssetId = 'caceres_hero';
export const BOLOGNESI_HERO_ASSET_ID: ModelAssetId = 'bolognesi_hero';
export const SAN_MARTIN_HERO_ASSET_ID: ModelAssetId = 'san_martin_hero';
export const MELGAR_HERO_ASSET_ID: ModelAssetId = 'melgar_hero';
/** `?rig=1` now previews the shipped worker instead of the 1.9 MB mannequin fixture. */
export const RIG_DEMO_ASSET_ID: ModelAssetId = HUMAN_BASE_ASSET_ID;
export const MOUNTED_RIG_ASSET_ID: ModelAssetId = 'mounted_rig';
const SIEGE_RIG_ASSET_ID: ModelAssetId = 'siege_rig';
const VEHICLE_RIG_ASSET_ID: ModelAssetId = 'vehicle_rig';
/**
 * Eyes are too small to cast a readable shadow; the garments keep theirs. (Eyebrows keep the flags of
 * the hair so they merge into its draw call, see consolidateRig.)
 */
export const CARAL_WORKER_SHADOW_SKIP_MESHES: readonly string[] = ['Eyes_f', 'Eyes_m'];

/** Presentation variants applied on top of a shared rigged asset. */
export type RigVariant =
  | 'caravan'
  | 'caral_worker_f'
  | 'caral_worker_m'
  | 'caral_scout_f'
  | 'caral_scout_m'
  | 'caral_priest_f'
  | 'caral_priest_m'
  | 'inca_chasqui_f'
  | 'inca_chasqui_m'
  | 'tupac_amaru_hero'
  | 'manco_inca_hero'
  | 'manco_capac_hero'
  | 'mama_huaco_hero'
  | 'mama_ocllo_hero'
  | 'mama_ipacura_hero'
  | 'mama_raua_hero'
  | 'ayar_cachi_hero'
  | 'ayar_uchu_hero'
  | 'ayar_auca_hero'
  | 'cusi_yupanqui_hero'
  | 'tupac_yupanqui_hero'
  | 'quizquiz_hero'
  | 'micaela_bastidas_hero'
  | 'curi_paucar_hero'
  | 'chalcuchimac_hero'
  | 'tupac_amaru_i_hero'
  | 'huascar_hero'
  | 'caceres_hero'
  | 'bolognesi_hero'
  | 'san_martin_hero'
  | 'melgar_hero'
  | AndeanRigVariant
  | PostColonialRigVariant
  | EnslavedRigVariant
  | PeasantRigVariant
  | RebeldeRigVariant
  | ModernRigVariant
  | MountedRigVariant
  | SiegeRigVariant
  | VehicleRigVariant;

/**
 * Animation states mapped to clips; `eat` and `flap` are fauna-only. A rig may omit any state except `idle`.
 * `brisk` is derived from the walk and the jog when a rig has both (`briskWalk.ts`), so no asset maps it.
 * A flying rig's `idle` is its gliding loop (the condor soars) and `flap` is the wing beat.
 */
export type RigClipState =
  | 'idle'
  | 'walk'
  | 'walk_carry'
  | 'brisk'
  | 'run'
  | 'gather'
  | 'chop'
  | 'quarry'
  | 'dig'
  | 'hunt'
  | 'craft'
  | 'build'
  | 'attack'
  | 'eat'
  | 'flap';

/** The states every rig understands; fauna map `eat` (grazing) and fliers `flap` on their own assets. */
export const RIG_CLIP_STATES: readonly RigClipState[] = [
  'idle',
  'walk',
  'walk_carry',
  'run',
  'gather',
  'chop',
  'build',
  'attack',
  'eat',
];

/** Role-based clip overrides shared by every Andean culture; `null` removes a state. */
const ANDEAN_NON_WORKER_CLIPS: Partial<Record<RigClipState, string | null>> = {
  walk: 'Walk_Loop',
  gather: null,
  build: null,
  attack: 'Sword_Regular_A',
};

const ANDEAN_CLIP_OVERRIDES: Record<AndeanRole, Partial<Record<RigClipState, string | null>>> = {
  // A worker has no war club: the existing jab is the least-wrong unarmed defence. Felling and quarrying
  // swing the stone axe or hammerstone the Andean worker holds (`workerAttire.ts`); the same swing stands
  // in for construction, since the rig has no building clip. The colonial and modern workers carry no
  // tool, so they keep the harvest clip.
  worker: { attack: 'Punch_Jab', chop: 'TreeChopping_Loop', build: 'TreeChopping_Loop' },
  scout: { ...ANDEAN_NON_WORKER_CLIPS, attack: 'Punch_Jab' },
  soldier: { ...ANDEAN_NON_WORKER_CLIPS, attack: 'Sword_Regular_A' },
  // A slinger throws: the old Punch_Jab made every hondero punch the air.
  ranged: { ...ANDEAN_NON_WORKER_CLIPS, attack: 'OverhandThrow' },
  amauta: { ...ANDEAN_NON_WORKER_CLIPS, attack: null },
  villager: { ...ANDEAN_NON_WORKER_CLIPS, attack: null },
  elite: { ...ANDEAN_NON_WORKER_CLIPS, attack: 'Sword_Regular_A' },
  noble: { ...ANDEAN_NON_WORKER_CLIPS, attack: 'Sword_Regular_A' },
};

const FIELD_ROLE_CLIPS = {
  // Line infantry fights in melee but carries a musket/rifle; the shared stock/bayonet swing reads better
  // than the unarmed jab. The ranged roles fire the era's firearm.
  soldier: { walk: 'Walk_Loop', walk_carry: 'Walk_Loop', gather: null, build: null, attack: 'Sword_Regular_A' },
  ranged: { walk: 'Walk_Loop', walk_carry: 'Walk_Loop', gather: null, build: null, attack: 'Rifle_Shoot' },
  missionary: { walk: 'Walk_Loop', walk_carry: 'Walk_Loop', gather: null, build: null, attack: null },
  worker: {
    walk: 'Walk_Loop',
    walk_carry: 'Walk_Carry_Loop',
    gather: 'Farm_Harvest',
    build: 'Push_Loop',
    attack: 'Punch_Jab',
  },
  scout: { walk: 'Walk_Loop', walk_carry: 'Walk_Loop', gather: null, build: null, attack: 'Punch_Jab' },
} satisfies Record<PostColonialRole, Partial<Record<RigClipState, string | null>>>;

const POST_COLONIAL_ROLE_CLIPS: Record<
  PostColonialRole,
  Partial<Record<RigClipState, string | null>>
> = FIELD_ROLE_CLIPS;

const POST_COLONIAL_VARIANT_CLIPS = {
  ...variantClips(POST_COLONIAL_CULTURES, POST_COLONIAL_ROLES, (role) => POST_COLONIAL_ROLE_CLIPS[role]),
  // The late realistas and the Peruvian uniforms of 1879–1883 change the cloth and the headwear, not the clips.
  ...variantClips(
    ['realistas_tricorn', 'realistas_bicorn', ...REPUBLIC_DRESSES],
    POST_COLONIAL_ROLES,
    (role) => POST_COLONIAL_ROLE_CLIPS[role],
  ),
} as Partial<Record<PostColonialRigVariant, Partial<Record<RigClipState, string | null>>>>;

const REBELDE_VARIANT_CLIPS = {
  ...variantClips(['rebelde'], [...POST_COLONIAL_ROLES, 'slinger'] as const, (role) =>
    role === 'slinger' ? { ...FIELD_ROLE_CLIPS.scout, attack: 'OverhandThrow' } : FIELD_ROLE_CLIPS[role],
  ),
  ...variantClips(['rebelde_brena'], ['soldier', 'ranged'] as const, (role) => FIELD_ROLE_CLIPS[role]),
} as Partial<Record<RebeldeRigVariant, Partial<Record<RigClipState, string | null>>>>;

const MODERN_ROLE_CLIPS: Record<ModernRole, Partial<Record<RigClipState, string | null>>> = {
  ...FIELD_ROLE_CLIPS,
  sniper: FIELD_ROLE_CLIPS.ranged,
};

const MODERN_VARIANT_CLIPS = variantClips(MODERN_CULTURES, MODERN_ROLES, (role) => MODERN_ROLE_CLIPS[role]) as Partial<
  Record<ModernRigVariant, Partial<Record<RigClipState, string | null>>>
>;

/** Shared clip set for the mounted, siege and vehicle platform rigs. */
const PLATFORM_CLIPS: Partial<Record<RigClipState, string | null>> = {
  walk: 'Walk_Loop',
  walk_carry: 'Walk_Loop',
  gather: null,
  build: null,
  attack: 'Attack',
};

/** The Quaternius horse's clips: `Walk` is the trot, the head strike is the charge. */
const HORSE_CLIPS: Partial<Record<RigClipState, string | null>> = {
  walk: 'Walk',
  walk_carry: 'Walk',
  gather: null,
  build: null,
  attack: 'Attack_Headbutt',
};

const MOUNTED_VARIANT_CLIPS = Object.fromEntries(
  MOUNTED_VARIANTS.map((variant) => [variant, HORSE_CLIPS] as const),
) as Partial<Record<MountedRigVariant, Partial<Record<RigClipState, string | null>>>>;

const SIEGE_VARIANT_CLIPS = Object.fromEntries(
  SIEGE_VARIANTS.map((variant) => [variant, PLATFORM_CLIPS] as const),
) as Partial<Record<SiegeRigVariant, Partial<Record<RigClipState, string | null>>>>;

const VEHICLE_VARIANT_CLIPS = Object.fromEntries(
  VEHICLE_VARIANTS.map((variant) => [variant, PLATFORM_CLIPS] as const),
) as Partial<Record<VehicleRigVariant, Partial<Record<RigClipState, string | null>>>>;

function variantClips<R extends string>(
  cultures: readonly string[],
  roles: readonly R[],
  clipsFor: (role: R) => Partial<Record<RigClipState, string | null>>,
): Record<string, Partial<Record<RigClipState, string | null>>> {
  return Object.fromEntries(
    cultures.flatMap((culture) =>
      (['f', 'm'] as const).flatMap((gender) =>
        roles.map((role) => [`${culture}_${role}_${gender}`, clipsFor(role)] as const),
      ),
    ),
  );
}

const ANDEAN_VARIANT_CLIPS = variantClips(
  ANDEAN_CULTURES,
  ANDEAN_ROLES,
  (role) => ANDEAN_CLIP_OVERRIDES[role],
) as Partial<Record<AndeanRigVariant, Partial<Record<RigClipState, string | null>>>>;

/** Per-variant clip overrides; `null` removes a state (falls back to idle). */
export const RIG_VARIANT_CLIPS: Partial<Record<RigVariant, Partial<Record<RigClipState, string | null>>>> = {
  ...ANDEAN_VARIANT_CLIPS,
  ...POST_COLONIAL_VARIANT_CLIPS,
  ...Object.fromEntries(
    [...ENSLAVED_VARIANTS, ...PEASANT_VARIANTS].map((variant) => [variant, POST_COLONIAL_ROLE_CLIPS.worker]),
  ),
  ...REBELDE_VARIANT_CLIPS,
  ...MODERN_VARIANT_CLIPS,
  ...MOUNTED_VARIANT_CLIPS,
  ...SIEGE_VARIANT_CLIPS,
  ...VEHICLE_VARIANT_CLIPS,
  // A bowman draws and looses: the rig's aiming clip reads as that, the slinger's throw does not.
  antis_ranged_f: { ...ANDEAN_CLIP_OVERRIDES.ranged, attack: 'Rifle_Shoot' },
  antis_ranged_m: { ...ANDEAN_CLIP_OVERRIDES.ranged, attack: 'Rifle_Shoot' },
  // Caral's worker keeps the felling swing as its attack and shares the Andean crew's build swing.
  caral_worker_f: { ...ANDEAN_CLIP_OVERRIDES.worker, attack: 'TreeChopping_Loop' },
  caral_worker_m: { ...ANDEAN_CLIP_OVERRIDES.worker, attack: 'TreeChopping_Loop' },
  caral_scout_f: { walk: 'Walk_Loop', walk_carry: 'Walk_Loop', gather: null, build: null, attack: 'Punch_Jab' },
  caral_scout_m: { walk: 'Walk_Loop', walk_carry: 'Walk_Loop', gather: null, build: null, attack: 'Punch_Jab' },
  caral_priest_f: { walk: 'Walk_Loop', walk_carry: 'Walk_Loop', gather: null, build: null, attack: null },
  caral_priest_m: { walk: 'Walk_Loop', walk_carry: 'Walk_Loop', gather: null, build: null, attack: null },
  inca_chasqui_f: { walk: 'Walk_Loop', walk_carry: 'Walk_Loop', gather: null, build: null, attack: 'Punch_Jab' },
  inca_chasqui_m: { walk: 'Walk_Loop', walk_carry: 'Walk_Loop', gather: null, build: null, attack: 'Punch_Jab' },
};

/** Playback-rate reference for in-place walk clips (world units per second). */
export const WALK_CLIP_REFERENCE_SPEED = 1.4;
export const WALK_CLIP_RATE_MIN = 0.6;
export const WALK_CLIP_RATE_MAX = 1.6;
/** A gallop cycles faster than a walk; keep its own ceiling instead of the foot-walk 1.6. */
export const RUN_CLIP_RATE_MAX = 2.2;
/** Default speed above which a rig with a `run` clip gallops; an attack order also charges. */
export const RUN_CLIP_SPEED_THRESHOLD = 3.8;
/** Pace the derived brisk walk is played for (units/s): its step is 1.1 m against the 0.7 m of the walk, played for 1.4. */
export const BRISK_CLIP_REFERENCE_SPEED = 2;
/** Metres per real second from which a unit on foot walks briskly: the plain walk sped up reads as frantic. */
export const BRISK_WALK_SPEED = 3;
/** Held below this share of its speed (a crowd, a formation), it falls back to the plain walk. */
export const BRISK_MIN_SHARE = 0.6;

export interface RigStateInput {
  moving: boolean;
  gathering: boolean;
  building: boolean;
  attacking: boolean;
  carrying: boolean;
  running?: boolean;
  /** Covering ground at a brisk walk (`BRISK_WALK_SPEED`). */
  brisk?: boolean;
  /** The work is felling or quarrying: a swing, not the field harvest (rigs without `chop` fall back). */
  chopping?: boolean;
  /** The node or the field worked, for the rigs with a gesture of their own for it (`workStateFor`). */
  task?: string | null;
}

/** The gesture a task asks for; a rig without it falls back to `chop` or `gather`. */
export function workStateFor(task: string | null | undefined): RigClipState | null {
  if (task === 'well' || task === 'mine') return 'quarry';
  if (task === 'farm') return 'dig';
  return task === 'hunt' ? 'hunt' : null;
}

/**
 * Priority: locomotion, then the worker's actual task, then combat, else idle.
 * Walking with a load uses the carry locomotion clip, never a work gesture.
 */
export function rigClipStateFor(input: RigStateInput): RigClipState {
  if (input.moving) {
    if (input.running && !input.carrying) return 'run';
    if (input.brisk && !input.carrying) return 'brisk';
    return input.carrying ? 'walk_carry' : 'walk';
  }
  if (input.gathering) return workStateFor(input.task) ?? (input.chopping ? 'chop' : 'gather');
  if (input.building) return 'build';
  if (input.attacking) return 'attack';
  return 'idle';
}

export interface RigModelChoice {
  asset: ModelAssetId;
  variant?: RigVariant;
}

/** Field role shared by the documented post-1532 cultures and the m7 rebels. */
function postColonialFieldRole(kind: UnitKind): PostColonialRole | null {
  if (kind === UnitKind.SOLDIER) return 'soldier';
  if (
    kind === UnitKind.MUSKETEER ||
    kind === UnitKind.RIFLEMAN ||
    kind === UnitKind.SNIPER ||
    kind === UnitKind.ANTI_AIR
  ) {
    return 'ranged';
  }
  if (kind === UnitKind.MISSIONARY) return 'missionary';
  if (kind === UnitKind.WORKER) return 'worker';
  if (kind === UnitKind.SCOUT) return 'scout';
  return null;
}

/** The only mission that uses the 1780 rebel outfit; 1536/1572 keep the Andean rig. */
const REBELDE_MISSION_ID = 'm7_tupac_amaru';
/**
 * The 1814 Junta was community levies with a few hundred muskets, not a uniformed line: its foot wears the same
 * civilian rebel outfit, not the patriot coat and the 1820 cockade.
 */
const JUNTA_MISSION_ID = 'm_junta_cusco';
/** 1882: the comuneros of the Mantaro, and those of them who carry an old rifle or a carbine taken in Sierralumi. */
const BRENA_MISSION_ID = 'm_brena';
const BRENA_VILLAGE_RIFLES = new Set(['comunero', 'salazar', 'flores']);

/** The uniform of the Peruvian rank and file by mission. The gunners of the Morro keep the blue: no source dresses them. */
const REPUBLIC_MISSION_DRESS: Readonly<Record<string, Partial<Record<UnitKind, RepublicDress | 'republica'>>>> = {
  m_tarapaca: {
    [UnitKind.RIFLEMAN]: 'republica_linea',
    [UnitKind.REPUBLICA_DEFENSOR]: 'republica_linea',
  },
  m9_guerra_pacifico: {
    [UnitKind.RIFLEMAN]: 'republica_linea',
    [UnitKind.REPUBLICA_DEFENSOR]: 'republica',
  },
  m_miraflores: {
    [UnitKind.RIFLEMAN]: 'republica_linea',
    [UnitKind.REPUBLICA_DEFENSOR]: 'republica_reserva',
  },
  [BRENA_MISSION_ID]: { [UnitKind.RIFLEMAN]: 'republica_centro' },
};
/** Officers, in the blue coat of theirs, and the Guarnición de Marina, whose uniform was blue too. */
const REPUBLIC_BLUE_COATS: ReadonlySet<string> = new Set([
  'ugarte',
  'ugarte_dia',
  'more',
  'more_marzo',
  'inclan',
  'saenz',
  'elmore',
  'jefes',
  'flores',
  'delvalle',
  'gasto',
  'marina',
]);

/** Andean rig choice shared by the pre-Hispanic path and the post-1532 Inca override. */
function andeanRigChoice(culture: AndeanCulture, kind: UnitKind, unitGender: PersonGender): RigModelChoice | null {
  const suffix = unitGender === 'female' ? 'f' : 'm';
  const variant = (role: AndeanRole): RigVariant => `${culture}_${role}_${suffix}` as RigVariant;
  if (kind === UnitKind.WORKER) return { asset: HUMAN_BASE_ASSET_ID, variant: variant('worker') };
  if (kind === UnitKind.SCOUT) return { asset: HUMAN_BASE_ASSET_ID, variant: variant('scout') };
  if (kind === UnitKind.SOLDIER) return { asset: HUMAN_BASE_ASSET_ID, variant: variant('soldier') };
  if (kind === UnitKind.MUSKETEER || kind === UnitKind.RIFLEMAN || kind === UnitKind.INCA_SLINGER) {
    return { asset: HUMAN_BASE_ASSET_ID, variant: variant('ranged') };
  }
  if (kind === UnitKind.COMMISSAR) return { asset: HUMAN_BASE_ASSET_ID, variant: variant('amauta') };
  // No dedicated priest or merchant role exists in the rig: the ritual specialist wears the sage's
  // dress and the trader the worker's, rather than a procedural body unlike every other participant.
  // The Andean side's missionary (an Inca army of 1536 or 1572) is its own religious specialist, not a friar.
  if (kind === UnitKind.PRIEST || kind === UnitKind.MISSIONARY) {
    return { asset: HUMAN_BASE_ASSET_ID, variant: variant('amauta') };
  }
  if (kind === UnitKind.MERCHANT) return { asset: HUMAN_BASE_ASSET_ID, variant: variant('worker') };
  return null;
}

/**
 * Rigged model for a unit kind, or `null` to keep the procedural model.
 * Every pre-Hispanic Andean culture, the post-1532 humanoids, the m7 Inca rebels,
 * the contemporary Republic humanoids and the Inca Amauta use the shared humanoid
 * rig; contemporary Republic vehicles use the dedicated vehicle rig.
 */
/**
 * Named commanders with a bespoke hero rig, per mission (built from a reference sheet,
 * docs/art/heroes-from-sheet.md). The tag only selects the rig in that mission.
 */
const MISSION_HERO_RIGS: Readonly<Record<string, Readonly<Record<string, RigModelChoice>>>> = {
  [REBELDE_MISSION_ID]: {
    tupac_amaru: { asset: TUPAC_AMARU_HERO_ASSET_ID, variant: 'tupac_amaru_hero' },
    micaela_bastidas: { asset: MICAELA_BASTIDAS_HERO_ASSET_ID, variant: 'micaela_bastidas_hero' },
  },
  m_cusco_1536: {
    manco_inca: { asset: MANCO_INCA_HERO_ASSET_ID, variant: 'manco_inca_hero' },
    // The same man once he rides down to the plain of Ollantaytambo, and the few who had horses with him.
    manco_a_caballo: { asset: MOUNTED_RIG_ASSET_ID, variant: 'mounted_inca' },
    jinetes_de_manco: { asset: MOUNTED_RIG_ASSET_ID, variant: 'mounted_inca' },
  },
  m_tambotoco: {
    manco_capac: { asset: MANCO_CAPAC_HERO_ASSET_ID, variant: 'manco_capac_hero' },
    mama_huaco: { asset: MAMA_HUACO_HERO_ASSET_ID, variant: 'mama_huaco_hero' },
    mama_ocllo: { asset: MAMA_OCLLO_HERO_ASSET_ID, variant: 'mama_ocllo_hero' },
    mama_ipacura: { asset: MAMA_IPACURA_HERO_ASSET_ID, variant: 'mama_ipacura_hero' },
    mama_raua: { asset: MAMA_RAUA_HERO_ASSET_ID, variant: 'mama_raua_hero' },
    ayar_cachi: { asset: AYAR_CACHI_HERO_ASSET_ID, variant: 'ayar_cachi_hero' },
    ayar_uchu: { asset: AYAR_UCHU_HERO_ASSET_ID, variant: 'ayar_uchu_hero' },
    ayar_auca: { asset: AYAR_AUCA_HERO_ASSET_ID, variant: 'ayar_auca_hero' },
  },
  m5_yahuar_pampa: { cusi_yupanqui: { asset: CUSI_YUPANQUI_HERO_ASSET_ID, variant: 'cusi_yupanqui_hero' } },
  m6_chimu_inca: { tupac_yupanqui: { asset: TUPAC_YUPANQUI_HERO_ASSET_ID, variant: 'tupac_yupanqui_hero' } },
  m6b_guerra_civil: {
    quizquiz: { asset: QUIZQUIZ_HERO_ASSET_ID, variant: 'quizquiz_hero' },
    chalcuchimac: { asset: CHALCUCHIMAC_HERO_ASSET_ID, variant: 'chalcuchimac_hero' },
    huascar: { asset: HUASCAR_HERO_ASSET_ID, variant: 'huascar_hero' },
  },
  m_vilcabamba: {
    curi_paucar: { asset: CURI_PAUCAR_HERO_ASSET_ID, variant: 'curi_paucar_hero' },
    tupac_amaru_i: { asset: TUPAC_AMARU_I_HERO_ASSET_ID, variant: 'tupac_amaru_i_hero' },
  },
  m_junta_cusco: {
    // Pumacahua, cacique of Chinchero, rides in the poncho and felt hat of the montoneras, not in the line's coat.
    pumacahua: { asset: MOUNTED_RIG_ASSET_ID, variant: 'mounted_montonera' },
    melgar: { asset: MELGAR_HERO_ASSET_ID, variant: 'melgar_hero' },
  },
  m_lima_1821: { san_martin: { asset: SAN_MARTIN_HERO_ASSET_ID, variant: 'san_martin_hero' } },
  m_tarapaca: {
    caceres: { asset: CACERES_HERO_ASSET_ID, variant: 'caceres_hero' },
    bolognesi: { asset: BOLOGNESI_HERO_ASSET_ID, variant: 'bolognesi_hero' },
  },
  m9_guerra_pacifico: { bolognesi: { asset: BOLOGNESI_HERO_ASSET_ID, variant: 'bolognesi_hero' } },
  m_miraflores: { caceres: { asset: CACERES_HERO_ASSET_ID, variant: 'caceres_hero' } },
  m_brena: { caceres: { asset: CACERES_HERO_ASSET_ID, variant: 'caceres_hero' } },
};

/** A mission whose rival is the player's own culture dresses the rival side in a culture of its own. */
const MISSION_RIVAL_CULTURE: Readonly<Record<string, Partial<Record<AndeanCulture, AndeanCulture>>>> = {
  m6b_guerra_civil: { inca: 'inca_cusco' },
};

/** Contingents of a mission that fight beside the player's own army, by the tag their wave gives them. */
const MISSION_TAG_CULTURE: Readonly<Record<string, Readonly<Record<string, AndeanCulture>>>> = {
  // Arampa Yupanqui leads the men of the Colla-suyu, in the dress the game gives the Collas.
  m6b_guerra_civil: { arampa_yupanqui: 'collas_lupaca', collas: 'collas_lupaca' },
  m6_chimu_inca: {
    cuismancu: 'yungas',
    chuquimancu: 'yungas',
    hombres_cuismancu: 'yungas',
    hombres_chuquimancu: 'yungas',
    parten_cuismancu: 'yungas',
    parten_chuquimancu: 'yungas',
  },
  // The bowmen across the river at Huayna Pucará and, later, the Manaríes who hid the Inca.
  m_vilcabamba: { flecheros: 'antis', manaries: 'antis' },
};

/** Missions that dress the Inca age by rank (`incaDress.ts`). */
const RANKED_DRESS_MISSIONS: ReadonlySet<string> = new Set(['m5_yahuar_pampa', 'm6_chimu_inca', 'm6b_guerra_civil']);
/** Lords and captains by name, in fine cloth. */
const NOBLE_TAGS: ReadonlySet<string> = new Set([
  'cusi_yupanqui',
  'apu_mayta',
  'vicaquirao',
  'inca_viracocha',
  'inca_urco',
  'chanan_curi_coca',
  'tupac_yupanqui',
  'minchancaman',
  'quizquiz',
  'chalcuchimac',
  'huascar',
]);
const RANKED_KINDS: ReadonlySet<UnitKind> = new Set([UnitKind.INCA_WARRIOR, UnitKind.CHIMU_FIXI]);

/** The same figure in the dress of its rank, where the mission has one. */
function byRank(choice: RigModelChoice | null, kind: UnitKind, tag: string, missionId: string): RigModelChoice | null {
  const match = /^(inca|inca_cusco|chimu)_[a-z]+_([fm])$/.exec(choice?.variant ?? '');
  if (!choice || !match || !RANKED_DRESS_MISSIONS.has(missionId)) return choice;
  const rank = NOBLE_TAGS.has(tag) ? 'noble' : RANKED_KINDS.has(kind) ? 'elite' : null;
  return rank ? { ...choice, variant: `${match[1]}_${rank}_${match[2]}` as RigVariant } : choice;
}

export function unitModelAsset(
  kind: UnitKind,
  era: Era,
  civ: CivId,
  id = 0,
  gender?: PersonGender,
  tag = '',
  missionId = '',
  rival = false,
): RigModelChoice | null {
  return byRank(baseModelAsset(kind, era, civ, id, gender, tag, missionId, rival), kind, tag, missionId);
}

function baseModelAsset(
  kind: UnitKind,
  era: Era,
  civ: CivId,
  id = 0,
  gender?: PersonGender,
  tag = '',
  missionId = '',
  rival = false,
): RigModelChoice | null {
  // A named commander passes its declared gender; anonymous units keep the deterministic id split.
  const unitGender = gender ?? genderForId(id);
  const heroRig = tag && missionId ? MISSION_HERO_RIGS[missionId]?.[tag] : undefined;
  if (heroRig) return heroRig;
  const contingent = tag && missionId ? MISSION_TAG_CULTURE[missionId]?.[tag] : undefined;
  if (contingent) {
    const role = kind === UnitKind.INCA_SLINGER ? UnitKind.MUSKETEER : UnitKind.SOLDIER;
    return andeanRigChoice(contingent, role, unitGender);
  }
  // The hueste's Andean allies are scripted, not trained: an Andean rig instead of the Spanish one.
  // They wear a palette of their own, so they never read as the Inca army they fight.
  if (civ === CivId.HUESTE_INDIANA && kind === UnitKind.INCA_WARRIOR) {
    return andeanRigChoice('aliados_andinos', UnitKind.SOLDIER, unitGender);
  }
  // Urco's people, who dispute Cusi Yupanqui's way back from Ichupampa, take the field on the Chanca side: they are
  // Incas, in the dress that already sets a rival Inca host apart from the player's.
  if (civ === CivId.CHANCA && (kind === UnitKind.INCA_WARRIOR || kind === UnitKind.INCA_SLINGER)) {
    const role = kind === UnitKind.INCA_WARRIOR ? UnitKind.SOLDIER : UnitKind.MUSKETEER;
    return andeanRigChoice('inca_cusco', role, unitGender);
  }
  if (missionId === REBELDE_MISSION_ID) {
    const suffix = unitGender === 'female' ? 'f' : 'm';
    // In 1780 nobody dresses as the Inca's army: the slinger is a comunero in a poncho, and the Indians whom the
    // curacas loyal to the king put in front wear what the rebels wear.
    if (kind === UnitKind.INCA_SLINGER) return { asset: HUMAN_BASE_ASSET_ID, variant: `rebelde_slinger_${suffix}` };
    if (kind === UnitKind.INCA_WARRIOR) return { asset: HUMAN_BASE_ASSET_ID, variant: `rebelde_soldier_${suffix}` };
  }
  // The Inca slinger is always an Andean thrower, never a post-1532 firearm role.
  if (kind === UnitKind.INCA_SLINGER) {
    return unitModelAsset(UnitKind.MUSKETEER, Era.TAHUANTINSUYO, CivId.INCA, id, gender, tag, missionId, rival);
  }
  // The patriot montoneras are irregular horsemen: their own civilian rider, poncho and lance.
  if (kind === UnitKind.PATRIOTA_MONTONERA && (era === Era.VICEROYALTY || era === Era.REPUBLIC)) {
    return { asset: MOUNTED_RIG_ASSET_ID, variant: 'mounted_montonera' };
  }
  // Before the base kind: the Reserve and the line share it and dress apart.
  if (civ === CivId.REPUBLIC && era === Era.REPUBLIC) {
    const dress = REPUBLIC_BLUE_COATS.has(tag) ? undefined : REPUBLIC_MISSION_DRESS[missionId]?.[kind];
    const villager = missionId === BRENA_MISSION_ID && BRENA_VILLAGE_RIFLES.has(tag);
    if (dress && !villager) {
      const suffix = unitGender === 'female' ? 'f' : 'm';
      return { asset: HUMAN_BASE_ASSET_ID, variant: `${dress}_ranged_${suffix}` };
    }
  }
  const baseKind = unitBaseKind(kind);
  if (baseKind !== kind) return unitModelAsset(baseKind, era, civ, id, gender, tag, missionId, rival);
  // 1535/1536/1572 keep the morion; the 1780 army wears the tricorn and the Independence realistas the bicorn.
  const realistaHat: RealistaHat | null = civ === CivId.REALISTAS ? realistaHatFor(era, missionId) : null;
  // Ayar Manco wears his sheet-built rig wherever the Killke field him, not only in Tambotoco.
  if (tag === 'manco_capac' && civ === CivId.INCA_KILLKE) {
    return { asset: MANCO_CAPAC_HERO_ASSET_ID, variant: 'manco_capac_hero' };
  }
  if (civ === CivId.HUESTE_INDIANA)
    return unitModelAsset(kind, era, CivId.REALISTAS, id, gender, tag, missionId, rival);
  if (civ === CivId.CARAL && era === Era.FORMATIVE) {
    const female = unitGender === 'female';
    if (kind === UnitKind.WORKER) {
      return { asset: HUMAN_BASE_ASSET_ID, variant: female ? 'caral_worker_f' : 'caral_worker_m' };
    }
    if (kind === UnitKind.SCOUT) {
      return { asset: HUMAN_BASE_ASSET_ID, variant: female ? 'caral_scout_f' : 'caral_scout_m' };
    }
    if (kind === UnitKind.PRIEST) {
      return { asset: HUMAN_BASE_ASSET_ID, variant: female ? 'caral_priest_f' : 'caral_priest_m' };
    }
    // The merchant is a valley person on foot with the load on the back (the worker's carry pose).
    if (kind === UnitKind.MERCHANT) {
      return { asset: HUMAN_BASE_ASSET_ID, variant: female ? 'caral_worker_f' : 'caral_worker_m' };
    }
  }
  if (civ === CivId.INCA && era === Era.TAHUANTINSUYO && kind === UnitKind.SCOUT) {
    const female = unitGender === 'female';
    return { asset: HUMAN_BASE_ASSET_ID, variant: female ? 'inca_chasqui_f' : 'inca_chasqui_m' };
  }
  const andeanCulture = andeanCultureForEra(civ, era);
  if (kind === UnitKind.CARAVAN) {
    // A herd out at pasture carries nothing.
    if (missionId === 'm_tarapaca') return { asset: MOUNTED_RIG_ASSET_ID, variant: 'mounted_mule' };
    if (tag === 'ganado' || tag === 'reses') return { asset: 'llama' };
    return { asset: 'llama', variant: 'caravan' };
  }
  if ((kind === UnitKind.HUSSAR || kind === UnitKind.CAVALRY) && (era === Era.VICEROYALTY || era === Era.REPUBLIC)) {
    const variant = mountedVariantForCiv(civ, realistaHat ?? 'morion');
    if (variant) return { asset: MOUNTED_RIG_ASSET_ID, variant };
  }
  const siegeVariant = siegeVariantFor(kind, era, civ, realistaHat);
  if (siegeVariant) return { asset: SIEGE_RIG_ASSET_ID, variant: siegeVariant };
  const vehicleVariant = vehicleVariantFor(kind, era, civ);
  if (vehicleVariant) return { asset: VEHICLE_RIG_ASSET_ID, variant: vehicleVariant };
  if (civ === CivId.INCA && era === Era.VICEROYALTY) {
    // INCA has no Viceroyalty period in the civ def. m7 (1780) uses the late-colonial rebel
    // abstraction; the 1536 and 1572 resistance keeps the Andean rig and weapons.
    if (missionId === REBELDE_MISSION_ID) {
      const role = postColonialFieldRole(kind);
      if (role) {
        const suffix = unitGender === 'female' ? 'f' : 'm';
        return { asset: HUMAN_BASE_ASSET_ID, variant: `rebelde_${role}_${suffix}` as RebeldeRigVariant };
      }
    } else {
      const andean = andeanCultureForEra(civ, Era.TAHUANTINSUYO);
      const choice = andean ? andeanRigChoice(andean, kind, unitGender) : null;
      if (choice) return choice;
    }
  }
  if (civ === CivId.PATRIOTAS && missionId === JUNTA_MISSION_ID) {
    const role = postColonialFieldRole(kind);
    if (role) {
      const suffix = unitGender === 'female' ? 'f' : 'm';
      return { asset: HUMAN_BASE_ASSET_ID, variant: `rebelde_${role}_${suffix}` as RebeldeRigVariant };
    }
  }
  // The Breña: the villages fight in their own homespun; only Cáceres's and Gastó's soldiers are in uniform.
  if (civ === CivId.REPUBLIC && missionId === BRENA_MISSION_ID) {
    const role = postColonialFieldRole(kind);
    if (role && (role !== 'ranged' || BRENA_VILLAGE_RIFLES.has(tag))) {
      const suffix = unitGender === 'female' ? 'f' : 'm';
      const people = role === 'soldier' || role === 'ranged' ? 'rebelde_brena' : 'rebelde';
      return { asset: HUMAN_BASE_ASSET_ID, variant: `${people}_${role}_${suffix}` as RebeldeRigVariant };
    }
  }
  const modernCulture = modernCultureForCiv(civ);
  if (modernCulture && era === Era.CONTEMPORARY) {
    const role: ModernRole | null =
      kind === UnitKind.SOLDIER
        ? 'soldier'
        : kind === UnitKind.SNIPER
          ? 'sniper'
          : kind === UnitKind.MUSKETEER || kind === UnitKind.RIFLEMAN
            ? 'ranged'
            : kind === UnitKind.MISSIONARY
              ? 'missionary'
              : kind === UnitKind.WORKER
                ? 'worker'
                : kind === UnitKind.SCOUT
                  ? 'scout'
                  : null;
    if (role) {
      const suffix = unitGender === 'female' ? 'f' : 'm';
      return { asset: HUMAN_BASE_ASSET_ID, variant: `${modernCulture}_${role}_${suffix}` };
    }
  }
  const postColonial = postColonialCultureForCiv(civ);
  const postColonialEra =
    postColonial === 'realistas' ? era === Era.VICEROYALTY || era === Era.REPUBLIC : era === Era.REPUBLIC;
  if (postColonial && postColonialEra) {
    const role = postColonialFieldRole(kind);
    if (role) {
      const suffix = unitGender === 'female' ? 'f' : 'm';
      const culture =
        postColonial === 'realistas' && realistaHat !== null && realistaHat !== 'morion'
          ? (`realistas_${realistaHat}` as const)
          : postColonial;
      return { asset: HUMAN_BASE_ASSET_ID, variant: `${culture}_${role}_${suffix}` as PostColonialRigVariant };
    }
  }
  if (andeanCulture) {
    const side = rival ? (MISSION_RIVAL_CULTURE[missionId]?.[andeanCulture] ?? andeanCulture) : andeanCulture;
    const choice = andeanRigChoice(side, kind, unitGender);
    if (choice) return choice;
  }
  return null;
}

/** Models that must be ready before a match starts (all participating civs are covered). */
export function modelAssetIdsForMatch(
  period: HistoricalPeriod,
  civs: readonly CivId[],
  missionId = '',
): ModelAssetId[] {
  const era = getPeriod(period).level;
  const kinds = Object.values(UnitKind);
  const ids = new Set<ModelAssetId>();
  for (const civ of civs) {
    // Campaign player civs may use a period outside their CivDef (m7 uses INCA in the Viceroyalty).
    if (civ !== CivId.INCA && !getCiv(civ).periods.includes(period)) continue;
    for (const kind of kinds) {
      const choice = unitModelAsset(kind, era, civ);
      if (choice) ids.add(choice.asset);
    }
  }
  if (civs.includes(CivId.INCA_KILLKE)) ids.add(MANCO_CAPAC_HERO_ASSET_ID);
  // A mission's named heroes with a bespoke rig load only in that mission.
  for (const choice of Object.values(MISSION_HERO_RIGS[missionId] ?? {})) ids.add(choice.asset);
  ids.add('llama');
  return [...ids];
}
