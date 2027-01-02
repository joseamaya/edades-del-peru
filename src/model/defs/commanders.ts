import { CivId } from '../../core/types';
import type { PersonGender } from './people';

/** Portraits are stylized medallions; `status` describes the *likeness*, not the role. */
export const PORTRAIT_IDS = [
  'cusi_yupanqui',
  'tupac_yupanqui',
  'minchancaman',
  'cuismancu',
  'chuquimancu',
  'asto_huaraca',
  'tomay_huaraca',
  'chanan_curi_coca',
  'apu_mayta',
  'vicaquirao',
  'inca_viracocha',
  'inca_urco',
  'tupac_amaru',
  'micaela_bastidas',
  'tomasa_tito',
  'diego_cristobal',
  'san_martin',
  'bolivar',
  'sucre',
  'salom',
  'rodil',
  'caceres',
  'buendia',
  'tupac_amaru_i',
  'manco_inca',
  'curi_paucar',
  'grau',
  'bolognesi',
  'atahualpa',
  'huascar',
  'quizquiz',
  'tomay_rima',
  'arampa_yupanqui',
  'tupac_atao',
  'titu_atauchi',
  'huanca_auqui',
  'chalcuchimac',
  'pumacahua',
  'melgar',
  'ramirez_orozco',
  'jose_angulo',
  'picoaga',
  'moscoso',
  'manco_capac',
  'ayar_auca',
  'ayar_cachi',
  'ayar_uchu',
  'mama_huaco',
  'mama_ocllo',
  'mama_ipacura',
  'mama_raua',
  'sinchi_roca',
  'copalimayta',
  'pizarro',
  'quizu_yupanqui',
  'miller',
] as const;

export type PortraitId = (typeof PORTRAIT_IDS)[number];

/** Presentation-only silhouette fields; they do not claim a documented Ayar costume. */
export type HeroWeapon = 'staff' | 'maul' | 'sling' | 'digging' | 'macana' | 'none';
/** `llauto`: the Inca nobles' braided head cord with an upright tuft of feathers at the front. */
export type HeroHeaddress = 'band' | 'feathers' | 'turban' | 'llauto' | 'none';
export type HeroHair = 'loose' | 'bun' | 'braids' | 'topknot';
/** `tocapu`: rows of small framed squares with a motif each, the grid of the Inca nobles' tunics. */
export type HeroPattern = 'plain' | 'stripes' | 'checks' | 'zigzag' | 'tocapu';
/** Extra garment kit layered over the shared hero dress; an abstraction of the sibling's role, not a costume. */
export type HeroGarment = 'stone' | 'stele' | 'huaca' | 'bolas' | 'spindle' | 'basket';

/** Accent used when a hero has none declared (all current Ayar declare one). */
export const DEFAULT_HERO_ACCENT = '#e0b84a';

/**
 * Campaign commanders shown in briefings and dialogue. Portraits are stylized
 * medallions (not attested likenesses): pre-Hispanic figures have no documented
 * face, and pre-Hispanic or early-conquest figures without an attested likeness are `abstraction`.
 */
export interface CommanderDef {
  id: PortraitId;
  name: string;
  /** Player-facing role, e.g. "Inca · Cusco". */
  role: string;
  civ: CivId;
  /** `documented` = an attested likeness exists; `abstraction` = stylized. */
  status: 'documented' | 'abstraction';
  source?: string;
  /** Lead figure: gets a hero ring and the hero card in the HUD. */
  hero?: boolean;
  /**
   * Field commander: gets a battle marker/ring and keeps the unit's ordinary body (modern officers
   * must not wear the Ayar hero attire). Use for tagged protect objectives such as Cáceres.
   */
  fieldCommander?: boolean;
  /** Presentation accent for the nameplate, medallion and hero attire (not a historical colour). */
  accent?: string;
  /**
   * Presentation gender. It picks the shared rig's body/garments and the portrait silhouette; it is not
   * a claim beyond the documented name. A named hero keeps its declared gender instead of the unit-id split.
   */
  gender: PersonGender;
  /** Hero mantle length; the Mamas wear the long cloth, everyone else the short one. `none` leaves the tunic alone. */
  mantle?: 'short' | 'long' | 'none';
  /** Presentation-only silhouette props, chosen so the eight siblings read apart without new bodies. */
  weapon?: HeroWeapon;
  headdress?: HeroHeaddress;
  /** Procedural hair silhouette on the shared head; separate from the headdress. */
  hair?: HeroHair;
  /** A back bundle for the carrier of the party's stores. */
  carryBundle?: boolean;
  /** Woven pattern on the hero cloth; an abstraction of Andean textile motifs, not a specific garment. */
  pattern?: HeroPattern;
  /** Garment kit that gives a hero a silhouette of their own beyond the cloth, mantle and props. */
  garment?: HeroGarment;
  /** Gold ear spools: the orejones, the Inca nobility named for them by the Spanish chroniclers. */
  ears?: boolean;
  /**
   * What hangs from an Inca lord's braid where the mission dresses by rank: the red `fringe` is the reigning Inca's,
   * the yellow-and-red `tassel` that of the men of royal blood (Garcilaso, I, 22-23).
   */
  insignia?: 'fringe' | 'tassel';
  /** Multiplier on the hero's build (Cachi is broader, the Mamas slightly lighter). */
  bulk?: number;
  /** How much taller than his men the hero is drawn (1.16 by default). */
  stature?: number;
  /** Presentation-only portrait silhouette cues; not a claim of a documented uniform. */
  headwear?: 'bicorne' | 'morion' | 'helmet' | 'kepi' | 'hat' | 'headdress' | 'none';
  beard?: boolean;
  uniform?: 'civil' | 'military' | 'cloth';
}

/** Whether a commander gets a field marker: Ayar heroes and modern field commanders. */
export function hasFieldMarker(commander: CommanderDef | undefined): commander is CommanderDef {
  return !!(commander?.hero || commander?.fieldCommander);
}

export const COMMANDERS: Record<PortraitId, CommanderDef> = {
  cusi_yupanqui: {
    gender: 'male',
    id: 'cusi_yupanqui',
    insignia: 'tassel',
    name: 'Cusi Yupanqui',
    role: 'Inca · Cusco',
    civ: CivId.INCA,
    hero: true,
    accent: '#b8402e',
    weapon: 'macana',
    headdress: 'llauto',
    hair: 'loose',
    pattern: 'tocapu',
    ears: true,
    bulk: 1.04,
    status: 'abstraction',
    source: 'docs/historia/campanas/yahuar_pampa.md',
  },
  tupac_yupanqui: {
    gender: 'male',
    id: 'tupac_yupanqui',
    insignia: 'tassel',
    name: 'Túpac Yupanqui',
    role: 'Inca · auqui',
    civ: CivId.INCA,
    hero: true,
    accent: '#3a5fa8',
    weapon: 'macana',
    headdress: 'llauto',
    hair: 'loose',
    pattern: 'tocapu',
    ears: true,
    bulk: 1.04,
    stature: 1.04,
    status: 'abstraction',
    source: 'docs/historia/campanas/chimu_inca.md',
  },
  // Garcilaso calls him «el gran Chimu»; the name Minchancaman is in the anonymous history of Trujillo (Rowe 1948).
  minchancaman: {
    gender: 'male',
    id: 'minchancaman',
    name: 'Minchancaman',
    role: 'Señor de Chimu · Chan Chan',
    civ: CivId.CHIMU,
    hero: true,
    accent: '#c08a2a',
    weapon: 'none',
    headdress: 'feathers',
    hair: 'loose',
    pattern: 'checks',
    mantle: 'long',
    ears: true,
    status: 'abstraction',
    source: 'docs/historia/campanas/chimu_inca.md',
  },
  // The two yunga lords who came with the prince (Garcilaso, Comentarios reales, VI, 32). Their dress is inferred.
  cuismancu: {
    gender: 'male',
    id: 'cuismancu',
    name: 'Cuismancu',
    role: 'Señor de Pachacámac · aliado',
    civ: CivId.INCA,
    hero: true,
    accent: '#a8562a',
    weapon: 'macana',
    headdress: 'feathers',
    hair: 'loose',
    mantle: 'none',
    pattern: 'stripes',
    status: 'abstraction',
    source: 'docs/historia/campanas/chimu_inca.md',
  },
  chuquimancu: {
    gender: 'male',
    id: 'chuquimancu',
    name: 'Chuquimancu',
    role: 'Señor de Runahuánac · aliado',
    civ: CivId.INCA,
    hero: true,
    accent: '#4f7a6a',
    weapon: 'macana',
    headdress: 'turban',
    hair: 'loose',
    mantle: 'none',
    pattern: 'zigzag',
    status: 'abstraction',
    source: 'docs/historia/campanas/chimu_inca.md',
  },
  // Sarmiento (ch. XXVI-XXVIII) and Cieza (Señorío, ch. XLIV-XLV) name the Chanca chiefs Asto Huaraca and
  // Tomay Huaraca, the version where Cusi Yupanqui wins; Garcilaso's Hancohuallu belongs to his own account,
  // where the victor is Prince Viracocha. The former `anccu_hualloc` id was never stored in saves.
  asto_huaraca: {
    gender: 'male',
    id: 'asto_huaraca',
    name: 'Asto Huaraca',
    role: 'Chanca · sinchi de Andahuaylas',
    civ: CivId.CHANCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/yahuar_pampa.md',
  },
  // Sarmiento (chs. XXVII–XXVIII): the other sinchi of the Chanca host; he guards the image and dies at Ichupampa.
  tomay_huaraca: {
    gender: 'male',
    id: 'tomay_huaraca',
    name: 'Tomay Huaraca',
    role: 'Chanca · sinchi de Andahuaylas',
    civ: CivId.CHANCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/yahuar_pampa.md',
  },
  // Sarmiento (ch. XXVII): the woman who fought at Chocos-chacona when the Chancas tried to enter by it. Her dress
  // and weapon here are an abstraction.
  chanan_curi_coca: {
    gender: 'female',
    id: 'chanan_curi_coca',
    name: 'Chañan Curi Coca',
    role: 'Cusco · Chocos-chacona',
    civ: CivId.INCA,
    hero: true,
    accent: '#c8872e',
    mantle: 'long',
    weapon: 'macana',
    headdress: 'band',
    hair: 'braids',
    pattern: 'zigzag',
    status: 'abstraction',
    source: 'docs/historia/campanas/yahuar_pampa.md',
  },
  // Sarmiento (chs. XXVI–XXVII): the two captains who stayed with the prince, and the Inca and the heir who left.
  // Their looks are an abstraction.
  apu_mayta: {
    gender: 'male',
    id: 'apu_mayta',
    insignia: 'tassel',
    name: 'Apu Mayta',
    role: 'Cusco · capitán',
    civ: CivId.INCA,
    hero: true,
    accent: '#3f6f9c',
    weapon: 'macana',
    headdress: 'band',
    hair: 'loose',
    pattern: 'checks',
    ears: true,
    status: 'abstraction',
    source: 'docs/historia/campanas/yahuar_pampa.md',
  },
  vicaquirao: {
    gender: 'male',
    id: 'vicaquirao',
    insignia: 'tassel',
    name: 'Vicaquirao',
    role: 'Cusco · capitán',
    civ: CivId.INCA,
    hero: true,
    accent: '#5b8a4a',
    weapon: 'macana',
    headdress: 'llauto',
    hair: 'loose',
    pattern: 'stripes',
    ears: true,
    status: 'abstraction',
    source: 'docs/historia/campanas/yahuar_pampa.md',
  },
  inca_viracocha: {
    gender: 'male',
    id: 'inca_viracocha',
    insignia: 'fringe',
    name: 'Viracocha Inca',
    role: 'Sapa Inca · deja el Cusco',
    civ: CivId.INCA,
    hero: true,
    accent: '#8a5a9c',
    weapon: 'none',
    headdress: 'llauto',
    hair: 'loose',
    pattern: 'tocapu',
    mantle: 'long',
    ears: true,
    status: 'abstraction',
    source: 'docs/historia/campanas/yahuar_pampa.md',
  },
  inca_urco: {
    gender: 'male',
    id: 'inca_urco',
    insignia: 'tassel',
    name: 'Inca Urco',
    role: 'Heredero de Viracocha',
    civ: CivId.INCA,
    hero: true,
    accent: '#c9853a',
    weapon: 'none',
    headdress: 'llauto',
    hair: 'loose',
    pattern: 'zigzag',
    mantle: 'long',
    ears: true,
    status: 'abstraction',
    source: 'docs/historia/campanas/yahuar_pampa.md',
  },
  tupac_amaru: {
    gender: 'male',
    id: 'tupac_amaru',
    name: 'Túpac Amaru II',
    role: 'Rebelión · Tinta',
    civ: CivId.INCA,
    status: 'documented',
    source: 'docs/historia/campanas/tupac_amaru.md',
  },
  micaela_bastidas: {
    gender: 'female',
    id: 'micaela_bastidas',
    name: 'Micaela Bastidas',
    role: 'Rebelión · intendencia',
    // The 1780 rebellion, like Túpac Amaru II: «Patriotas» is the 1820 faction.
    civ: CivId.INCA,
    // Her own rig in m7; on the shared civilian body, a lliclla in the accent and a montera (`dressCivilCommander`).
    fieldCommander: true,
    uniform: 'civil',
    accent: '#b0306a',
    status: 'documented',
    source: 'docs/historia/campanas/tupac_amaru.md',
  },
  tomasa_tito: {
    gender: 'female',
    id: 'tomasa_tito',
    name: 'Tomasa Tito Condemayta',
    role: 'Rebelión · cacica de Acos',
    civ: CivId.INCA,
    fieldCommander: true,
    uniform: 'civil',
    accent: '#3f6f9c',
    status: 'documented',
    source: 'docs/historia/campanas/tupac_amaru.md',
  },
  diego_cristobal: {
    gender: 'male',
    id: 'diego_cristobal',
    name: 'Diego Cristóbal',
    role: 'Rebelión · primo de Túpac Amaru',
    civ: CivId.INCA,
    fieldCommander: true,
    uniform: 'civil',
    accent: '#7c4a2a',
    status: 'documented',
    source: 'docs/historia/campanas/tupac_amaru.md',
  },
  san_martin: {
    gender: 'male',
    id: 'san_martin',
    name: 'José de San Martín',
    role: 'Patriotas · Protector',
    civ: CivId.PATRIOTAS,
    status: 'documented',
    source: 'docs/historia/campanas/independencia.md',
    // Marked in the field: sabre, plume on the bicorn and a command sash in the accent (`dressFieldCommander`).
    fieldCommander: true,
    accent: '#c8a040',
    headwear: 'bicorne',
    uniform: 'military',
  },
  bolivar: {
    gender: 'male',
    id: 'bolivar',
    name: 'Simón Bolívar',
    role: 'Patriotas · Libertador',
    civ: CivId.PATRIOTAS,
    status: 'documented',
    source: 'docs/historia/campanas/independencia.md',
    headwear: 'bicorne',
    uniform: 'military',
  },
  sucre: {
    gender: 'male',
    id: 'sucre',
    name: 'Antonio José de Sucre',
    role: 'Patriotas · Ayacucho',
    civ: CivId.PATRIOTAS,
    status: 'documented',
    source: 'docs/historia/campanas/independencia.md',
    headwear: 'bicorne',
    uniform: 'military',
  },
  salom: {
    gender: 'male',
    id: 'salom',
    name: 'Bartolomé Salom',
    role: 'Patriotas · Sitio del Callao',
    civ: CivId.PATRIOTAS,
    status: 'documented',
    source: 'docs/historia/campanas/real_felipe.md',
    fieldCommander: true,
    accent: '#c8a040',
    headwear: 'bicorne',
    uniform: 'military',
  },
  rodil: {
    gender: 'male',
    id: 'rodil',
    name: 'José Ramón Rodil',
    role: 'Realistas · Real Felipe',
    civ: CivId.REALISTAS,
    status: 'documented',
    uniform: 'military',
    headwear: 'bicorne',
    source: 'docs/historia/campanas/real_felipe.md',
  },
  caceres: {
    gender: 'male',
    id: 'caceres',
    name: 'Andrés A. Cáceres',
    role: 'Perú · La Breña',
    civ: CivId.REPUBLIC,
    status: 'documented',
    source: 'docs/historia/campanas/brena.md',
    fieldCommander: true,
    accent: '#c8a040',
    headwear: 'kepi',
    beard: true,
    uniform: 'military',
  },
  buendia: {
    gender: 'male',
    id: 'buendia',
    name: 'Juan Buendía',
    role: 'Perú · Tarapacá',
    civ: CivId.REPUBLIC,
    status: 'documented',
    source: 'docs/historia/campanas/tarapaca.md',
    headwear: 'kepi',
    beard: true,
    uniform: 'military',
  },
  tupac_amaru_i: {
    gender: 'male',
    id: 'tupac_amaru_i',
    name: 'Túpac Amaru I',
    role: 'Vilcabamba · último Inca',
    civ: CivId.INCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/vilcabamba.md',
  },
  manco_inca: {
    gender: 'male',
    id: 'manco_inca',
    name: 'Manco Inca',
    role: 'Rebelión · Cusco',
    civ: CivId.INCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/cusco_1536.md',
  },
  curi_paucar: {
    gender: 'male',
    id: 'curi_paucar',
    name: 'Curi Paucar',
    role: 'Vilcabamba · capitán',
    civ: CivId.INCA,
    hero: true,
    accent: '#9a3a6a',
    weapon: 'macana',
    headdress: 'llauto',
    hair: 'loose',
    pattern: 'tocapu',
    bulk: 1.04,
    status: 'abstraction',
    source: 'docs/historia/campanas/vilcabamba.md',
  },
  grau: {
    gender: 'male',
    id: 'grau',
    name: 'Miguel Grau',
    role: 'Perú · Huáscar',
    civ: CivId.REPUBLIC,
    status: 'documented',
    source: 'docs/historia/campanas/guerra_del_pacifico.md',
    headwear: 'bicorne',
    beard: true,
    uniform: 'military',
  },
  bolognesi: {
    gender: 'male',
    id: 'bolognesi',
    name: 'Francisco Bolognesi',
    role: 'Perú · Arica',
    civ: CivId.REPUBLIC,
    status: 'documented',
    source: 'docs/historia/campanas/guerra_del_pacifico.md',
    // The Peruvian army of 1879-1880 wore the kepi (docs/historia/atuendos.md), not a domed helmet.
    headwear: 'kepi',
    beard: true,
    uniform: 'military',
    fieldCommander: true,
    accent: '#c23a32',
  },
  atahualpa: {
    gender: 'male',
    id: 'atahualpa',
    name: 'Atahualpa',
    role: 'Inca · Quito',
    civ: CivId.INCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/guerra_civil_inca.md',
  },
  huascar: {
    gender: 'male',
    id: 'huascar',
    insignia: 'fringe',
    name: 'Huáscar',
    role: 'Inca · Cusco',
    civ: CivId.INCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/guerra_civil_inca.md',
  },
  quizquiz: {
    gender: 'male',
    id: 'quizquiz',
    name: 'Quizquiz',
    role: 'Inca · general de Atahualpa',
    civ: CivId.INCA,
    hero: true,
    accent: '#2f8a5a',
    weapon: 'macana',
    headdress: 'llauto',
    hair: 'loose',
    pattern: 'tocapu',
    ears: true,
    bulk: 1.04,
    status: 'abstraction',
    source: 'docs/historia/campanas/guerra_civil_inca.md',
  },
  // Sarmiento (ch. LXIV-LXV): Chalco Chima and Quiz-quiz led the army from Curahuasi; the ambush in the
  // Cotabambas ravine was Chalco Chima's plan, and he took Huáscar from his litter himself.
  chalcuchimac: {
    gender: 'male',
    id: 'chalcuchimac',
    name: 'Chalcuchímac',
    role: 'Inca · general de Atahualpa',
    civ: CivId.INCA,
    hero: true,
    accent: '#8a6a2f',
    weapon: 'macana',
    headdress: 'llauto',
    hair: 'loose',
    pattern: 'tocapu',
    ears: true,
    bulk: 1.02,
    status: 'abstraction',
    source: 'docs/historia/campanas/guerra_civil_inca.md',
  },
  // Sarmiento (ch. LXIV): a captain of Atahualpa killed by Arampa Yupanqui in a small ravine off Huanacu-pampa.
  tomay_rima: {
    gender: 'male',
    id: 'tomay_rima',
    name: 'Tomay Rima',
    role: 'Inca · capitán de Atahualpa',
    civ: CivId.INCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/guerra_civil_inca.md',
  },
  // Sarmiento (ch. LXIV): Huáscar's captain with the Cunti-suyu, Colla-suyu and Charcas men on the first day.
  arampa_yupanqui: {
    gender: 'male',
    id: 'arampa_yupanqui',
    name: 'Arampa Yupanqui',
    role: 'Inca · capitán de Huáscar',
    civ: CivId.INCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/guerra_civil_inca.md',
  },
  // Sarmiento (ch. LXV): the captain Huáscar sends ahead to the ravine, taken badly wounded.
  tupac_atao: {
    gender: 'male',
    id: 'tupac_atao',
    name: 'Tupac Atao',
    role: 'Inca · capitán de Huáscar',
    civ: CivId.INCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/guerra_civil_inca.md',
  },
  // Sarmiento (chs. LXIV-LXV): Huáscar's captain on the plateau, taken by the bridge.
  titu_atauchi: {
    gender: 'male',
    id: 'titu_atauchi',
    name: 'Titu Atauchi',
    role: 'Inca · capitán de Huáscar',
    civ: CivId.INCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/guerra_civil_inca.md',
  },
  // Sarmiento (ch. LXIV): leads the division Huáscar orders against one of the enemy's flanks.
  huanca_auqui: {
    gender: 'male',
    id: 'huanca_auqui',
    name: 'Huanca Auqui',
    role: 'Inca · capitán de Huáscar',
    civ: CivId.INCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/guerra_civil_inca.md',
  },
  pumacahua: {
    gender: 'male',
    id: 'pumacahua',
    name: 'Mateo García Pumacahua',
    role: 'Junta del Cusco · Chinchero',
    civ: CivId.PATRIOTAS,
    status: 'documented',
    source: 'docs/historia/campanas/junta_cusco.md',
    // Rides as a montonero (poncho and felt hat, `MISSION_HERO_RIGS`); the poncho takes the accent.
    fieldCommander: true,
    accent: '#3a7a5a',
    headwear: 'hat',
    beard: true,
    uniform: 'military',
  },
  melgar: {
    gender: 'male',
    id: 'melgar',
    name: 'Mariano Melgar',
    role: 'Junta del Cusco · auditor de guerra',
    civ: CivId.PATRIOTAS,
    status: 'documented',
    source: 'docs/historia/campanas/junta_cusco.md',
    fieldCommander: true,
    accent: '#8a4ab0',
    headwear: 'bicorne',
    uniform: 'military',
  },
  jose_angulo: {
    gender: 'male',
    id: 'jose_angulo',
    name: 'José Angulo',
    role: 'Junta del Cusco · capitán general',
    civ: CivId.PATRIOTAS,
    status: 'documented',
    source: 'docs/historia/campanas/junta_cusco.md',
    fieldCommander: true,
    accent: '#9a3b2f',
    headwear: 'bicorne',
    uniform: 'military',
  },
  picoaga: {
    gender: 'male',
    id: 'picoaga',
    name: 'Francisco Picoaga',
    role: 'Realistas · mariscal de campo',
    civ: CivId.REALISTAS,
    status: 'documented',
    source: 'docs/historia/campanas/junta_cusco.md',
    headwear: 'bicorne',
    uniform: 'military',
  },
  moscoso: {
    gender: 'male',
    id: 'moscoso',
    name: 'José Gabriel Moscoso',
    role: 'Realistas · intendente de Arequipa',
    civ: CivId.REALISTAS,
    status: 'documented',
    source: 'docs/historia/campanas/junta_cusco.md',
    headwear: 'bicorne',
    uniform: 'military',
  },
  ramirez_orozco: {
    gender: 'male',
    id: 'ramirez_orozco',
    name: 'Juan Ramírez Orozco',
    role: 'Realistas · Alto Perú',
    civ: CivId.REALISTAS,
    status: 'documented',
    source: 'docs/historia/campanas/junta_cusco.md',
    headwear: 'bicorne',
    beard: true,
    uniform: 'military',
  },
  manco_capac: {
    gender: 'male',
    id: 'manco_capac',
    name: 'Ayar Manco',
    role: 'Ayar · jefe de la peregrinación',
    civ: CivId.INCA_KILLKE,
    hero: true,
    accent: '#e0b84a',
    weapon: 'staff',
    headdress: 'band',
    hair: 'loose',
    pattern: 'checks',
    bulk: 1.04,
    status: 'abstraction',
    source: 'docs/historia/campanas/tambotoco.md',
  },
  ayar_auca: {
    gender: 'male',
    id: 'ayar_auca',
    name: 'Ayar Auca',
    role: 'Ayar · nombre del Cusco',
    civ: CivId.INCA_KILLKE,
    hero: true,
    accent: '#4a9a5a',
    weapon: 'sling',
    headdress: 'feathers',
    hair: 'topknot',
    pattern: 'zigzag',
    status: 'abstraction',
    garment: 'stele',
    source: 'docs/historia/campanas/tambotoco.md',
  },
  ayar_cachi: {
    gender: 'male',
    id: 'ayar_cachi',
    name: 'Ayar Cachi',
    role: 'Ayar · emparedado en Tambotoco',
    civ: CivId.INCA_KILLKE,
    hero: true,
    accent: '#c98a3a',
    // Sarmiento (ch. XII): with his sling he brought down hills and opened ravines.
    weapon: 'sling',
    headdress: 'band',
    hair: 'loose',
    pattern: 'stripes',
    garment: 'stone',
    bulk: 1.12,
    status: 'abstraction',
    source: 'docs/historia/campanas/tambotoco.md',
  },
  ayar_uchu: {
    gender: 'male',
    id: 'ayar_uchu',
    name: 'Ayar Uchu',
    role: 'Ayar · piedra de Huanacaure',
    civ: CivId.INCA_KILLKE,
    hero: true,
    accent: '#4a7ab6',
    weapon: 'staff',
    headdress: 'feathers',
    hair: 'loose',
    pattern: 'checks',
    status: 'abstraction',
    garment: 'huaca',
    source: 'docs/historia/campanas/tambotoco.md',
  },
  mama_huaco: {
    gender: 'female',
    id: 'mama_huaco',
    name: 'Mama Huaco',
    role: 'Ayar · hermana de la peregrinación',
    civ: CivId.INCA_KILLKE,
    hero: true,
    accent: '#b64a3a',
    mantle: 'long',
    weapon: 'sling',
    headdress: 'feathers',
    hair: 'topknot',
    pattern: 'stripes',
    status: 'abstraction',
    garment: 'bolas',
    source: 'docs/historia/campanas/tambotoco.md',
  },
  mama_ocllo: {
    gender: 'female',
    id: 'mama_ocllo',
    name: 'Mama Ocllo',
    role: 'Ayar · hermana de la peregrinación',
    civ: CivId.INCA_KILLKE,
    hero: true,
    accent: '#8a5aa8',
    mantle: 'long',
    weapon: 'digging',
    headdress: 'band',
    hair: 'braids',
    pattern: 'zigzag',
    status: 'abstraction',
    garment: 'spindle',
    source: 'docs/historia/campanas/tambotoco.md',
  },
  // Sarmiento (ch. XII–XIII): born at Tampu Quiru on the road and made a warrior at Matahua. He walks with the ayllus.
  sinchi_roca: {
    gender: 'male',
    id: 'sinchi_roca',
    name: 'Sinchi Roca',
    role: 'Hijo de Ayar Manco y Mama Ocllo',
    civ: CivId.INCA_KILLKE,
    accent: '#7fb0c9',
    headdress: 'band',
    hair: 'loose',
    status: 'abstraction',
    source: 'docs/historia/campanas/tambotoco.md',
  },
  // Sarmiento (ch. XIII): the sinchi the valley's people called to face the Ayar; taken alive, he left the valley.
  copalimayta: {
    gender: 'male',
    id: 'copalimayta',
    name: 'Copalimayta',
    role: 'Sinchi de los sauaseray',
    civ: CivId.AYLLUS,
    accent: '#c0563a',
    headdress: 'feathers',
    hair: 'topknot',
    pattern: 'zigzag',
    status: 'abstraction',
    source: 'docs/historia/campanas/tambotoco.md',
  },
  mama_ipacura: {
    gender: 'female',
    id: 'mama_ipacura',
    name: 'Mama Ipacura',
    role: 'Ayar · hermana de la peregrinación',
    civ: CivId.INCA_KILLKE,
    hero: true,
    accent: '#3a9a9a',
    mantle: 'long',
    weapon: 'digging',
    headdress: 'turban',
    hair: 'bun',
    carryBundle: true,
    pattern: 'checks',
    status: 'abstraction',
    garment: 'basket',
    source: 'docs/historia/campanas/tambotoco.md',
  },
  mama_raua: {
    gender: 'female',
    id: 'mama_raua',
    name: 'Mama Raua',
    role: 'Ayar · hermana de la peregrinación',
    civ: CivId.INCA_KILLKE,
    hero: true,
    accent: '#c86a2a',
    mantle: 'long',
    weapon: 'digging',
    headdress: 'band',
    hair: 'loose',
    pattern: 'stripes',
    status: 'abstraction',
    source: 'docs/historia/campanas/tambotoco.md',
  },
  pizarro: {
    gender: 'male',
    id: 'pizarro',
    name: 'Francisco Pizarro',
    role: 'Hueste indiana · Ciudad de los Reyes',
    civ: CivId.HUESTE_INDIANA,
    status: 'documented',
    source: 'docs/historia/campanas/lima.md',
    // Mounted: the marker, a plume on the morion and a cape in the accent mark him (`dressMountedCommander`).
    fieldCommander: true,
    accent: '#a8302a',
    headwear: 'morion',
    beard: true,
    uniform: 'military',
  },
  miller: {
    gender: 'male',
    id: 'miller',
    name: 'Guillermo Miller',
    role: 'Patriotas · caballería',
    civ: CivId.PATRIOTAS,
    status: 'documented',
    source: 'docs/historia/campanas/independencia.md',
    // Mounted: cape and plume in the accent (`dressMountedCommander`).
    fieldCommander: true,
    accent: '#c23a32',
    headwear: 'bicorne',
    uniform: 'military',
  },
  quizu_yupanqui: {
    gender: 'male',
    id: 'quizu_yupanqui',
    name: 'Quizu Yupanqui',
    role: 'Inca · general del cerco',
    civ: CivId.INCA,
    status: 'abstraction',
    source: 'docs/historia/campanas/lima.md',
  },
};

/** Normalize a speaker label ("Miguel Grau", "TUPÁC AMARU II") for lookup. */
export function normalizeCommanderName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const BY_NAME = new Map<string, CommanderDef>();
for (const c of Object.values(COMMANDERS)) BY_NAME.set(normalizeCommanderName(c.name), c);

const BY_ID = new Map<string, CommanderDef>(Object.values(COMMANDERS).map((c) => [c.id, c]));

/**
 * Short forms a dialogue line may use (`Cáceres: —…`). Explicit rather than a last-word index: several
 * commanders share a surname (Manco, Amaru, Yupanqui), so a generic index would attribute the line to
 * the wrong portrait. Only the short forms the missions actually write belong here; a line may also use
 * the portrait id or the full name.
 */
const SPEAKER_ALIASES: Record<string, PortraitId> = {
  pizarro: 'pizarro',
  caceres: 'caceres',
  pumacahua: 'pumacahua',
  'san martin': 'san_martin',
  salom: 'salom',
  rodil: 'rodil',
};

/**
 * Resolve a dialogue speaker: mission authoring may use the id (`bolognesi`), the full display name or a
 * documented short form (`Cáceres`). Accent and case insensitive.
 */
export function commanderFor(name: string): CommanderDef | undefined {
  const raw = name.trim();
  const byId = BY_ID.get(raw);
  if (byId) return byId;
  const key = normalizeCommanderName(raw);
  return BY_NAME.get(key) ?? (SPEAKER_ALIASES[key] ? BY_ID.get(SPEAKER_ALIASES[key]) : undefined);
}
/**
 * Resolve a commander by id. A unit's mission tag uses the same id, so a named
 * character can be labelled in the world and in the selection panel.
 */
export function commanderById(id: string | undefined): CommanderDef | undefined {
  return id ? BY_ID.get(id) : undefined;
}

/**
 * Name of one entity: a tagged named character keeps their name instead of the generic unit kind.
 */
export function namedEntityName(tag: string | undefined, fallback: string): string {
  return commanderById(tag)?.name ?? fallback;
}

/** Nameplate / HUD title for a commander; heroes carry the star. */
export function commanderLabel(commander: CommanderDef): string {
  return commander.hero ? `★ ${commander.name}` : commander.name;
}

const NAME_PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'van', 'von']);

/**
 * Compact field/HUD name for a chip: the last meaningful word. «Ayar Manco» → «Manco», «Mama Ocllo» →
 * «Ocllo», «Túpac Amaru II» → «Amaru», «José de San Martín» → «Martín». The full name stays in the tooltip.
 */
export function commanderShortName(commander: CommanderDef): string {
  const words = commander.name
    .split(/\s+/)
    .filter((word) => word && !NAME_PARTICLES.has(word.toLowerCase()) && !/^[IVX]+$/.test(word));
  return words[words.length - 1] ?? commander.name;
}

/** Accent used by markers, chips and attire; the single fallback for every presentation surface. */
export function commanderAccent(commander: CommanderDef): string {
  return commander.accent ?? DEFAULT_HERO_ACCENT;
}
