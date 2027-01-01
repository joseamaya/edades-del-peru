import { CARAL_WORKER_SHADOW_SKIP_MESHES, type ModelAssetId, type RigClipState } from '../model/defs/modelAssets';

/**
 * Local model files bundled by Vite. `?url` keeps them as separate assets
 * (hashed in production) instead of inlining them into the JS chunk. The
 * list is explicit so the 1.9 MB demo mannequin stays out of the production bundle.
 */
import llamaUrl from '../assets/models/llama.glb?url';
import alpacaUrl from '../assets/models/alpaca.glb?url';
import vicunaUrl from '../assets/models/vicuna.glb?url';
import condorUrl from '../assets/models/condor.glb?url';
import pelicanUrl from '../assets/models/pelican.glb?url';
import deerUrl from '../assets/models/deer.glb?url';
import humanBaseUrl from '../assets/models/human_base.glb?url';
import tambotocoHeroUrl from '../assets/models/manco_capac_hero.glb?url';
import tupacHeroUrl from '../assets/models/tupac_amaru_hero.glb?url';
import mancoHeroUrl from '../assets/models/manco_inca_hero.glb?url';
import mamaHuacoHeroUrl from '../assets/models/mama_huaco_hero.glb?url';
import mamaOclloHeroUrl from '../assets/models/mama_ocllo_hero.glb?url';
import mamaIpacuraHeroUrl from '../assets/models/mama_ipacura_hero.glb?url';
import mamaRauaHeroUrl from '../assets/models/mama_raua_hero.glb?url';
import ayarCachiHeroUrl from '../assets/models/ayar_cachi_hero.glb?url';
import ayarUchuHeroUrl from '../assets/models/ayar_uchu_hero.glb?url';
import ayarAucaHeroUrl from '../assets/models/ayar_auca_hero.glb?url';
import cusiYupanquiHeroUrl from '../assets/models/cusi_yupanqui_hero.glb?url';
import tupacYupanquiHeroUrl from '../assets/models/tupac_yupanqui_hero.glb?url';
import quizquizHeroUrl from '../assets/models/quizquiz_hero.glb?url';
import micaelaBastidasHeroUrl from '../assets/models/micaela_bastidas_hero.glb?url';
import curiPaucarHeroUrl from '../assets/models/curi_paucar_hero.glb?url';
import chalcuchimacHeroUrl from '../assets/models/chalcuchimac_hero.glb?url';
import tupacAmaruIHeroUrl from '../assets/models/tupac_amaru_i_hero.glb?url';
import huascarHeroUrl from '../assets/models/huascar_hero.glb?url';
import caceresHeroUrl from '../assets/models/caceres_hero.glb?url';
import bolognesiHeroUrl from '../assets/models/bolognesi_hero.glb?url';
import sanMartinHeroUrl from '../assets/models/san_martin_hero.glb?url';
import melgarHeroUrl from '../assets/models/melgar_hero.glb?url';
import mountedHorseUrl from '../assets/models/mounted_rig.glb?url';
import siegeRigUrl from '../assets/models/siege_rig.glb?url';
import vehicleRigUrl from '../assets/models/vehicle_rig.glb?url';

export interface ModelAssetDefinition {
  readonly url: string;
  /** Multiplier applied to the model's metres so it matches the stylised game scale. */
  readonly scale: number;
  /** Extra yaw (radians) for models whose forward axis is not the game's +Z. */
  readonly yawOffset: number;
  /** Gameplay state -> clip name in the GLB. `idle` is required. */
  readonly clips: Partial<Record<RigClipState, string>>;
  /** World units/s the walk/trot clip was authored for; defaults to the shared 1.4. */
  readonly walkReferenceSpeed?: number;
  /** World units/s the run/gallop clip was authored for; defaults to the walk reference. */
  readonly runReferenceSpeed?: number;
  /** Speed at which a rig with a `run` clip gallops; defaults to the shared threshold. */
  readonly runSpeedThreshold?: number;
  /**
   * An attack/attack_move order plays the `run` clip at any pace (a mount's charge gallop). Foot rigs leave
   * it unset: a man charging at a march pace walks, since the jog slowed to his speed floats between strides.
   */
  readonly chargeRuns?: boolean;
  /** Optional one-shot clip used by `RigInstance.playDeath`. */
  readonly deathClip?: string;
  /** Optional one-shot hit reaction, played as a presentation overlay. */
  readonly hitClip?: string;
  /** Ground the bind-pose feet at y=0 (units and terrestrial fauna). */
  readonly ground: boolean;
  /** Extra world-space lift after grounding (avoids clip-driven foot penetration). */
  readonly groundClearance?: number;
  /** Merge flat-coloured skinned primitives into one mesh/material (draw-call budget). */
  readonly consolidate?: boolean;
  /** Tiny meshes that skip the shadow pass (they cast no readable shadow). */
  readonly shadowSkipMeshes?: readonly string[];
}

const LLAMA_URL = llamaUrl;
const ALPACA_URL = alpacaUrl;
const VICUNA_URL = vicunaUrl;
const CONDOR_URL = condorUrl;
const PELICAN_URL = pelicanUrl;
const DEER_URL = deerUrl;
const CARAL_WORKER_URL = humanBaseUrl;
const MOUNTED_RIG_URL = mountedHorseUrl;
const SIEGE_RIG_URL = siegeRigUrl;
const VEHICLE_RIG_URL = vehicleRigUrl;

/** Shared clip set and grounding for the mounted, siege and vehicle platform rigs. */
const PLATFORM_RIG: Omit<ModelAssetDefinition, 'url'> = {
  scale: 1,
  yawOffset: Math.PI,
  ground: true,
  groundClearance: 0.02,
  deathClip: 'Death',
  clips: {
    idle: 'Idle_Loop',
    walk: 'Walk_Loop',
    walk_carry: 'Walk_Loop',
    attack: 'Attack',
  },
};

/**
 * The mannequin is the pipeline's validation fixture (Quaternius Universal
 * Animation Library, CC0). It is not imported into the production bundle; the
 * model tests load it from disk and `?rig=1` previews the shipped worker.
 */
export const MODEL_ASSET_DEFS: Record<ModelAssetId, ModelAssetDefinition> = {
  ual_mannequin: {
    url: '',
    scale: 0.78,
    yawOffset: 0,
    ground: true,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      gather: 'Fixing_Kneeling',
      build: 'Fixing_Kneeling',
      attack: 'Sword_Attack',
    },
    hitClip: 'Hit_Chest',
  },
  /**
   * Caral worker/scout: Quaternius Universal Base Characters body/hair (CC0)
   * with project-authored cotton garments and clips from UAL1/UAL2. The
   * generated GLB is built by `scripts/build_human_base.mjs`.
   */
  human_base: {
    url: CARAL_WORKER_URL,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    // Stylized jog reference for the UAL clip; scouts and charging infantry run above the shared 3.8
    // threshold, and a 3.0 m/s reference keeps the playback rate near 1.5–1.8 instead of the 2.2 clamp.
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    // Farm_Harvest reads as the digging-stick harvest; the asset has no
    // construction clip, so Push_Loop is the explicit pushing/placing
    // abstraction for building (the Andean worker variants swing their
    // hammerstone with TreeChopping_Loop instead). TreeChopping_Loop is the
    // Caral worker's attack and, through the Andean worker variants only, the
    // axe/hammerstone swing (`chop`).
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Carry_Loop',
      run: 'Jog_Fwd_Loop',
      gather: 'Farm_Harvest',
      build: 'Push_Loop',
      attack: 'Punch_Jab',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Ayar Manco hero for m_tambotoco: the shared body, skeleton and clips with a plain checkered uncu, a
   * woven band and loose hair, built by `scripts/blender/hero_sheet/` from
   * `scripts/blender/heroes/manco_capac.json`. The Killke dress is a presentation reconstruction
   * (docs/historia/atuendos.md); the face is a representation, not a portrait.
   */
  manco_capac_hero: {
    url: tambotocoHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Túpac Amaru II hero for m7: the shared body, skeleton and clips with a late-colonial outfit
   * built by `scripts/blender/hero_sheet/` (docs/art/heroes-from-sheet.md). The garments are a presentation
   * reconstruction from a reference sheet: the 1780 rebels' dress is not documented
   * (docs/historia/atuendos.md), and the face is a representation, not a portrait.
   */
  tupac_amaru_hero: {
    url: tupacHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Manco Inca hero for m_cusco_1536: the shared body, skeleton and clips with the Sapa Inca's uncu
   * (checkerboard with red V yoke), llawt'u with maskapaycha and gold ear spools, built by
   * `scripts/blender/hero_sheet/` from `scripts/blender/heroes/manco_inca.json`. Garments follow
   * docs/historia/atuendos.md (Inca); the face is a representation, not a portrait.
   */
  manco_inca_hero: {
    url: mancoHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Mama Huaco for m_tambotoco: the heroine base (shared skeleton and clips) with a striped or zigzag anacu, a
   * short lliclla and a woven band, built by `scripts/blender/hero_sheet/` from
   * `scripts/blender/heroes/mama_huaco.json`. The Killke women's dress is a presentation reconstruction
   * (docs/historia/atuendos.md); the face is a representation, not a portrait.
   */
  mama_huaco_hero: {
    url: mamaHuacoHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Mama Ocllo for m_tambotoco: the heroine base (shared skeleton and clips) with a striped or zigzag anacu, a
   * short lliclla and a woven band, built by `scripts/blender/hero_sheet/` from
   * `scripts/blender/heroes/mama_ocllo.json`. The Killke women's dress is a presentation reconstruction
   * (docs/historia/atuendos.md); the face is a representation, not a portrait.
   */
  mama_ocllo_hero: {
    url: mamaOclloHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Mama Ipacura for m_tambotoco: the heroine base (shared skeleton and clips) with her checked anacu, turban and low bun,
   * built by `scripts/blender/hero_sheet/` from `scripts/blender/heroes/mama_ipacura.json`. The Killke women's dress is a
   * presentation reconstruction (docs/historia/atuendos.md); the face is a representation, not a portrait.
   */
  mama_ipacura_hero: {
    url: mamaIpacuraHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Mama Raua for m_tambotoco: the heroine base (shared skeleton and clips) with her striped anacu, woven band and long loose hair,
   * built by `scripts/blender/hero_sheet/` from `scripts/blender/heroes/mama_raua.json`. The Killke women's dress is a
   * presentation reconstruction (docs/historia/atuendos.md); the face is a representation, not a portrait.
   */
  mama_raua_hero: {
    url: mamaRauaHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Ayar Cachi for m_tambotoco: the hero base (shared skeleton and clips) with his plain uncu and woven band,
   * built by `scripts/blender/hero_sheet/` from `scripts/blender/heroes/ayar_cachi.json`. The Killke dress is a
   * presentation reconstruction (docs/historia/atuendos.md); the face is a representation, not a portrait.
   */
  ayar_cachi_hero: {
    url: ayarCachiHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Ayar Uchu for m_tambotoco: the hero base (shared skeleton and clips) with his plain uncu and woven band,
   * built by `scripts/blender/hero_sheet/` from `scripts/blender/heroes/ayar_uchu.json`. The Killke dress is a
   * presentation reconstruction (docs/historia/atuendos.md); the face is a representation, not a portrait.
   */
  ayar_uchu_hero: {
    url: ayarUchuHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Ayar Auca for m_tambotoco: the hero base (shared skeleton and clips) with his plain uncu and woven band,
   * built by `scripts/blender/hero_sheet/` from `scripts/blender/heroes/ayar_auca.json`. The Killke dress is a
   * presentation reconstruction (docs/historia/atuendos.md); the face is a representation, not a portrait.
   */
  ayar_auca_hero: {
    url: ayarAucaHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Cusi Yupanqui for m5_yahuar_pampa: the hero base (shared skeleton and clips) in a noble's uncu with its tocapu band, a
   * brick-red mantle knotted at the breast, llautu and gold ear discs, built by `scripts/blender/hero_sheet/` from
   * `scripts/blender/heroes/cusi_yupanqui.json`. The dress follows docs/historia/atuendos.md; the drawing of the tocapus, the
   * mantle's colour and the face are the game's.
   */
  cusi_yupanqui_hero: {
    url: cusiYupanquiHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Túpac Yupanqui for m6_chimu_inca: the hero base (shared skeleton and clips) in a noble's uncu with its tocapu band, a
   * blue mantle knotted at the breast, llautu and gold ear discs, built by `scripts/blender/hero_sheet/` from
   * `scripts/blender/heroes/tupac_yupanqui.json`. The dress follows docs/historia/atuendos.md; the drawing of the tocapus, the
   * mantle's colour and the face are the game's.
   */
  tupac_yupanqui_hero: {
    url: tupacYupanquiHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Quizquiz for m6b_guerra_civil: the hero base (shared skeleton and clips) in a noble's uncu with its tocapu band, a
   * green mantle knotted at the breast, llautu and gold ear discs, built by `scripts/blender/hero_sheet/` from
   * `scripts/blender/heroes/quizquiz.json`. The dress follows docs/historia/atuendos.md; the drawing of the tocapus, the
   * mantle's colour and the face are the game's.
   */
  quizquiz_hero: {
    url: quizquizHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Micaela Bastidas for m7_tupac_amaru: the heroine base (shared skeleton and clips) in a dark woollen skirt, a cream
   * blouse, a woven chumpi and a lliclla pinned with a tupu, built from `scripts/blender/heroes/micaela_bastidas.json`.
   * No portrait of her from life is known: the face, the colours and the exact garments are the game's.
   */
  micaela_bastidas_hero: {
    url: micaelaBastidasHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Curi Paucar for m_vilcabamba: the hero base in a checkered uncu with a faded red yoke, a plaited llautu and gold ear
   * discs, built from `scripts/blender/heroes/curi_paucar.json`. The face, the hair and the colours are the game's.
   */
  curi_paucar_hero: {
    url: curiPaucarHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Chalcuchímac for m6b_guerra_civil: the hero base in a cream uncu with a woven band of tocapus, an ochre mantle, a
   * plaited llautu and gold ear discs, built from `scripts/blender/heroes/chalcuchimac.json`. The face, the greying hair,
   * the colours and the tocapus are the game's.
   */
  chalcuchimac_hero: {
    url: chalcuchimacHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Túpac Amaru I for m_vilcabamba: the hero base in the crimson velvet tunic and mantle, the fringed crown and the shoes
   * of coloured wool that Baltasar de Ocampo describes, built from `scripts/blender/heroes/tupac_amaru_i.json`. The face,
   * the hair, the cut of the garments and the ear discs are the game's.
   */
  tupac_amaru_i_hero: {
    url: tupacAmaruIHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Huáscar for m6b_guerra_civil: the hero base in the light blue mantle, the blue and green tunic with three rows of
   * tocapus, the royal fringe and the four ties on the legs that Guaman Poma gives him, built from
   * `scripts/blender/heroes/huascar.json`. The face, the hair, the tocapus and the llautu's colours are the game's.
   */
  huascar_hero: {
    url: huascarHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Cáceres for m_tarapaca, m_miraflores and m_brena: the hero base in a dark blue coat with two rows of buttons, red
   * collar, cuffs and trousers and high boots, after the oil by Nicolás Palas (1894) and his photograph in uniform. Built from
   * `scripts/blender/heroes/caceres.json`. Bareheaded; the shoulder boards and the boots are the game's.
   */
  caceres_hero: {
    url: caceresHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Bolognesi for m_tarapaca and m9_guerra_pacifico: the hero base in the dark blue coat of nine gilt buttons and pointed
   * red cuffs kept in his house museum, red trousers and high boots. Built from `scripts/blender/heroes/bolognesi.json`.
   * Bareheaded; the shoulder boards and the boots are the game's.
   */
  bolognesi_hero: {
    url: bolognesiHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * San Martín for m_lima_1821: the hero base in an embroidered blue coat with epaulettes, a light blue and white sash,
   * white breeches and boots. Built from `scripts/blender/heroes/san_martin.json`. The long skirt and the sash are the
   * game's.
   */
  san_martin_hero: {
    url: sanMartinHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Melgar for m_junta_cusco: the hero base in a civilian's blue coat, white waistcoat and neckcloth, after his known
   * portrait. Built from `scripts/blender/heroes/melgar.json`. Everything below the chest is the game's.
   */
  melgar_hero: {
    url: melgarHeroUrl,
    scale: 1,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.01,
    runReferenceSpeed: 3,
    shadowSkipMeshes: CARAL_WORKER_SHADOW_SKIP_MESHES,
    clips: {
      idle: 'Idle_Loop',
      walk: 'Walk_Loop',
      walk_carry: 'Walk_Loop',
      run: 'Jog_Fwd_Loop',
      attack: 'Sword_Regular_A',
    },
    deathClip: 'Death01',
    hitClip: 'Hit_Chest',
  },
  /**
   * Cavalry mount: Quaternius' CC0 «Horse» (Ultimate Animated Animal Pack), slimmed by
   * `scripts/build_mounted_rig.mjs`. The rider is the shared infantry body, seated by `dressMounted`.
   * `scale` brings the withers to ~1.6 m against the 1.86 m person (art direction §4.1).
   */
  mounted_rig: {
    url: MOUNTED_RIG_URL,
    scale: 0.46,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.02,
    deathClip: 'Death',
    clips: { idle: 'Idle', walk: 'Walk', walk_carry: 'Walk', run: 'Gallop', attack: 'Attack_Headbutt' },
    // Walk is a working trot and Gallop a full gallop; their cadence follows the unit speed. Heavy cavalry
    // (3.6) trots; hussars and default-scale matches gallop, and an attack/attack_move order charges.
    walkReferenceSpeed: 2.4,
    runReferenceSpeed: 4.2,
    runSpeedThreshold: 3.8,
    chargeRuns: true,
  },
  /**
   * Project-authored siege crew and vehicles. The source is
   * `art-src/blender/scenes/siege_rig.blend`, built by
   * `scripts/blender/build_siege_rig.py`.
   */
  siege_rig: {
    url: SIEGE_RIG_URL,
    ...PLATFORM_RIG,
  },
  /**
   * Project-authored contemporary vehicles (motorcycle, AA, rocket truck).
   * The source is `art-src/blender/scenes/vehicle_rig.blend`, built by
   * `scripts/blender/build_vehicle_rig.py`.
   */
  vehicle_rig: {
    url: VEHICLE_RIG_URL,
    ...PLATFORM_RIG,
  },
  /**
   * Project llama (`scripts/blender/build_llama.py`): the camelid of the caravan and the Andean herds,
   * replacing the CC0 alpaca stand-in. The raw model is ~4.6 m tall, so `scale` normalises it to ~1.75 m
   * at the ears (real llamas are 1.7-1.8 m at the head).
   */
  llama: {
    url: LLAMA_URL,
    scale: 0.38,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.02,
    consolidate: true,
    clips: {
      idle: 'Idle',
      walk: 'Walk',
      eat: 'Eating',
    },
  },
  /**
   * Project alpaca (`scripts/blender/build_alpaca.py`): the short, woolly highland camelid, the llama's
   * companion in the puna herds (`docs/historia/comercio.md`). Raw model ~3.4 m at the ears, so `scale`
   * normalises it to the game's ~1.35 m alpaca; the proportions are a stylised abstraction.
   */
  alpaca: {
    url: ALPACA_URL,
    scale: 0.4,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.02,
    consolidate: true,
    clips: {
      idle: 'Idle',
      walk: 'Walk',
      eat: 'Eating',
    },
  },
  /**
   * Project vicuña (`scripts/blender/build_vicuna.py`): the slender puna camelid. The raw model is ~3.7 m
   * at the ears, so `scale` normalises it to the game's ~1.5 m vicuña; the proportions are a stylised
   * abstraction, not a breed measurement.
   */
  vicuna: {
    url: VICUNA_URL,
    scale: 0.4,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.02,
    consolidate: true,
    clips: {
      idle: 'Idle',
      walk: 'Walk',
      eat: 'Eating',
    },
  },
  /**
   * Project condor (`scripts/blender/build_condor.py`): the Andean flier. A ~3.2 m wingspan after `scale`;
   * it never lands, so the model is not grounded and its `idle` is the soaring loop.
   */
  condor: {
    url: CONDOR_URL,
    scale: 0.95,
    yawOffset: 0,
    ground: false,
    consolidate: true,
    clips: {
      idle: 'Soar',
      flap: 'Flap',
    },
  },
  /**
   * Project pelican (`scripts/blender/build_pelican.py`): the coastal flier. A ~2.45 m wingspan after `scale`;
   * like the condor it never lands, so it is not grounded and its `idle` is the soaring loop.
   */
  pelican: {
    url: PELICAN_URL,
    scale: 0.82,
    yawOffset: 0,
    ground: false,
    consolidate: true,
    clips: {
      idle: 'Soar',
      flap: 'Flap',
    },
  },
  /**
   * Project deer (`scripts/blender/build_deer.py`): the coast/jungle hunt animal. A white-tailed deer with a
   * pale belly and rump, dark legs and a two-pronged antler rack; grounded on its hooves.
   */
  deer: {
    url: DEER_URL,
    scale: 0.95,
    yawOffset: 0,
    ground: true,
    groundClearance: 0.02,
    consolidate: true,
    clips: {
      idle: 'Idle',
      walk: 'Walk',
      eat: 'Eating',
    },
  },
};
