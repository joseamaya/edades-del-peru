/**
 * Menu art. It mixes in-engine captures (mostly the cinema-intro stills of scripts/capture_cinema.mjs,
 * kept current with the architecture kits) with approved Blender renders; neither is a historical
 * photograph nor a reconstruction claim. Provenance: public/media/menu/PROVENANCE.md,
 * src/art/manifest.json and PROVENANCE.md (the Caral captures).
 */
import type { CampaignId } from '../campaign/defs/campaigns';
import { publicAsset } from '../util/publicAsset';

export const MENU_BACKDROP = publicAsset('media/menu/caral-dawn.webp');

/**
 * The title gate's backdrop: one low, dusk-lit frame of the trailer per age, crossfading in
 * order. `caption` keys the scene's name in the strings (`hud.menu.gallery.*`).
 */
export const MENU_GALLERY: readonly {
  image: string;
  caption: 'caral' | 'moche' | 'yahuar' | 'tupac' | 'junin' | 'brena';
}[] = [
  { image: publicAsset('media/menu/era-caral.webp'), caption: 'caral' },
  { image: publicAsset('media/menu/era-moche.webp'), caption: 'moche' },
  { image: publicAsset('media/menu/era-yahuar.webp'), caption: 'yahuar' },
  { image: publicAsset('media/menu/era-tupac.webp'), caption: 'tupac' },
  { image: publicAsset('media/menu/era-junin.webp'), caption: 'junin' },
  { image: publicAsset('media/menu/era-brena.webp'), caption: 'brena' },
];

export const CAMPAIGN_ART: Partial<Record<CampaignId, string>> = {
  preinca: publicAsset('media/caral/cine-aspero.webp'),
  inca: publicAsset('media/cusco-inca/cine-cusco.webp'),
  virreinato: publicAsset('media/cusco-1536/cine-ciudad.webp'),
  independencia: publicAsset('media/lima-1821/cine-lima.webp'),
  republica: publicAsset('media/real-felipe/cine-bastion.webp'),
};

/**
 * Missions rebuilt since their briefing render was approved: the render shows a scene the mission no longer has,
 * so the briefing uses the in-engine still (`MISSION_ART`) until a new one is approved.
 */
export const OUTDATED_INTRO_RENDERS: ReadonlySet<string> = new Set(['m5_yahuar_pampa', 'm_tambotoco']);

export const MISSION_ART: Partial<Record<string, string>> = {
  m1_caral: publicAsset('media/caral/intro-aspero.webp'),
  m2_chavin: publicAsset('media/generated/campaigns/la-senda-del-sol/m2_chavin/intro.webp'),
  m3_moche_recuay: publicAsset('media/moche/cine-plaza.webp'),
  m4_wari: publicAsset('media/wari/cine-complejo.webp'),
  m5_yahuar_pampa: publicAsset('media/chanca/cine-defensa.webp'),
  m6_chimu_inca: publicAsset('media/chimu/cine-costa.webp'),
  m6b_guerra_civil: publicAsset('media/cusco-inca/cine-cusco.webp'),
  m8_independencia: publicAsset('media/independencia/cine-ayacucho.webp'),
  m_junta_cusco: publicAsset('media/junta/cine-cusco.webp'),
  m_lima_1821: publicAsset('media/lima-1821/intro-plaza.webp'),
  m_real_felipe: publicAsset('media/real-felipe/intro-bastion.webp'),
  m_tambotoco: publicAsset('media/tambotoco/cine-cueva.webp'),
  m_lima: publicAsset('media/generated/campaigns/virreinato/m_lima/intro.webp'),
  m7_tupac_amaru: publicAsset('media/cusco/cine-rebelion.webp'),
  m_cusco_1536: publicAsset('media/cusco-1536/intro-ciudad.webp'),
  m_vilcabamba: publicAsset('media/vilcabamba/intro-pucara.webp'),
  m9_guerra_pacifico: publicAsset('media/generated/campaigns/republica/m9_guerra_pacifico/intro.webp'),
  m_tarapaca: publicAsset('media/tarapaca/intro-quebrada.webp'),
  m_miraflores: publicAsset('media/miraflores/cine-linea.webp'),
  m_brena: publicAsset('media/brena/cine-mantaro.webp'),
};
