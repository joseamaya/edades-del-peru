import { BuildingKind, UnitKind } from '../../core/types';
import type { TutorialDef } from '../types';
import { tutorialTarget } from '../tutorialTargets';

/** The concrete build card, so the pulse lands on the button the step is talking about. */
const buildCard = (kind: BuildingKind): string => `[data-tutorial="${tutorialTarget.build(kind)}"]`;

/**
 * Mission tutorials, spoken by each mission's advisor. A campaign RTS teaches the basics once, in the
 * mission that opens each campaign (Caral, Tambotoco, Lima, the Junta del Cusco and Tarapacá, since any
 * campaign can be played first). The other missions only teach what they introduce: a new control, a new
 * kind of goal or a rule the objectives cannot say. The objectives say what to do and where; a step never
 * repeats them. In Caral and Chavín the panel is a plain controls guide, and the story in the middle of the screen never
 * names a click, a button or a card.
 */
export const TUTORIALS: Record<string, TutorialDef> = {
  m1_caral: {
    // The «Voz del valle» tells the story in the middle of the screen; this panel only explains the controls.
    advisor: { name: 'Cómo se juega', guide: true },
    steps: [
      {
        id: 'select',
        text: 'Selecciona a tus obreros: haz clic izquierdo sobre uno o arrastra un recuadro para seleccionar varios.',
        check: { type: 'selectUnit', unitKind: UnitKind.WORKER },
      },
      {
        id: 'coast',
        text: 'Los bancos de peces son los círculos de ondas en el agua, junto a la orilla. Lleva tu explorador hasta uno; luego selecciona obreros y haz clic derecho sobre los círculos para pescar.',
        check: { type: 'reachFishing', radius: 16 },
      },
      {
        id: 'house',
        text: 'Con obreros seleccionados, pulsa {key:buildHouse} (o el botón Vivienda) y haz clic en el suelo para construir una vivienda de quincha. Si te falta material, corta caña o árboles con clic derecho.',
        highlight: buildCard(BuildingKind.HOUSE),
        check: { type: 'build', buildingKind: BuildingKind.HOUSE, baseline: 'houses' },
      },
      {
        id: 'cane',
        text: 'Selecciona obreros y haz clic derecho sobre el cañaveral del círculo dorado, junto al río: cortan la caña y la llevan solos al recinto comunal. Los árboles también sirven: la madera y la caña se guardan juntas.',
        gateObjective: 'a1_huaca_acopio',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_huaca_acopio' },
      },
      {
        id: 'huaca',
        text: 'Selecciona la Huaca de los Ídolos, pulsa «Ampliar la huaca» y deja obreros junto a ella hasta que termine el turno de obra.',
        gateObjective: 'a1_huaca_obra',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_huaca_obra' },
      },
      {
        id: 'valley',
        text: 'Selecciona tu explorador y remonta el río Supe hacia el interior hasta la marca del valle.',
        gateObjective: 'a1_valle',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_valle' },
      },
      {
        id: 'farm',
        text: 'Pulsa {key:buildFarm} (o el botón Chacra) y coloca los campos junto al canal: la tierra húmeda rinde más.',
        highlight: buildCard(BuildingKind.FARM),
        gateObjective: 'a2_campos',
        check: { type: 'build', buildingKind: BuildingKind.FARM, baseline: 'farms' },
      },
      {
        id: 'canal',
        text: 'Haz clic en la compuerta del canal del valle y ábrela: las chacras junto al agua rinden más.',
        highlight: `[data-tutorial="${tutorialTarget.canal('gate')}"]`,
        gateObjective: 'a2_canal',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_canal' },
      },
      {
        id: 'storage',
        text: 'Con obreros seleccionados, elige Depósito comunal y colócalo cerca de las chacras: allí dejan la cosecha.',
        highlight: buildCard(BuildingKind.MILL),
        gateObjective: 'a2_troje',
        check: { type: 'build', buildingKind: BuildingKind.MILL, baseline: 'mills' },
      },
      {
        id: 'nets',
        text: 'Selecciona el depósito comunal y pulsa «Redes de Algodón»: tus pescadores rendirán más.',
        gateObjective: 'a2_redes',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_redes' },
      },
      {
        id: 'trade',
        text: 'Para comerciar, investiga «Intercambio Interregional» en el recinto comunal y forma comerciantes en el depósito comunal. Con ellos seleccionados, haz clic derecho sobre Lurihuasi: repiten el viaje solos.',
        gateObjective: 'obj_lurihuasi',
        check: { type: 'elapsed', seconds: 45 },
      },
      {
        id: 'homes',
        text: 'Construye las viviendas de la ciudad dentro del círculo dorado, cerca del canal: las familias viven mejor con el agua a mano.',
        highlight: buildCard(BuildingKind.HOUSE),
        gateObjective: 'a3_viviendas',
        check: { type: 'elapsed', seconds: 40 },
      },
      {
        id: 'pyramid',
        text: 'Manda obreros a las canteras con clic derecho sobre la piedra: en el juego están al este de Caral Alto, en el círculo dorado. Construye un depósito comunal al lado y la llevarán solos hasta él.',
        gateObjective: 'a3_acopio',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_acopio' },
      },
      {
        id: 'works',
        text: 'Haz clic en el emplazamiento de la Pirámide Mayor y pulsa «Iniciar construcción». Mantén obreros en la obra: cada turno toma la piedra, la madera y caña, y la comida del depósito comunal, y si falta algo la construcción se detiene hasta reponerlo.',
        gateObjective: 'a3_obra_terreno',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_obra_terreno' },
      },
      {
        id: 'shicras',
        text: 'Selecciona un depósito comunal y pulsa «Shicras»: sin esa técnica no se puede rellenar la plataforma.',
        gateObjective: 'a3_shicras',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_shicras' },
      },
      {
        id: 'altar',
        text: 'Con obreros seleccionados, elige Altar del fuego sagrado y colócalo en el barrio de viviendas (círculo dorado).',
        highlight: buildCard(BuildingKind.FIRE_ALTAR),
        gateObjective: 'a3_altar',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_altar' },
      },
      {
        id: 'priest',
        text: 'Selecciona el altar y pulsa «Sacerdote» para formar uno. Cuando la plataforma esté rellena, llévalo con clic derecho al pie de la Pirámide Mayor.',
        gateObjective: 'a3_altar',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_entierro' },
      },
      {
        id: 'planning',
        text: 'Selecciona el recinto comunal y pulsa «Planificación con Maquetas».',
        gateObjective: 'a3_planificacion',
        check: { type: 'elapsed', seconds: 40 },
      },
      {
        id: 'workshops',
        text: 'Con obreros seleccionados, construye un Taller de tejido y un Taller de cuentas entre las casas. Trabajan solos con lo que hay guardado; en su ficha puedes detenerlos.',
        highlight: buildCard(BuildingKind.SAWMILL),
        gateObjective: 'a3_bienes',
        check: { type: 'elapsed', seconds: 45 },
      },
      {
        id: 'complexes',
        text: 'Haz clic en el emplazamiento de cada pirámide, pulsa «Iniciar construcción» y deja obreros a su pie hasta que termine el turno.',
        gateObjective: 'a3_complejo_lesser',
        check: { type: 'elapsed', seconds: 40 },
      },
      {
        id: 'fire',
        text: 'Lleva obreros y un sacerdote al círculo de la Pirámide Mayor y déjalos allí hasta que termine el rito. En la ficha de la pirámide también puedes pulsar «Convocar asamblea».',
        gateObjective: 'a3_fuego',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_fuego' },
      },
      {
        id: 'fair',
        text: 'Forma dos comerciantes en el depósito comunal (necesitas «Intercambio Interregional», del recinto comunal) y llévalos con clic derecho al círculo de la feria. Los de la selva y los del norte llegan después, cada grupo a su tienda.',
        gateObjective: 'a3_feria',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_feria' },
      },
    ],
  },
  // The four-act construction: the community, the first mound, the water, the plazas and the oracle.
  // Controls and city care only: the story is told by the dialogue.
  m2_chavin: {
    advisor: { name: 'Cómo se juega', guide: true },
    steps: [
      {
        id: 'depot',
        text: 'Con obreros seleccionados, elige Depósito y colócalo en el círculo dorado, junto a la cantera. Allí se guardan la piedra, la madera y la comida de cada turno de obra.',
        highlight: buildCard(BuildingKind.MILL),
        check: { type: 'build', buildingKind: BuildingKind.MILL, baseline: 'mills' },
      },
      {
        id: 'stone',
        text: 'Haz clic derecho sobre la piedra de la cantera, los árboles o los venados: tus obreros llevan lo que juntan al Depósito.',
        gateObjective: 'a1_acopio',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_acopio' },
      },
      {
        id: 'mound',
        text: 'Lleva obreros a la terraza, selecciona el Edificio B y pulsa «Iniciar el montículo». Deja obreros en la obra: cada turno gasta lo guardado y, si falta algo, se detiene.',
        gateObjective: 'a1_monticulo',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_monticulo' },
      },
      {
        id: 'chacras',
        text: 'Coloca dos chacras cerca del recinto comunal: las familias comen todo el tiempo, no solo la cuadrilla.',
        highlight: buildCard(BuildingKind.FARM),
        gateObjective: 'a2_chacras',
        check: { type: 'build', buildingKind: BuildingKind.FARM, baseline: 'farms' },
      },
      {
        id: 'homes',
        text: 'El panel de la izquierda es tu ciudad. Construye viviendas a la orilla del río: con agua y comida mejoran solas y alojan a más familias. Al colocarlas, el cursor te dice si hay agua cerca.',
        highlight: buildCard(BuildingKind.HOUSE),
        gateObjective: 'a2_viviendas',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_viviendas' },
      },
      {
        id: 'water',
        text: 'Haz clic en la compuerta del canal y ábrela desde su ficha: drena la lluvia de la terraza.',
        gateObjective: 'a2_canal',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_canal' },
      },
      {
        id: 'gallery',
        text: 'Deja un obrero en la entrada de la galería y comida en el Depósito hasta que termine.',
        gateObjective: 'a2_galeria',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_galeria' },
      },
      {
        id: 'workshops',
        text: 'Construye la Alfarería y el Corral de llamas entre las casas. Trabajan solos con lo que hay guardado; en su ficha puedes detenerlos.',
        highlight: buildCard(BuildingKind.SAWMILL),
        gateObjective: 'a3_bienes',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_bienes' },
      },
      {
        id: 'plaza',
        text: 'Investiga la cantería en el Recinto comunal y junta piedra fina. Después selecciona la Plaza Circular y pulsa «Construir la Plaza Circular».',
        gateObjective: 'a3_plaza',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_plaza' },
      },
      {
        id: 'visitors',
        text: 'El panel de la ciudad cuenta cuándo llega cada grupo y qué pide el banquete. Si tienes la comida, los cuencos y las llamas, se les recibe solo: dejan bienes y sube la fama. Si no, se van y la fama baja.',
        gateObjective: 'a3_visitantes',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_visitantes' },
      },
      {
        id: 'bone',
        text: 'Construye el Taller de hueso y concha: gasta las llamas del corral y los bienes que dejan los visitantes.',
        highlight: buildCard(BuildingKind.SMELTER),
        gateObjective: 'a3_visitantes',
        check: { type: 'elapsed', seconds: 45 },
      },
      {
        id: 'lanzon',
        text: 'Selecciona el Recinto comunal y pulsa «Especialista ritual». Cuando salga, llévalo con un obrero a la entrada de la galería y déjalos allí.',
        highlight: '[data-tutorial="train:priest"]',
        gateObjective: 'a3_lanzon',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_lanzon' },
      },
      {
        id: 'patios',
        text: 'Las viviendas con agua, comida, cuencos y un taller cerca crecen hasta tener patio. En la ficha de cada una ves qué le falta.',
        gateObjective: 'a4_patios',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_patios' },
      },
      {
        id: 'offering',
        text: 'Con obreros junto al Edificio B, selecciónalo y pulsa el botón de la ofrenda.',
        gateObjective: 'a4_ofrenda',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_ofrenda' },
      },
    ],
  },
  // What is new on the north coast: sharing the water and keeping a living city, with its families' needs, its
  // workshops, the El Niño rain, the raided road and the two huacas its people raise.
  m3_moche_recuay: {
    advisor: { name: 'Voz de los valles moche' },
    steps: [
      {
        id: 'canal',
        text: 'En la costa el agua manda: lleva a alguien a la toma, haz clic en la compuerta y ábrela desde su ficha. Sin agua, las chacras del valle no producen.',
        highlight: `[data-tutorial="${tutorialTarget.canal('gate')}"]`,
        check: { type: 'objectiveCompleted', objectiveId: 'obj_canal' },
      },
      {
        id: 'reparto',
        text: 'El río no da para dos acequias. Elige una, lleva una unidad a su compuerta y ábrela desde la ficha del canal: la comunidad te da dos obreros; los adoberos, 100 de arcilla. La otra esperará al Acto III.',
        gateObjective: 'a1_turno_comunidad',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_deposito' },
      },
      {
        id: 'rescate',
        text: 'Manda a los obreros a la arcilla (el círculo dorado) y, mientras trabajan, sube a los guerreros y honderos de tu plaza a la ruta: hay que vencer a la partida que retiene la caravana. Si la escolta cae, levanta la Casa del guerrero.',
        gateObjective: 'a2_rescate',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_rescate' },
      },
      {
        id: 'ciudad',
        text: 'El panel de la izquierda es tu ciudad. Con el bienestar en 60 o más llegan obreros solos y las huacas suben más rápido. Las viviendas mejoran solas y alojan a más familias: primero piden comida y un canal abierto cerca; luego, vasijas y un taller cerca. Si se acaba la comida, los talleres paran y las casas se vacían.',
        gateObjective: 'a2_acopio',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_acopio' },
      },
      {
        id: 'lluvia',
        text: 'Lluvias de El Niño: manda cuatro obreros al tendal de adobes y uno a la compuerta para cerrarla. El panel cuenta los segundos; lo que no protejas se pierde, pero la misión sigue.',
        gateObjective: 'a2_tendal',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_lluvia' },
      },
      {
        id: 'luna',
        text: 'Vuelve a abrir la compuerta. Después selecciona la Huaca de la Luna, pulsa «Iniciar construcción» y mantén la cuadrilla en el círculo: si falta material la obra se detiene, pero no pierde lo avanzado.',
        gateObjective: 'a2_luna_nuevo',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_luna_nuevo' },
      },
      {
        id: 'talleres',
        text: 'Los talleres trabajan solos mientras tengan materiales. La cerámica llena las casas y las caravanas; con la Casa del guerrero en pie, el metal arma guerreros y el telar, honderos. Si necesitas la arcilla para la huaca, detén el taller desde su ficha.',
        gateObjective: 'a3_bienes',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_bienes' },
      },
      {
        id: 'ruta',
        text: 'Con una Plaza en el valle y otra en la ruta, la caravana va y viene sola. Las partidas atacarán el puesto cada cierto tiempo: deja allí a tus guerreros hasta que pactes el paso o asaltes su campamento.',
        gateObjective: 'a3_ruta',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_ruta' },
      },
      {
        id: 'sol',
        text: 'La Huaca del Sol tiene su propia obra: selecciona su emplazamiento y pulsa «Iniciar construcción». Para coronarla con «Ampliar la cima», la ciudad tiene que estar llena, contenta y con la ruta en paz.',
        gateObjective: 'a3_familias',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_sol_cumbre' },
      },
      {
        id: 'batalla',
        text: 'Reúne a todos en el puesto. Primero baja una avanzada; el grueso llega un minuto después y trae honderos: mándales a tus guerreros, que de lejos hacen daño. Si no asaltaste el campamento de la quebrada, guarda también el sur.',
        gateObjective: 'a4_vispera',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_batalla' },
      },
      {
        id: 'renovacion',
        text: 'Renueva los frisos de la Luna desde su ficha con cinco obreros: la comunidad se reúne en la plaza.',
        gateObjective: 'a4_renovacion',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_renovacion' },
      },
    ],
  },
  // The first network mission: Conchopata's fields and workshops, the capital's works, provincial centres on
  // marked nodes, caravans that really supply them, and camera shortcuts for a spread-out map.
  m4_wari: {
    advisor: { name: 'Cómo se juega', guide: true },
    steps: [
      {
        id: 'andenes',
        text: 'Con obreros seleccionados, elige Andén y coloca tres dentro del círculo dorado, junto al canal.',
        highlight: buildCard(BuildingKind.FARM),
        check: { type: 'objectiveCompleted', objectiveId: 'a1_andenes' },
      },
      {
        id: 'canal',
        text: 'Haz clic en la compuerta del canal, al oeste, y ábrela desde su ficha: riega los andenes y da agua a las casas.',
        gateObjective: 'a1_canal',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_canal' },
      },
      {
        id: 'homes',
        text: 'El panel de la izquierda es tu ciudad. Construye viviendas cerca del canal: con agua, comida y vasijas mejoran solas y alojan a más familias.',
        highlight: buildCard(BuildingKind.HOUSE),
        gateObjective: 'a1_viviendas',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_viviendas' },
      },
      {
        id: 'talleres',
        text: 'Construye los Talleres de alfareros cerca de las casas. Trabajan solos con lo que hay guardado; en su ficha puedes detenerlos.',
        highlight: buildCard(BuildingKind.INSTITUTE),
        gateObjective: 'a1_talleres',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_excedente' },
      },
      {
        id: 'obra',
        text: 'Deja obreros dentro del círculo de la obra: comen del Depósito y, si se vacía, la obra se detiene. Para la piedra, abre la ficha de Moraduchayuq con un obrero al lado y pulsa «Entregar materiales».',
        gateObjective: 'a2_desmonte',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_obra' },
      },
      {
        id: 'sector',
        text: 'Selecciona el recinto administrativo y pulsa «Iniciar construcción»; luego lleva obreros al círculo.',
        gateObjective: 'a2_viviendas',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_sector' },
      },
      {
        id: 'banquete',
        text: 'Construye el Taller de tejedores y la Cervecería en el barrio de la capital, junto a las viviendas. Todos los talleres gastan lo guardado: mira en la ficha qué les falta.',
        highlight: buildCard(BuildingKind.SMELTER),
        gateObjective: 'a2_tejedores',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_chicha' },
      },
      {
        id: 'network',
        text: 'Levanta un Centro administrativo en cada círculo: el de la capital, donde cargan las caravanas, y los dos de provincia.',
        highlight: buildCard(BuildingKind.MARKET),
        gateObjective: 'a3_red',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_red' },
      },
      {
        id: 'caravana',
        text: 'Selecciona el centro de la capital y prepara dos caravanas. No hace falta guiarlas: cargan túnicas y vasijas, van al centro con el vínculo más bajo y vuelven con lo que da su tierra. El panel muestra cada vínculo de 0 a 100.',
        gateObjective: 'a3_vinculos',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_vinculos' },
      },
      {
        id: 'drought',
        text: 'En la sequía los vínculos se enfrían más rápido y el canal no trae agua. El sur pide solo vasijas y el norte, solo túnicas: guarda de las dos. Más andenes, más caravanas o los quipus ayudan. El tiempo ganado no se pierde si algo baja un momento.',
        gateObjective: 'a3_mantener',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_mantener' },
      },
      {
        id: 'frontier',
        text: 'Levanta el centro y la cervecería en la mesa de Cerro Baúl: las caravanas lo añaden solas a su ruta. Con tres centros conviene una caravana más.',
        gateObjective: 'a4_centro',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_abastecer' },
      },
      {
        id: 'feast',
        text: 'Lleva un obrero al enclave, abre su ficha y entrega la chicha y las vasijas.',
        gateObjective: 'a4_banquete',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_banquete' },
      },
    ],
  },
  m_tambotoco: {
    advisor: { name: 'Mama Huaco', portrait: 'mama_huaco' },
    steps: [
      {
        id: 'mover',
        text: 'Arrastra un recuadro sobre tu gente para seleccionarla y haz clic derecho en el suelo para moverla. Sigue el sendero que baja de la cueva hasta el círculo dorado.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_salida' },
      },
      {
        id: 'campamento',
        text: 'Selecciona obreros, pulsa el botón Depósito comunal en la barra inferior y haz clic en el suelo para colocarlo. Los obreros lo construyen.',
        highlight: buildCard(BuildingKind.MILL),
        gateObjective: 'a1_campamento',
        check: { type: 'build', buildingKind: BuildingKind.MILL, baseline: 'mills' },
      },
      {
        id: 'caza',
        text: 'Con obreros seleccionados, haz clic derecho sobre los animales para cazar. Llevan la carne solos al depósito más cercano.',
        gateObjective: 'a1_caza',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_caza' },
      },
      {
        id: 'tambo',
        text: 'Un turno de obra levanta el tambo: lleva obreros al círculo dorado de Tambo Quiro y déjalos allí. Comen de tu reserva mientras trabajan; si la comida se acaba, la obra se detiene.',
        gateObjective: 'a1_tambo',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_tambo' },
      },
      {
        id: 'paso',
        text: 'Los botones dorados de la derecha son decisiones: lee lo que cuesta cada una y pulsa la tuya. Después pulsa {key:selectArmy} y haz clic derecho sobre los que cierran el paso.',
        gateObjective: 'a1_apartar',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_paso' },
      },
      {
        id: 'hermano',
        text: 'Algunos objetivos piden a un hermano concreto. Haz clic sobre Ayar Cachi, que lleva su nombre sobre la cabeza, suma a Tambochacay con Mayús y clic, y envíalos con clic derecho al círculo dorado de la cueva.',
        gateObjective: 'a2_cachi',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_cachi' },
      },
      {
        id: 'huarachico',
        text: 'Reúne a tu gente y a Mama Ocllo en el círculo de Matahua. Al terminar la fiesta, usa el botón dorado para lanzar las varas: la cámara te enseña dónde caen.',
        gateObjective: 'a3_huarachico',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_vara_huanay' },
      },
      {
        id: 'valle',
        text: 'Copalimayta sale a tu encuentro: pulsa {key:selectArmy}, vuelve con tu gente al círculo dorado de Huanaypata y haz clic derecho sobre sus guerreros para defenderte.',
        gateObjective: 'a4_resiste',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_resiste' },
      },
      {
        id: 'cosecha',
        text: 'Si esperas a la cosecha, aprovecha el tiempo del panel: con obreros levanta un Cuartel y siembra dos Chacras; haz clic derecho sobre una chacra para que la trabajen. Después haz clic en el cuartel para armar guerreros.',
        highlight: buildCard(BuildingKind.BARRACKS),
        gateObjective: 'a4_cosecha',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_meses' },
      },
      {
        id: 'acopio',
        text: 'Inticancha se levanta desde el depósito comunal: junta 150 de maíz y 120 de madera. Los recursos se acumulan solos en el depósito; no hace falta entregarlos a mano en ningún edificio.',
        gateObjective: 'a5_traza',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_acopio' },
      },
      {
        id: 'canchas',
        text: 'Lleva obreros al círculo dorado de una cancha, en el orden que quieras. El depósito paga los materiales mientras trabajan, y la obra se detiene si se agota. Deja a tus guerreros junto a la plaza.',
        gateObjective: 'a5_acopio',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_fundada' },
      },
      {
        id: 'agua',
        text: 'Vence a los alcabizas que guardan la bocatoma, haz clic en la acequia y pulsa «💧 Abrir compuerta». Quédate junto a ella con tus guerreros: volverán por su agua.',
        gateObjective: 'a5_toma',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_defensa' },
      },
    ],
  },
  // The Inca campaign’s first battle: select the army, control groups and attack-move.
  m5_yahuar_pampa: {
    advisor: { name: 'Cusi Yupanqui', portrait: 'cusi_yupanqui' },
    steps: [
      {
        id: 'pircas',
        text: 'Los chancas llegan cuando se acabe el tiempo del panel. Junta piedra con tus obreros, selecciónalos, elige «Pirca» en Defensa y cubre los puntos marcados en Carmenca. Deja libre el hueco central.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_pircas' },
      },
      {
        id: 'acceso',
        gateObjective: 'a1_acceso',
        text: 'Una línea sin salida encierra a los tuyos: levanta una «Puerta de pirca» en el hueco. Tus tropas podrán cruzarla y los chancas no.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_acceso' },
      },
      {
        id: 'elegir',
        gateObjective: 'a1_listo',
        text: 'Lo que hagas ahora decidirá el asalto. Tres obreros en su círculo cavan hoyos o clavan estacas; dos casas nuevas traen defensores; los mensajeros piden ayuda para después. Elige: no hay tiempo para todo.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_alarma' },
      },
      {
        id: 'army',
        gateObjective: 'obj_defend',
        text: 'Es tu primera batalla abierta: pulsa {key:selectArmy} para seleccionar a todo el ejército, o haz doble clic en un guerrero para elegir a todos los de su tipo.',
        check: { type: 'selectUnit', unitKind: UnitKind.SOLDIER },
      },
      {
        id: 'groups',
        text: 'Guarda tus tropas en grupos: con ellas seleccionadas pulsa Ctrl + 1, y luego 1 para recuperarlas al instante. Así cubres Carmenca, el oeste y Chocos-chacona a la vez.',
        check: { type: 'elapsed', seconds: 14 },
      },
      {
        id: 'heroe',
        gateObjective: 'a3_carga',
        text: 'Cusi Yupanqui pelea por varios, pero si muere pierdes la partida. Llévalo contra la imagen de Uscovilca con el ejército alrededor, y retíralo si está malherido. Apu Mayta y Vicaquirao rompen los dos lados de la guardia.',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_imagen' },
      },
      {
        id: 'counter',
        text: 'Para avanzar sin detenerte ante cada enemigo, usa Atacar-mover: Ctrl + clic derecho sobre el campo de Ichupampa. Tus tropas pelean con lo que encuentren por el camino.',
        gateObjective: 'obj_kill',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_kill' },
      },
      {
        id: 'obra',
        gateObjective: 'a5_acopio',
        text: 'La casa del Sol se levanta desde el depósito: acopia los materiales y pulsa su obra en la ficha de Inticancha. Mantén obreros en el círculo: la obra gasta lo guardado y se detiene si falta.',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_recintos' },
      },
    ],
  },
  // Heroes, a choice made on the ground, and one army split between two fords.
  m6_chimu_inca: {
    advisor: { name: 'Túpac Yupanqui', portrait: 'tupac_yupanqui' },
    steps: [
      {
        id: 'hero',
        text: 'Túpac Yupanqui anima a los suyos: su botón «Toque de pututu» hace que quienes estén cerca peguen más fuerte un momento. Si él cae, la campaña se pierde: mantenlo detrás.',
        check: { type: 'selectUnit', unitKind: UnitKind.INCA_WARRIOR },
      },
      {
        id: 'entrada',
        text: 'La entrada se gana peleando y se conserva: lleva a Túpac Yupanqui y a siete más al círculo y quédate hasta que no queden enemigos cerca. Los honderos rinden más detrás de los guerreros.',
        gateObjective: 'a1_entrada',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_entrada' },
      },
      {
        id: 'cautivos',
        text: 'Decides caminando: Túpac Yupanqui junto a los cautivos los protege; Túpac Yupanqui en el campamento de los aliados deja que se los lleven. El panel dice qué cambia con cada camino.',
        gateObjective: 'a2_libres',
        check: { type: 'objectiveGroupCompleted', group: 'cautivos' },
      },
      {
        id: 'santa',
        text: 'En el Santa atacan por dos vados. Parte tu ejército: selecciona un grupo y pulsa Ctrl + 1, otro con Ctrl + 2, y recupéralos con 1 y 2. Entre ataque y ataque, tres obreros en el campamento curan a la tropa.',
        gateObjective: 'a3_frente',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_vuelta3' },
      },
    ],
  },
  // Formations for an open field, a retreat that is an order, and an ambush laid with two commanders.
  m6b_guerra_civil: {
    advisor: { name: 'Atahualpa', portrait: 'atahualpa' },
    steps: [
      {
        id: 'qollqas',
        text: 'En esta campaña no se entrena a nadie: tu ejército es todo lo que tienes. Arrastra un recuadro para seleccionarlo entero y llévalo con clic derecho a la terraza de las qollqas para que coma.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_qollqas' },
      },
      {
        id: 'formation',
        text: 'Antes de la batalla, elige la formación: con el ejército seleccionado pulsa «Formación» para pasar de caja a línea o dispersa. En el llano, la línea aprovecha a todos tus guerreros.',
        gateObjective: 'a1_vado',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_vado' },
      },
      {
        id: 'decision',
        text: 'Cuando haya que decidir o dar una señal, aparecen botones en pantalla. Pasa el cursor por encima para leer lo que ganas y lo que pierdes. La orden se da una sola vez.',
        gateObjective: 'a1_formar',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_linea' },
      },
      {
        id: 'retirada',
        text: 'Retirarse también es una orden: selecciona todo el ejército y haz clic derecho al otro lado del vado. El fuego avanza con el viento; quien sale a tiempo pelea mañana.',
        gateObjective: 'a2_retirada',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_retirada' },
      },
      {
        id: 'flancos',
        text: 'Una emboscada se tiende con dos grupos: selecciona a Chalcuchímac con unos guerreros y pulsa Ctrl + 1; a Quizquiz con otros y pulsa Ctrl + 2. Con 1 y 2 los recuperas. Arriba nadie los ve mientras no ataquen: espera y pulsa «¡Ahora!».',
        gateObjective: 'a3_flanco_n',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_ahora' },
      },
    ],
  },
  // The Viceroyalty campaign’s opener: selection and orders first (a player may start the saga here), then the decisions.
  m_lima: {
    advisor: { name: 'Francisco Pizarro', portrait: 'pizarro' },
    steps: [
      {
        id: 'select',
        text: 'Selecciona a la hueste: haz clic izquierdo en un soldado o arrastra un recuadro sobre varios. Con clic derecho en el suelo se mueven; sobre un enemigo, atacan.',
        check: { type: 'selectUnit', unitKind: UnitKind.SOLDIER },
      },
      {
        id: 'traza',
        text: 'Lleva a la gente del valle al círculo dorado y déjala allí: tiende los cordeles y levanta las casas sola. No hace falta juntar materiales.',
        gateObjective: 'a1_traza',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_solares' },
      },
      {
        id: 'quebrada',
        text: 'Las piedras caen siempre en los mismos dos pasos. Espera a que rueden, cruza y limpia la salida con los jinetes. Los supervivientes van a pie: mándalos a la boca de la quebrada.',
        gateObjective: 'a2_llega',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_saca' },
      },
      {
        id: 'ate',
        text: 'Volver es más seguro y Lima tendrá más defensores. Frenar en el paso debilita el primer ataque, pero cuesta jinetes que no recuperarás.',
        gateObjective: 'a3_avisar',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_vuelve' },
      },
      {
        id: 'cerco',
        text: 'Deja a los de a pie junto a la plaza y usa los caballos para escoltar a los portadores. Cada carga que entra cura a los heridos.',
        gateObjective: 'a4_plaza',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_plaza' },
      },
      {
        id: 'calles',
        text: 'No muevas a los jinetes escondidos. Cuando las andas de Quizu entren en la calle, da la orden: ya no podrá volverse.',
        gateObjective: 'a5_viene',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_ahora' },
      },
    ],
  },
  // Slingers who burn, streets closed against horses, two decisions and a plain to flood.
  m_cusco_1536: {
    advisor: { name: 'Manco Inca', portrait: 'manco_inca' },
    steps: [
      {
        id: 'barrio',
        text: 'La gente de servicio calienta las piedras y los honderos las tiran sobre los techos. Manda delante a los guerreros: mientras quede un enemigo cerca, nadie puede quemar nada.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_arde' },
      },
      {
        id: 'calles',
        text: 'Cierra las calles con tu gente de servicio y déjale guerreros al lado: los jinetes salen contra ella. Una calle cerrada ya no se abre, y saldrán menos caballos en el próximo acto.',
        gateObjective: 'a1_norte',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_norte' },
      },
      {
        id: 'puertas',
        text: 'Reparte a los hombres entre las dos puertas. Si subiste galgas, no las sueltes con el primer enemigo: espera a que se amontonen en las rampas.',
        gateObjective: 'a2_puertas',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_puertas' },
      },
      {
        id: 'calca',
        text: 'Abre paso con la escolta y deja a Villac Umu detrás hasta que caigan los cañaris. Cada hombre de la escolta que llegue al camino de Calca peleará contigo en Ollantaytambo.',
        gateObjective: 'a3_villac',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_villac' },
      },
      {
        id: 'agua',
        text: 'Aguanta en la puerta contra los de a pie. Cuando salga la caballería, espera a verla en medio del llano y suelta el agua: los caballos se hunden y tus honderos los tienen a tiro.',
        gateObjective: 'a5_agua',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_agua' },
      },
    ],
  },
  // Supplying a defence with stone, defensive stance on a wall, guarding a work turn and queued waypoints.
  m_vilcabamba: {
    advisor: { name: 'Curi Paucar', portrait: 'curi_paucar' },
    steps: [
      {
        id: 'trampas',
        text: 'Parte a tus guerreros en dos grupos y manda cada uno a un círculo dorado: siembran las púas solos. Con un solo grupo no da tiempo a sembrarlas todas.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_listo' },
      },
      {
        id: 'emboscada',
        text: 'Esconde a tu gente entre los árboles, a los lados del claro, y espera. Cuando los tres grupos estén dentro, pulsa «¡A ellos!». Retirarte a tiempo vale más que matar a uno más.',
        gateObjective: 'a1_listo',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_retirada' },
      },
      {
        id: 'pena',
        text: 'Desde el balcón, suelta las piedras justo cuando la compañía esté sobre la peña: si te adelantas o te retrasas, no frenan a nadie. Los cañones ligeros buscan el balcón: tener menos gente arriba cuesta menos.',
        gateObjective: 'a1_fin',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_fin' },
      },
      {
        id: 'ultima_noche',
        text: 'Las familias salen cuando alguien las avisa: lleva guerreros a cada barrio. Los cargadores van aparte, por la comida o por el ídolo. Si te sobra gente, el rebato en Machu Pucará gana tiempo.',
        gateObjective: 'a4_noche',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_fin' },
      },
      {
        id: 'rio',
        text: 'Guía al Inca por el río: su esposa va más despacio, y él la espera en cada parada. Los guerreros, detrás, entre ellos y Loyola.',
        gateObjective: 'a5_playa',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_noche' },
      },
    ],
  },
  // Splitting the army over several places, walking a pack train, feeding the men and guarding a work turn.
  m7_tupac_amaru: {
    advisor: { name: 'Micaela Bastidas', portrait: 'micaela_bastidas' },
    steps: [
      {
        id: 'recuas',
        text: 'Hay dos recuas y un solo ejército: arrastra un recuadro sobre los comuneros y mándalos con clic derecho a los fusiles; con otro grupo, ve por las mulas. Mientras tanto, los obreros a los andenes: la comida hará falta.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_fusiles' },
      },
      {
        id: 'telas',
        text: 'Las telas van en llamas: selecciona la recua del obraje y mándala con clic derecho a cada pueblo. Con Shift + clic derecho encolas la siguiente parada, y cada pueblo que recibe su ropa te da gente.',
        gateObjective: 'a1_pomacanchi',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_pomacanchi' },
      },
      {
        id: 'salidas',
        text: 'Para cerrar tres caminos hacen falta tres grupos: selecciona uno y pulsa Ctrl + 1, otro con Ctrl + 2 y otro con Ctrl + 3. Rodea el pueblo sin cruzar la plaza.',
        gateObjective: 'a2_noroeste',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_nordeste' },
      },
      {
        id: 'viveres',
        text: 'El ejército come de tu despensa, y si la dejas vacía los comuneros se van a sus casas. Pon obreros en los andenes, llévalos a la ramada de Tungasuca y usa «Entregar materiales» en su ficha.',
        gateObjective: 'a3_viveres',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_viveres' },
      },
      {
        id: 'muro',
        text: 'El muro lo levantan los obreros: llévalos al paso de Combapata y déjalos trabajar. Cuando empiecen los cañones, no te quedes donde caen las balas.',
        gateObjective: 'a5_muro',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_muro' },
      },
    ],
  },
  // The Independence campaign’s opener: a named man who does the talking, two parties at once, the foundry's
  // delivery and work turn, and a guard left behind.
  m_junta_cusco: {
    advisor: { name: 'Mateo Pumacahua', portrait: 'pumacahua' },
    steps: [
      {
        id: 'presos',
        text: 'Selecciona a tus hombres: arrastra un recuadro sobre ellos. Con clic derecho en la puerta norte del cuartel entrarán. Esta noche nadie pelea.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_presos' },
      },
      {
        id: 'guardias',
        text: 'A las guardias las convence José Angulo: llévalo a él solo junto a cada una y espera unos segundos. Rodea las hogueras de las rondas; la calle del este se alcanza por el norte.',
        gateObjective: 'a1_cuartel',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_caja' },
      },
      {
        id: 'grupos',
        text: 'Dos casas a la vez: parte tu gente en dos. Selecciona a unos cuantos y mándalos a la del presidente; después, a otros, a la del regente. Con cuatro basta en cada una.',
        gateObjective: 'a1_presidente',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_regente' },
      },
      {
        id: 'fundicion',
        text: 'La fundición come leña: corta madera con los obreros, acércalos y usa «Entregar materiales» en su ficha. Después déjalos allí para que levanten los hornos.',
        gateObjective: 'a2_lena',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_fundir' },
      },
      {
        id: 'vados',
        text: 'Un vado se cierra estando en él y echando a quien lo cruce. Deja una guardia pequeña en el Llalli y adelántate con los demás: Ramírez va por la otra orilla.',
        gateObjective: 'a4_guardia',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_umachiri' },
      },
    ],
  },
  // Fast fragile raiders, provisions carried to the Plaza Mayor, a proclamation made from a heritage card and
  // the siege battery raised by a delivery and a work turn.
  m_lima_1821: {
    advisor: { name: 'José de San Martín', portrait: 'san_martin' },
    steps: [
      {
        id: 'recuas',
        text: 'Lima come de lo que entra por tres caminos. Una recua no se ataca: bate a su escolta, acerca tu gente y es tuya. El marcador «Víveres» dice cuánto le queda a la ciudad.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_hambre' },
      },
      {
        id: 'plaza',
        text: 'Proclamar es usar una ficha: lleva una unidad a la Plaza Mayor, haz clic sobre ella y pulsa el botón de su ficha.',
        gateObjective: 'a2_plaza',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_plaza' },
      },
      {
        id: 'canterac',
        text: 'No hay que batir a Canterac: hay que llegar antes que él. Lleva 12 combatientes a cada posición antes de que acabe el tiempo, o entrará en Lima.',
        gateObjective: 'a4_mendoza',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_mirones' },
      },
      {
        id: 'desertores',
        text: 'Mantén juntas cuatro montoneras o más cerca de la columna que se retira: sus soldados irán dejando las filas.',
        gateObjective: 'a5_desertores',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_sale' },
      },
    ],
  },
  // Parties sent out, a charge given in time, a rearguard that has to leave, and noise in the dark.
  m8_independencia: {
    advisor: { name: 'Guillermo Miller', portrait: 'miller' },
    steps: [
      {
        id: 'partidas',
        text: 'Reparte la caballería: un escuadrón a la mina y otro al cobertizo, los dos a la vez. Cuando vuelvan, todos a la herrería.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_herraje' },
      },
      {
        id: 'carga',
        text: 'La primera línea se romperá: no hay sitio para desplegarla. Guarda la orden «¡A la carga!» hasta que los perseguidores entren en el pantano y den la espalda a la loma. Quien se lleva a Necochea va despacio: tres jinetes lo alcanzan.',
        gateObjective: 'a2_carga',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_carga' },
      },
      {
        id: 'quebrada',
        text: 'Manda ya al otro lado a La Mar y a Córdova. Los Rifles y el Vargas se quedan en el borde hasta que pase la carga y cruzan los últimos: quien siga aquí al anochecer se pierde.',
        gateObjective: 'a3_cruza',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_tarde' },
      },
      {
        id: 'bandas',
        text: 'Lleva a los músicos y a una compañía hasta el pie del cerro y mantenlos en el círculo. Los tiradores realistas bajarán a mirar: no los persigas cuesta arriba.',
        gateObjective: 'a4_ruido',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_ruido' },
      },
      {
        id: 'cordova',
        text: 'Arriba, los cartuchos: hoy se gastan. Sostén la izquierda contra Valdés y espera a que haya bajado la mitad del enemigo para lanzar a Córdova. Sus cañones no callan hasta que los tomes.',
        gateObjective: 'a5_cordova',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_cordova' },
      },
    ],
  },
  // Cattle, trenches dug under fire, the mines and the hillock.
  m_real_felipe: {
    advisor: { name: 'Bartolomé Salom', portrait: 'salom' },
    steps: [
      {
        id: 'pastos',
        text: 'El ganado de la plaza pasta en dos campos, cada uno con su escolta. Bate a las dos y las reses serán para tu ejército. Si pierdes gente, el cuartel de Bellavista entrena más.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_pastos' },
      },
      {
        id: 'banderas',
        text: 'Hay familias entre las dos líneas y un piquete no las deja pasar. Manda tropa contra el piquete mientras los obreros levantan la batería: las familias caminarán solas hasta Bellavista.',
        gateObjective: 'a2_familias',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_bateria' },
      },
      {
        id: 'zapa',
        text: 'Lleva al menos tres obreros al círculo y cavarán la zanja. Rodil saldrá a impedirlo: pon la infantería entre la zanja y el muro, en postura «Defensivo», y los cañones detrás.',
        gateObjective: 'a3_zapa1',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_zapa3' },
      },
      {
        id: 'santa_rosa',
        text: 'Antes de tomar el Santa Rosa hay que aguantar en el collado, bajo sus cañones. Si no cortas las guías, el castillo estallará cuando te acerques: ataca con la tropa sana y repartida.',
        gateObjective: 'a4_collado',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_santa_rosa' },
      },
    ],
  },
  // The Republic campaign’s opener: orders, choosing a way, clearing a position and counted cartridges.
  m_tarapaca: {
    advisor: { name: 'Andrés A. Cáceres', portrait: 'caceres' },
    steps: [
      {
        id: 'select',
        text: 'Selecciona a tu gente: haz clic en uno o arrastra un recuadro. Clic derecho en el suelo para moverlos; sobre un enemigo, para atacar. {key:selectArmy} selecciona a todo el ejército.',
        check: { type: 'selectUnit', unitKind: UnitKind.RIFLEMAN },
      },
      {
        id: 'subida',
        text: 'Elige por dónde subir con los botones del panel de objetivos. Deja a los Guardias de Arequipa en el pueblo: entre las casas reciben menos daño.',
        check: { type: 'objectiveGroupCompleted', group: 'subida' },
      },
      {
        id: 'pampa',
        text: 'Avanza con Atacar-mover (Ctrl + clic derecho): los hombres disparan por el camino en vez de pasar de largo. Mientras quede un enemigo dentro del círculo, la posición no es tuya.',
        gateObjective: 'a1_alturas',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_alturas' },
      },
      {
        id: 'cartuchos',
        text: 'Arriba, los cartuchos: cada descarga los gasta y aquí no se fabrican. Las cananas de los caídos tienen un aro claro; pasa por encima para recogerlas. Sin cartuchos se pelea a la bayoneta.',
        gateObjective: 'a2_pampa',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_carga' },
      },
      {
        id: 'noche',
        text: 'Cada círculo de la quebrada tiene heridos que se unirán a ti. Lleva las seis mulas de dos en dos a cargar agua, heridos o cartuchos: puedes repetir. Los arrieros esconden los cañones.',
        gateObjective: 'a5_medianoche',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_medianoche' },
      },
      {
        id: 'cuesta',
        text: 'En la cuesta habrá hombres que no puedan más. Una mula con agua los levanta. Si llevas cartuchos, deja a seis en la última vuelta y esperarán a los rezagados. Sube a Cáceres el último.',
        gateObjective: 'a5_media',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_cumbre' },
      },
    ],
  },
  // Gangs shared out between two works under fire, a garrison among its forts, guns aimed by hand, and knowing when to leave a wall.
  m9_guerra_pacifico: {
    // It opens in March, before Bolognesi has the command.
    advisor: { name: 'Cómo se juega', guide: true },
    steps: [
      {
        id: 'select',
        text: 'Haz clic en More y después clic derecho en el círculo dorado para llevarlo. Para mover a varios, arrastra un recuadro sobre ellos.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_vigia' },
      },
      {
        id: 'cuadrillas',
        text: 'Reparte a los descargadores entre los dos círculos: trabajan solos mientras estén dentro, y cuantos más, antes acaban. Sin carbón el barco no sale; los cartuchos son para junio. Las bombas caen siempre en los mismos sitios.',
        gateObjective: 'a1_carbon',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_lleno' },
      },
      {
        id: 'reparto',
        text: 'La 7.ª División espera entre los fuertes: 24 hombres con Inclán al frente. Cada círculo pide un mínimo; los que sobren, donde creas que hará más falta. Detrás de los sacos reciben menos daño.',
        gateObjective: 'a2_cerro',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_abren_1' },
      },
      {
        id: 'canones',
        text: 'Una salva por barco. Para dar en él, pulsa el botón cuando el casco cruce el círculo del mar; antes o después cae al agua. Las granadas caen siempre en los mismos sitios de los fuertes: aparta de allí a los hombres.',
        gateObjective: 'a2_canoneo',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_canoneo' },
      },
      {
        id: 'repliegue',
        text: 'Ningún fuerte se salva. Aguanta lo que puedas y, antes de que vuele el polvorín, lleva a tu gente a Cerro Gordo: los que lleguen pelearán en el Morro.',
        gateObjective: 'a3_alba',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_alba' },
      },
      {
        id: 'cartuchos',
        text: 'Arriba, los cartuchos. En la cumbre ya no hay cajas: cada descarga los gasta y, cuando se acaban, se pelea a la bayoneta. Reúne a todos detrás de los sacos.',
        gateObjective: 'a5_cumbre',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_cumbre' },
      },
    ],
  },
  // Men found and posted, cartridges that run out, a wall that shelters, and a retreat.
  m_miraflores: {
    advisor: { name: 'Andrés A. Cáceres', portrait: 'caceres' },
    steps: [
      {
        id: 'obras',
        text: 'Reparte los picos entre los círculos dorados, cuatro en cada uno: trabajan solos mientras estén dentro. No da tiempo a las cuatro obras. El cañón de la estación se lleva como a cualquier unidad.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_plazo' },
      },
      {
        id: 'dispersos',
        gateObjective: 'a2_quebrada',
        text: 'Los que vuelven de San Juan esperan en los círculos: acércate con unos pocos hombres y se pondrán a tus órdenes. Llévalos después a las tapias, detrás del muro.',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_quebrada' },
      },
      {
        id: 'cartuchos',
        text: 'Arriba, los cartuchos: cada descarga los gasta y aquí no se fabrican. Junto a las cajas de cartuchos buenos no se gastan. Sin cartuchos, los hombres solo pelean a la bayoneta.',
        gateObjective: 'a2_al_mar',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_reparto' },
      },
      {
        id: 'tapias',
        text: 'Detrás de las tapias y los reductos tu gente recibe la mitad del daño, y donde acabaste el foso y los sacos, un tercio: deja que se acerquen. Sal solo cuando toque cargar, y vuelve enseguida.',
        gateObjective: 'a3_linea',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_contra1' },
      },
      {
        id: 'cananas',
        text: 'Las cajas que llegan no sirven. Las cananas de los caídos tienen un aro claro: pasa por encima con cualquier hombre y sus cartuchos se suman a la reserva.',
        gateObjective: 'a4_cananas',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_aguantar' },
      },
    ],
  },
  // An ambush prepared by hand, and then a campaign fought from the heights.
  m_brena: {
    advisor: { name: 'Andrés A. Cáceres', portrait: 'caceres' },
    steps: [
      {
        id: 'piedras',
        text: 'Reparte a los comuneros entre los círculos dorados: cuatro al saliente, tres a la pirca pasado el puente. Trabajan solos mientras estén dentro.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_trinchera' },
      },
      {
        id: 'emboscada',
        text: 'Quien está en un escondite no se ve ni dispara. Cuando la columna pase bajo el saliente, da la orden con el botón del panel de objetivos: solo hay una carga de piedras.',
        gateObjective: 'a1_ocultos',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_ahora' },
      },
      {
        id: 'valle',
        text: 'Manda un chasqui a Huaripampa y otro a Chongos: sus vecinos se ponen a tus órdenes. Cada pueblo solo tiene tiempo para una tarea: cortar el puente, preparar la fogata o forjar lanzas. Pon a tres comuneros en su círculo.',
        gateObjective: 'a2_dias',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_dias' },
      },
      {
        id: 'columnas',
        text: 'Elige con los botones del panel dónde esperas a las columnas, y saca antes a las familias: basta un hombre en cada pueblo. Aquí no se gana: se aguanta y se sale hacia el cerro.',
        gateObjective: 'a2_llegan',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_alturas' },
      },
      {
        id: 'canonazo',
        text: 'Lleva a los de Tafur por las alturas antes de dar la señal: si el cañonazo los encuentra rodeados, la sorpresa hace medio trabajo. Los cartuchos no se fabrican; recoge los que dejan.',
        gateObjective: 'a3_fuego',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_pucara' },
      },
      {
        id: 'niebla',
        text: 'Elige por dónde apretar a Tarma con los botones del panel. No hay que destruir a la división: basta con que se vaya. Los enfermos van en camillas y nadie los toca.',
        gateObjective: 'a5_tarmatambo',
        check: { type: 'objectiveGroupCompleted', group: 'tarma' },
      },
    ],
  },
};

export function tutorialForMission(missionId: string): TutorialDef | undefined {
  return TUTORIALS[missionId];
}
