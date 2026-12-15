import { BuildingKind } from '../../core/types';

export interface BuildingCardDef {
  building: BuildingKind;
  missionId: string;
  name: string;
  role: string;
  summary: string;
  confidence: string;
  citation: string;
  sources: string[];
}

const MISSION_ECONOMY_CARDS: BuildingCardDef[] = [
  {
    building: BuildingKind.FARM,
    missionId: 'm1_caral',
    name: 'Chacra · campo de cultivo del valle',
    role: 'Producción de alimentos',
    summary:
      'La chacra representa los campos irrigados del valle de Supe: algodón, mates, zapallos y frijoles. La humedad del suelo y el canal comunal elevan su reserva de alimentos. «Chacra» es la palabra de origen quechua que hoy se usa en el Perú; no es un término atestiguado en Caral. En Caral los campos estaban en el fondo irrigado del valle, no en terrazas de altura. En el período tardío, una hilera siembra algo de maíz: el dossier lo registra solo para esa fase y en poca cantidad.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Caral · Zona Arqueológica Caral',
    sources: ['docs/historia/campanas/caral.md', 'docs/historia/civilizaciones/caral.md'],
  },
  {
    building: BuildingKind.MILL,
    missionId: 'm1_caral',
    name: 'Depósito comunal',
    role: 'Almacenamiento de excedentes',
    summary:
      'El depósito comunal guarda el excedente de la comunidad. Los obreros entregan aquí la comida recolectada. Es una abstracción jugable: el término histórico no está atestiguado en Caral.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Caral · Zona Arqueológica Caral',
    sources: ['docs/historia/campanas/caral.md', 'docs/historia/civilizaciones/caral.md'],
  },
  {
    building: BuildingKind.FARM,
    missionId: 'm2_chavin',
    name: 'Andén · campo del valle altoandino',
    role: 'Producción agrícola',
    summary:
      'El andén representa los campos de cultivo acondicionados en las laderas y el valle altoandino. Los muros de contención de piedra ganan terreno a la pendiente; la humedad y la cercanía al río elevan el rendimiento. Es una abstracción jugable de la agricultura documentada en la región.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Chavín · UNESCO 330',
    sources: ['docs/historia/campanas/chavin.md', 'docs/historia/civilizaciones/chavin.md'],
  },
  {
    building: BuildingKind.MILL,
    missionId: 'm2_chavin',
    name: 'Depósito comunal y de obra',
    role: 'Almacenamiento',
    summary:
      'El Depósito guarda alimentos, madera y piedra para los turnos de obra y para sostener a los visitantes. En Chavín no se ha documentado un almacén: es una abstracción jugable. Su forma, un cuarto de piedra de campo con techo de paja y una ramada, sigue las viviendas excavadas en la periferia del centro (Wacheqsa, La Banda), no el templo.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Chavín · UNESCO 330',
    sources: ['docs/historia/campanas/chavin.md', 'docs/historia/civilizaciones/chavin.md'],
  },
  {
    building: BuildingKind.MARKET,
    missionId: 'm2_chavin',
    name: 'Feria de peregrinos',
    role: 'Intercambio y prestigio',
    summary:
      'La feria representa el intercambio de larga distancia que acompañaba al centro ceremonial: spondylus, obsidiana y bienes de prestigio. El edificio Mercado es una abstracción jugable; no implica un mercado atestiguado con esa forma.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Chavín · Burger 1995 / UNESCO 330',
    sources: ['docs/historia/campanas/chavin.md', 'docs/historia/civilizaciones/chavin.md'],
  },
  {
    building: BuildingKind.FARM,
    missionId: 'm3_moche_recuay',
    name: 'Chacra · campo de valle',
    role: 'Producción agrícola',
    summary:
      'La chacra representa los campos irrigados de los valles de Moche y Chicama. La cercanía al canal eleva su rendimiento; es una abstracción jugable de la agricultura de valle documentada.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Moche · Cultura moche',
    sources: ['docs/historia/campanas/moche_recuay.md', 'docs/historia/civilizaciones/moche.md'],
  },
  {
    building: BuildingKind.MILL,
    missionId: 'm3_moche_recuay',
    name: 'Depósito · excedente del valle',
    role: 'Almacenamiento de excedentes',
    summary:
      'El depósito guarda el excedente agrícola que sostiene a la elite y a los especialistas. Entre las huacas se excavaron conjuntos de adobe con instalaciones de almacenamiento; este edificio es una abstracción jugable de esos cuartos de almacén con tinajas y techo de caña.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Moche · Cultura moche',
    sources: ['docs/historia/campanas/moche_recuay.md', 'docs/historia/civilizaciones/moche.md'],
  },
  {
    building: BuildingKind.FARM,
    missionId: 'm4_wari',
    name: 'Andén · terraza wari',
    role: 'Producción agrícola',
    summary:
      'El Andén representa las terrazas agrícolas que sostenían la red wari. La humedad y la cercanía al agua elevan su rendimiento; es una abstracción jugable de los andenes documentados.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Wari · Ministerio de Cultura',
    sources: ['docs/historia/campanas/wari_tiahuanaco.md', 'docs/historia/civilizaciones/wari.md'],
  },
  {
    building: BuildingKind.MILL,
    missionId: 'm4_wari',
    name: 'Depósito · grupo de patio',
    role: 'Almacenamiento y redistribución',
    summary:
      'Wari no tiene almacenes a gran escala documentados: las filas de cuartos pequeños de Pikillacta y Azángaro no eran depósitos (Anders 1991; McEwan 1991). El edificio guarda vasijas en un grupo de patio, la unidad planificada wari, como las grandes urnas de Conchopata. Es una abstracción jugable.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Wari · Isbell / Ministerio de Cultura',
    sources: ['docs/historia/campanas/wari_tiahuanaco.md', 'docs/historia/civilizaciones/wari.md'],
  },
  {
    building: BuildingKind.MARKET,
    missionId: 'm4_wari',
    name: 'Centro provincial',
    role: 'Nodo de la red wari',
    summary:
      'El Mercado representa un centro administrativo y de intercambio de la red wari. Su forma es una abstracción; la red de centros y caminos es la forma documentada de expansión.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Wari · Ministerio de Cultura',
    sources: ['docs/historia/campanas/wari_tiahuanaco.md', 'docs/historia/civilizaciones/wari.md'],
  },
  {
    building: BuildingKind.MARKET,
    missionId: 'm3_moche_recuay',
    name: 'Plaza de intercambio',
    role: 'Intercambio de élite',
    summary:
      'La plaza representa el intercambio de bienes de prestigio entre la costa moche y la sierra recuay. El edificio Mercado es una abstracción; no implica un mercado atestiguado con esa forma.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Moche · PUCP / Cultura moche',
    sources: ['docs/historia/campanas/moche_recuay.md', 'docs/historia/civilizaciones/moche.md'],
  },
];

export function getBuildingCard(missionId: string | null | undefined, building: BuildingKind): BuildingCardDef | null {
  if (!missionId) return null;
  return MISSION_ECONOMY_CARDS.find((card) => card.missionId === missionId && card.building === building) ?? null;
}
