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
      'El depósito comunal guarda el excedente de la comunidad. Los obreros entregan aquí la comida recolectada. Es una abstracción jugable: el término histórico no está atestiguado en Caral. El tamaño de los edificios que levantas es del juego: no reproduce medidas excavadas.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Caral · Zona Arqueológica Caral',
    sources: ['docs/historia/campanas/caral.md', 'docs/historia/civilizaciones/caral.md'],
  },
  {
    building: BuildingKind.HOUSE,
    missionId: 'm1_caral',
    name: 'Vivienda · casas que se rehacen',
    role: 'Vida doméstica',
    summary:
      'Las casas de Caral eran de postes y caña brava trenzada, cubiertas de barro y pintadas, y se rehacían una y otra vez: entre 20 y 25 fases de promedio. En Miraya, los cuartos viejos quedaron bajo una plataforma de piedra y encima se levantaron otros. Las de la periferia, al borde del valle, eran las más pequeñas: Shady cree que allí vivía la mayor parte de quienes trabajaban en la ciudad. Cuántas familias tenía cada casa no se sabe; las cifras son del juego. La obra que ves al mejorar una casa, sus gestos y su duración son del juego.',
    confidence: 'documentado',
    citation: 'Shady 2006 · Shady y otros 2016 (Miraya)',
    sources: ['docs/historia/campanas/caral.md'],
  },
  {
    building: BuildingKind.SAWMILL,
    missionId: 'm1_caral',
    name: 'Taller de tejido',
    role: 'Tejidos de algodón',
    summary:
      'El algodón del valle se hilaba y se tejía en Supe: hay tejidos hechos a mano con la técnica del torzal, piruros para hilar y agujas de hueso y de espina. Con él se vestía la gente y se anudaban las redes de la costa. Esas labores se hacían en las casas: un taller aparte es una abstracción jugable.',
    confidence: 'abstracción jugable',
    citation: 'Shady 2006 · Shady y otros 2016 (Miraya)',
    sources: ['docs/historia/campanas/caral.md'],
  },
  {
    building: BuildingKind.SMELTER,
    missionId: 'm1_caral',
    name: 'Taller de cuentas',
    role: 'Adornos de prestigio',
    summary:
      'En el extremo este de la mitad baja de Caral se excavó un taller de tres recintos. En el piso había hoyos sellados con arcilla y, dentro, cuentas de crisocola, cuarzo, cristal de roca y Spondylus, con restos de talla y herramientas de piedra y hueso. El Spondylus venía de los mares cálidos del norte. En el juego lo ubicas tú, y la comida paga el mineral.',
    confidence: 'documentado',
    citation: 'Shady 2006',
    sources: ['docs/historia/campanas/caral.md'],
  },
  {
    building: BuildingKind.FARM,
    missionId: 'm2_chavin',
    name: 'Chacra · campo del valle',
    role: 'Producción agrícola',
    summary:
      'La chacra representa los campos del valle del Mosna: papa y quinua, y algo de maíz. Los isótopos de los habitantes de Chavín muestran una dieta basada en papa y quinua, con el maíz como alimento menor (Burger y van der Merwe 1990). En Chavín no se han documentado andenes del Formativo, así que el campo no tiene muros de contención. La humedad y la cercanía al río elevan el rendimiento; la parcela es una abstracción jugable.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Chavín · Burger y van der Merwe 1990',
    sources: ['docs/historia/campanas/chavin.md', 'docs/historia/civilizaciones/chavin.md'],
  },
  {
    building: BuildingKind.CENTER,
    missionId: 'm2_chavin',
    name: 'Recinto comunal',
    role: 'Casa de la comunidad',
    summary:
      'El recinto sigue la vivienda de la periferia del templo: muros de piedra de campo y techo de paja. Aquí se forman los obreros y, terminada la Portada, el especialista ritual. En Chavín hubo especialistas rituales, pero no se conocen sus nombres, sus cargos ni dónde se formaban: el lugar, el coste y el tiempo son del juego, igual que el uso comunal y el tamaño del edificio.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Chavín',
    sources: ['docs/historia/campanas/chavin.md'],
  },
  {
    building: BuildingKind.MILL,
    missionId: 'm2_chavin',
    name: 'Depósito comunal y de obra',
    role: 'Almacenamiento',
    summary:
      'El Depósito guarda alimentos, madera y piedra para los turnos de obra y para sostener a los visitantes. En Chavín no se ha documentado un almacén: es una abstracción jugable. Su forma, un cuarto de piedra de campo con techo de paja y una ramada, sigue las viviendas excavadas en la periferia del centro (Wacheqsa, La Banda), no el templo. El tamaño de los edificios de la comunidad es del juego: no hemos encontrado medidas publicadas.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Chavín · UNESCO 330',
    sources: ['docs/historia/campanas/chavin.md', 'docs/historia/civilizaciones/chavin.md'],
  },
  {
    building: BuildingKind.INSTITUTE,
    missionId: 'm2_chavin',
    name: 'Corral de llamas',
    role: 'Crianza de llamas',
    summary:
      'Los huesos de Chavín muestran el paso de la caza del venado a la crianza de llamas domésticas (Miller y Burger 1995). Daban carne, lana y hueso, y cargaban en los caminos. En el juego, cada banquete para los visitantes gasta llamas. No se ha excavado un corral: su forma, sus tiempos y sus cantidades son una abstracción jugable.',
    confidence: 'abstracción jugable',
    citation: 'Miller y Burger 1995 · Burger 2019',
    sources: ['docs/historia/campanas/chavin.md'],
  },
  {
    building: BuildingKind.SAWMILL,
    missionId: 'm2_chavin',
    name: 'Alfarería',
    role: 'Cuencos para casas y banquetes',
    summary:
      'En el sector Wacheqsa se excavó un basural con restos de comidas para mucha más gente que una familia: más de la mitad de la vajilla eran cuencos (Mesía Montenegro 2023). Quién los hacía y dónde no se sabe con seguridad: el patio de alfareros, con su quema al aire libre, es una abstracción jugable.',
    confidence: 'abstracción jugable',
    citation: 'Mesía Montenegro 2023',
    sources: ['docs/historia/campanas/chavin.md'],
  },
  {
    building: BuildingKind.SMELTER,
    missionId: 'm2_chavin',
    name: 'Taller de hueso y concha',
    role: 'Adornos y objetos para el templo',
    summary:
      'En La Banda, al otro lado del Mosna, se excavó un taller junto a un patio de piedra, con fogón y ducto de aire. Tenía 152 huesos trabajados, sobre todo de camélido y en distintas etapas: cuentas, tubos, cucharas (Rosenfeld 2023). En el centro también hay cuentas de Spondylus a medio hacer (Burger 2019). Que esos objetos fueran para el templo es una interpretación; que el taller gaste llamas y conchas de los visitantes es una regla del juego.',
    confidence: 'documentado',
    citation: 'Rosenfeld 2023 · Burger 2019',
    sources: ['docs/historia/campanas/chavin.md'],
  },
  {
    building: BuildingKind.MARKET,
    missionId: 'm2_chavin',
    name: 'Ramadas de intercambio',
    role: 'Intercambio y prestigio',
    summary:
      'A Chavín llegaban bienes de lejos: conchas Spondylus y Strombus del mar cálido del norte (los pututos de la Galería de las Caracolas), obsidiana de Quispisisa en la sierra sur, cinabrio y cerámica de varias regiones, como la de la Galería de las Ofrendas. Que llegaran con peregrinos es una interpretación (Burger). No hay mercado ni feria atestiguados: las ramadas, los bienes sobre mantas y las cargas de las caravanas son una abstracción jugable.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Chavín · Burger 1992 / Rick 2008',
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
    building: BuildingKind.HOUSE,
    missionId: 'm3_moche_recuay',
    name: 'Vivienda · conjunto de varias familias',
    role: 'Vida doméstica',
    summary:
      'En la ciudad de las huacas varias familias compartían un mismo conjunto de adobe, con talleres y almacenes. Las cifras son del juego.',
    confidence: 'documentado',
    citation: 'Chapdelaine 2011 · Van Gijseghem 2001',
    sources: ['docs/historia/campanas/moche_recuay.md'],
  },
  {
    building: BuildingKind.BARRACKS,
    missionId: 'm3_moche_recuay',
    name: 'Casa del guerrero · conjunto de élite',
    role: 'Guerreros y armas',
    summary:
      'No se conoce ningún cuartel moche: la casa es del juego. Sus piezas sí están atestiguadas. Las porras de cerámica coronaban techos de edificios de élite y sagrados, y se han excavado por cientos, también en la ciudad junto a la Huaca de la Luna; las filas de guerreros se ven en los frisos de la Luna y de Cao Viejo, y los haces de armas, en la cerámica pintada.',
    confidence: 'abstracción jugable',
    citation: 'Wiersema 2010 · Dossier de Moche',
    sources: ['docs/historia/campanas/moche_recuay.md'],
  },
  {
    building: BuildingKind.MILL,
    missionId: 'm3_moche_recuay',
    name: 'Depósito · excedente del valle',
    role: 'Almacenamiento de excedentes',
    summary:
      'El depósito guarda el excedente agrícola que sostiene a la elite y a los especialistas. Entre las huacas se excavaron conjuntos de adobe con instalaciones de almacenamiento; este edificio es una abstracción jugable de esos cuartos de almacén con tinajas y techo de caña. El tamaño de los edificios que levantas es del juego: no reproduce medidas excavadas.',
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
      'Wari no tiene almacenes a gran escala documentados: las filas de cuartos pequeños de Pikillacta y Azángaro no eran depósitos (Anders 1991; McEwan 1991). El edificio guarda vasijas en un grupo de patio, la unidad planificada wari, como las grandes urnas de Conchopata. Es una abstracción jugable. El tamaño de los edificios que levantas es del juego: no reproduce medidas excavadas.',
    confidence: 'abstracción jugable',
    citation: 'Dossier de Wari · Isbell / Ministerio de Cultura',
    sources: ['docs/historia/campanas/wari_tiahuanaco.md', 'docs/historia/civilizaciones/wari.md'],
  },
  {
    building: BuildingKind.HOUSE,
    missionId: 'm4_wari',
    name: 'Vivienda · del cuarto al grupo de patio',
    role: 'Vida doméstica',
    summary:
      'El grupo de patio, un patio cuadrado rodeado de cuartos largos y de muros altos, es la unidad planificada de la capital (Isbell, Brewster-Wray y Spickard 1991). En Conchopata alfareros y familias vivían y trabajaban en los mismos conjuntos. Que una casa sencilla crezca hasta ser un grupo de patio, y cuántas familias aloja, son reglas del juego.',
    confidence: 'documentado; el crecimiento es una abstracción jugable',
    citation: 'Isbell, Brewster-Wray y Spickard 1991 · Dossier de Wari',
    sources: ['docs/historia/campanas/wari_tiahuanaco.md'],
  },
  {
    building: BuildingKind.INSTITUTE,
    missionId: 'm4_wari',
    name: 'Talleres de alfareros',
    role: 'Vasijas para casas, banquetes y centros',
    summary:
      'Conchopata tuvo alfareros especializados que trabajaban en los conjuntos donde vivían o junto a ellos, y grandes urnas con rostros y dioses que se rompían en ofrendas. El patio con su quema abierta es una reconstrucción del juego, igual que los tiempos y las cantidades.',
    confidence: 'documentado; el trazado es una abstracción jugable',
    citation: 'Ochatoma y Cabrera 2002 · Dossier de Wari',
    sources: ['docs/historia/campanas/wari_tiahuanaco.md'],
  },
  {
    building: BuildingKind.SAWMILL,
    missionId: 'm4_wari',
    name: 'Taller de tejedores',
    role: 'Túnicas de tapiz para los centros',
    summary:
      'Las túnicas wari de tapiz, de fibra de camélido, podían llevar hasta unos 29 km de hilo. Su tamaño, su diseño y sus colores son tan regulares que se piensa en talleres del estado (Museo Metropolitano de Arte). Ninguno se ha excavado: el taller, sus telares anchos y que las túnicas ganen la lealtad de los centros son una abstracción jugable.',
    confidence: 'túnicas documentadas; el taller es una abstracción jugable',
    citation: 'Museo Metropolitano de Arte · Dossier de Wari',
    sources: ['docs/historia/campanas/wari_tiahuanaco.md'],
  },
  {
    building: BuildingKind.SMELTER,
    missionId: 'm4_wari',
    name: 'Cervecería de chicha',
    role: 'Chicha de maíz y molle para los banquetes',
    summary:
      'En Cerro Baúl se excavó una cervecería de unos 500 m²: cuartos para moler, una fila de 8 a 12 fogones con sus tinajas para hervir y otra sala con vasijas de hasta 150 litros para fermentar. Los residuos de las vasijas apuntan al molle, un árbol que resiste la sequía. La de la capital es una abstracción jugable que sigue esa forma. La chicha duraba cerca de una semana, así que en el juego no viaja en las caravanas: los jefes de los centros vienen a beberla.',
    confidence: 'documentado en Cerro Baúl; en la capital, abstracción jugable',
    citation: 'Williams, Nash, Henkin y Armitage 2019',
    sources: ['docs/historia/campanas/wari_tiahuanaco.md'],
  },
  {
    building: BuildingKind.MARKET,
    missionId: 'm4_wari',
    name: 'Centro administrativo wari',
    role: 'Nodo de la red wari',
    summary:
      'Wari levantó centros planificados lejos de su valle. Se piensa que gobernó a través de jefes locales; que las caravanas de llamas unieran los centros es probable, no seguro (Reid y otros 2025). El vínculo que se enfría y se estrecha con cada carga es una abstracción jugable.',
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
