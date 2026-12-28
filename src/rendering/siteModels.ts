import type * as THREE from 'three';
import siteLod1Url from '../assets/sites/caral/caral_site_lod1.glb?url';
import chavinLod1Url from '../assets/sites/chavin/chavin_site_lod1.glb?url';
import mocheLod0Url from '../assets/sites/moche/moche_site_lod0.glb?url';
import mocheLod1Url from '../assets/sites/moche/moche_site_lod1.glb?url';
import wariLod0Url from '../assets/sites/wari/wari_site_lod0.glb?url';
import wariLod1Url from '../assets/sites/wari/wari_site_lod1.glb?url';
import chancaLod0Url from '../assets/sites/chanca/chanca_fortress_lod0.glb?url';
import chancaLod1Url from '../assets/sites/chanca/chanca_fortress_lod1.glb?url';
import chimuLod0Url from '../assets/sites/chimu/chimu_compound_lod0.glb?url';
import chimuLod1Url from '../assets/sites/chimu/chimu_compound_lod1.glb?url';
import colonialLod0Url from '../assets/sites/colonial/colonial_church_lod0.glb?url';
import colonialLod1Url from '../assets/sites/colonial/colonial_church_lod1.glb?url';
import independenceLod0Url from '../assets/sites/independence/independence_chapel_lod0.glb?url';
import independenceLod1Url from '../assets/sites/independence/independence_chapel_lod1.glb?url';
import aricaLod0Url from '../assets/sites/arica/arica_battery_lod0.glb?url';
import aricaLod1Url from '../assets/sites/arica/arica_battery_lod1.glb?url';
import cuscoLod0Url from '../assets/sites/cusco/cusco_inca_lod0.glb?url';
import cuscoLod1Url from '../assets/sites/cusco/cusco_inca_lod1.glb?url';
import { loadStaticGltf } from './StaticModel';
import type { AuthoredSiteId } from '../model/defs/sites';

const SITE_MODEL_URLS: Partial<Record<AuthoredSiteId, { lod0: string; lod1: string }>> = {
  // The release bundle ships LOD1 only: Caral's 3.3 MB LOD0 preview stays in the repo for authoring
  // but would eat the dist budget (28 MB, ADR 0008). `?lod=0` falls back to LOD1 for this site.
  caral_site: { lod0: siteLod1Url, lod1: siteLod1Url },
  // The phased kit draws the visible temple; the source GLB is only the hidden click-proxy fallback.
  chavin_site: { lod0: chavinLod1Url, lod1: chavinLod1Url },
  moche_site: { lod0: mocheLod0Url, lod1: mocheLod1Url },
  wari_site: { lod0: wariLod0Url, lod1: wariLod1Url },
  chanca_site: { lod0: chancaLod0Url, lod1: chancaLod1Url },
  chimu_site: { lod0: chimuLod0Url, lod1: chimuLod1Url },
  colonial_site: { lod0: colonialLod0Url, lod1: colonialLod1Url },
  independence_site: { lod0: independenceLod0Url, lod1: independenceLod1Url },
  arica_site: { lod0: aricaLod0Url, lod1: aricaLod1Url },
  // Real Felipe and Tarapacá keep a registry fallback; their missions set `hideModel` and draw
  // architecture-kit layouts instead.
  real_felipe_site: { lod0: aricaLod0Url, lod1: aricaLod1Url },
  tarapaca_site: { lod0: aricaLod0Url, lod1: aricaLod1Url },
  brena_site: { lod0: independenceLod0Url, lod1: independenceLod1Url },
  cusco_inca_site: { lod0: cuscoLod0Url, lod1: cuscoLod1Url },
  quipaipan_site: { lod0: cuscoLod0Url, lod1: cuscoLod1Url },
  // La Junta del Cusco (1814) reuses the colonial plaza model on its own 256 m transect.
  cusco_junta_site: { lod0: colonialLod0Url, lod1: colonialLod1Url },
  // Lima (1535) reuses the colonial plaza/church on its own coast transect.
  lima_site: { lod0: colonialLod0Url, lod1: colonialLod1Url },
  lima_1821_site: { lod0: colonialLod0Url, lod1: colonialLod1Url },
  miraflores_site: { lod0: colonialLod0Url, lod1: colonialLod1Url },
  // Vilcabamba sets `hideModel` and draws its own low refuge; the Chanca GLB stays as a fallback.
  vilcabamba_site: { lod0: chancaLod0Url, lod1: chancaLod1Url },
};

/** Load the campaign site; LOD1 is the RTS default, `?lod=0` previews the master when the bundle ships it. */
export async function loadSiteModel(id: AuthoredSiteId): Promise<THREE.Group> {
  const params = new URLSearchParams(window.location.search);
  const requested = params.get('lod');
  const level = requested === '0' ? 0 : 1;
  const urls = SITE_MODEL_URLS[id];
  if (!urls) throw new Error(`[site] no model registered for ${id}`);
  const model = await loadStaticGltf(level === 0 ? urls.lod0 : urls.lod1, { draco: true });
  // Caral ships only LOD1 (the 3.3 MB LOD0 is authoring-only), so do not report a master that is not there.
  model.userData.sourceLod = level === 0 && urls.lod0 === urls.lod1 ? 1 : level;
  return model;
}
