import { BuildingKind, UnitKind } from '../../core/types';
import type { TutorialDef } from '../types';

const buildBottom = '#ed-bottom';

/**
 * Mission tutorials, spoken by each mission's advisor. A campaign RTS teaches the basics once, in the
 * mission that opens each campaign (Caral, Tambotoco, Lima, the Junta del Cusco and Tarapacá, since any
 * campaign can be played first). The other missions only teach what they introduce: a new control, a new
 * kind of goal or a rule the objectives cannot say. The objectives say what to do and where; a step never
 * repeats them.
 */
export const TUTORIALS: Record<string, TutorialDef> = {
  m1_caral: {
    advisor: { name: 'Voz del valle' },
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
        text: 'Con obreros seleccionados, pulsa {key:buildHouse} (o el botón Vivienda) y haz clic en el suelo para construir una vivienda de quincha.',
        highlight: buildBottom,
        check: { type: 'build', buildingKind: BuildingKind.HOUSE, baseline: 'houses' },
      },
      {
        id: 'huaca',
        text: 'La Huaca de los Ídolos crece por fases, como crecerá la Pirámide Mayor. Junta caña y comida; luego selecciona la huaca, pulsa «Ampliar la huaca» y deja obreros junto a ella hasta que termine el turno de obra.',
        gateObjective: 'a1_huaca_acopio',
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
        highlight: buildBottom,
        gateObjective: 'a2_campos',
        check: { type: 'build', buildingKind: BuildingKind.FARM, baseline: 'farms' },
      },
      {
        id: 'canal',
        text: 'Haz clic en la compuerta del canal del valle y ábrela: el agua corre a las chacras y el río crece.',
        gateObjective: 'a2_canal',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_canal' },
      },
      {
        id: 'storage',
        text: 'Construye un depósito comunal para guardar el excedente de la comunidad.',
        highlight: buildBottom,
        gateObjective: 'a2_troje',
        check: { type: 'build', buildingKind: BuildingKind.MILL, baseline: 'mills' },
      },
      {
        id: 'nets',
        text: 'Selecciona el depósito comunal y pulsa «Redes de Algodón»: el algodón del valle se convierte en redes para Áspero.',
        gateObjective: 'a2_redes',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_redes' },
      },
      {
        id: 'pyramid',
        text: 'Manda obreros a las canteras con clic derecho sobre la piedra: la llevan solos al depósito comunal más cercano. Un depósito junto a las canteras acorta el camino. La obra empieza cuando la piedra, la madera y la comida están guardadas.',
        gateObjective: 'a3_acopio',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_acopio' },
      },
      {
        id: 'works',
        text: 'Haz clic en el emplazamiento de la Pirámide Mayor y pulsa «Iniciar construcción». Mantén obreros en la obra: cada turno toma la piedra, la madera y la comida del depósito comunal, y si falta algo la construcción se detiene hasta reponerlo.',
        gateObjective: 'a3_obra_terreno',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_obra_terreno' },
      },
    ],
  },
  // The four-act oracle: offerings, the two temple works, holding the plaza, the fair and the research.
  m2_chavin: {
    advisor: { name: 'Voz de los peregrinos' },
    steps: [
      {
        id: 'site',
        text: 'Chavín se levanta con ofrendas y trabajo, no con tropas: lleva un obrero al centro ceremonial; el círculo dorado marca el sitio.',
        check: { type: 'approachSite', radius: 18, unitKind: UnitKind.WORKER },
      },
      {
        id: 'offer',
        text: 'Para ofrendar, deja el obrero junto al Edificio B, haz clic sobre el templo y pulsa «Entregar materiales» en su ficha. La comida sale de tu reserva y la barra del objetivo avanza.',
        gateObjective: 'a1_ofrenda',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_ofrenda' },
      },
      {
        id: 'depot',
        text: 'La obra necesita un Depósito: con obreros seleccionados, constrúyelo cerca del templo. Allí se guardan la comida, la madera y la piedra del proyecto.',
        highlight: buildBottom,
        gateObjective: 'a2_deposito',
        check: { type: 'build', buildingKind: BuildingKind.MILL, baseline: 'mills' },
      },
      {
        id: 'fields',
        text: 'Prepara dos andenes junto al campamento: la comida sostiene a la cuadrilla y a los peregrinos durante los turnos de obra.',
        highlight: buildBottom,
        gateObjective: 'a2_campos',
        check: { type: 'build', buildingKind: BuildingKind.FARM, baseline: 'farms' },
      },
      {
        id: 'works',
        text: 'Selecciona el Edificio B y pulsa «Iniciar construcción» cuando el Depósito tenga piedra, madera y comida. Mantén obreros en la obra: cada turno consume lo guardado y, si falta algo, la construcción se detiene.',
        gateObjective: 'a2_obra_plataforma',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_obra_plataforma' },
      },
      {
        id: 'pilgrimage',
        text: 'Acoger peregrinos es un turno de trabajo: mantén un obrero dentro del círculo de la Plaza Circular y comida en el Depósito. Si el Depósito se vacía, la acogida se detiene hasta reponerla.',
        gateObjective: 'a2_peregrinaje',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_peregrinaje' },
      },
      {
        id: 'feria',
        text: 'La feria es un edificio nuevo: con obreros seleccionados, búscala en la barra inferior y colócala dentro de la marca al este del templo, en el camino de los peregrinos.',
        highlight: buildBottom,
        gateObjective: 'a2_feria',
        check: { type: 'build', buildingKind: BuildingKind.MARKET, baseline: 'markets' },
      },
      {
        id: 'research',
        text: 'Las mejoras se investigan en un edificio: selecciona el Campamento de peregrinos y pulsa «Peregrinaje al Lanzón» en su ficha. Mientras investiga, el edificio sigue funcionando.',
        gateObjective: 'a3_intercambio',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_intercambio' },
      },
      {
        id: 'newtemple',
        text: 'El Templo Nuevo se inicia desde la ficha del Edificio A, igual que el Viejo: reúne materiales en el Depósito y mantén la cuadrilla en los dos turnos de obra.',
        gateObjective: 'a3_obra_cuerpo',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_obra_portada' },
      },
      {
        id: 'great',
        text: 'La gran peregrinación es más numerosa: mantén obreros en la Plaza Circular y comida en el Depósito; si se vacía, la acogida se detiene.',
        gateObjective: 'a3_peregrinaje',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_peregrinaje' },
      },
      {
        id: 'record',
        text: 'Recorre las cinco fichas del centro con un obrero cerca de cada monumento; el último peregrinaje cierra el ciclo documentado.',
        gateObjective: 'a4_registro',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_registro' },
      },
    ],
  },
  // What is new on the north coast: the canal gate, a monument raised from the Depósito's stock, holding a
  // plaza with the whole army, and the elite exchange as a trade at the urban core.
  m3_moche_recuay: {
    advisor: { name: 'Voz de los valles moche' },
    steps: [
      {
        id: 'canal',
        text: 'En la costa el agua manda: haz clic en la compuerta del canal y ábrela desde su ficha. Sin agua, las chacras del valle no producen.',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_canal' },
      },
      {
        id: 'deposito',
        text: 'La obra necesita un Depósito: constrúyelo junto al campamento. Allí se guardan la piedra, la madera y la comida de la Luna.',
        gateObjective: 'a2_deposito',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_deposito' },
      },
      {
        id: 'acopio',
        text: 'La piedra sale de las canteras del sureste (el círculo dorado); la madera y la comida, del valle. Reúne 260 de piedra, 100 de madera y 80 de comida en el Depósito.',
        gateObjective: 'a2_acopio',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_acopio' },
      },
      {
        id: 'obra',
        text: 'Cuando el acopio esté completo, selecciona la Huaca de la Luna y pulsa «Iniciar construcción». Mantén obreros en el círculo: cada turno toma la piedra, la madera y la comida del Depósito, y si falta algo la obra se detiene.',
        gateObjective: 'a2_obra_relleno',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_obra_relleno' },
      },
      {
        id: 'relleno',
        text: 'El primer turno rellena el templo viejo. El segundo levanta el templo nuevo y sus frisos: mantén la cuadrilla en la obra y el Depósito lleno.',
        gateObjective: 'a2_obra_templo',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_obra_templo' },
      },
      {
        id: 'plaza',
        text: 'Las incursiones recuay llegan por la quebrada del sureste. Pulsa {key:selectArmy} para seleccionar a todo tu ejército y haz clic derecho dentro del círculo de la plaza: quien está dentro cuenta para sostenerla.',
        gateObjective: 'obj_huacas',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_huacas' },
      },
      {
        id: 'metalurgia',
        text: 'La metalurgia moche se trabaja en el cuartel: investiga allí la metalurgia moche antes del intercambio.',
        gateObjective: 'a4_metalurgia',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_metalurgia' },
      },
      {
        id: 'feria',
        text: 'Abre la Plaza de intercambio junto al núcleo urbano, en la marca dorada. Allí se sostiene el trueque con la sierra.',
        gateObjective: 'a4_feria',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_feria' },
      },
      {
        id: 'trade',
        text: 'Lleva 250 de bienes (plata) al núcleo urbano, entre los talleres, y pulsa «Entregar materiales». El intercambio mayor de 400 se entrega en la plaza de las huacas y es un objetivo secundario.',
        gateObjective: 'obj_intercambio',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_intercambio' },
      },
    ],
  },
  // The first network mission: the capital's works, provincial centres on marked nodes, and camera shortcuts
  // for a spread-out map.
  m4_wari: {
    advisor: { name: 'Voz de los Andes' },
    steps: [
      {
        id: 'idle',
        text: 'La red se sostiene con suministros: que ningún obrero quede parado. Pulsa {key:nextIdleWorker} para saltar al siguiente obrero ocioso, o Ctrl + {key:nextIdleWorker} para seleccionarlos a todos.',
        check: { type: 'elapsed', seconds: 14 },
      },
      {
        id: 'obra',
        text: 'Moraduchayuq crece con turnos de trabajo y entregas: mantén obreros dentro del círculo de la obra (comen de tu depósito; si se vacía, la obra se detiene) y, para la piedra, abre la ficha de Moraduchayuq con un obrero al lado y pulsa «Entregar materiales».',
        gateObjective: 'a2_desmonte',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_obra' },
      },
      {
        id: 'network',
        text: 'Wari no conquista ciudades: une centros. Los nodos de la frontera están marcados en el mapa y en el minimapa; con tus obreros, levanta un centro provincial (en la barra inferior) en cada uno.',
        highlight: buildBottom,
        gateObjective: 'obj_red',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_red' },
      },
      {
        id: 'frontier',
        text: 'Un enclave se sostiene con presencia y comida: deja dos unidades en el círculo y mantén la despensa llena, porque comen mientras dura. Con la sequía, más andenes o los canales de regadío del centro ayudan. Usa {key:centerBase} para volver a tu ciudad.',
        gateObjective: 'obj_frontera',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_frontera' },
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
        highlight: buildBottom,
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
        id: 'huanacaure',
        text: 'Lleva a alguien junto a la huaca, haz clic sobre ella y pulsa «🔎 Visitar» en su ficha.',
        gateObjective: 'a2_huanacaure',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_huanacaure' },
      },
      {
        id: 'agua',
        text: 'Los ayllus del valle salen a tu encuentro: pulsa {key:selectArmy}, mantén a tu gente dentro del círculo dorado de Huanacaure y haz clic derecho sobre ellos para defenderte. Cuando hayas resistido la oleada, haz clic en la compuerta de la acequia y pulsa «💧 Abrir compuerta»: el agua se desvía a tus campos y, sin ella, los alcabizas cederán.',
        gateObjective: 'a3_oleada',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_acequia' },
      },
      {
        id: 'entregas',
        text: 'Inticancha crece con entregas: junta maíz y madera, lleva un obrero a la plaza, haz clic en la ficha de Inticancha y pulsa «Entregar materiales». Luego un último turno de obra levanta las canchas.',
        gateObjective: 'a4_maiz',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_canchas' },
      },
    ],
  },
  // The Inca campaign’s first battle: select the army, control groups and attack-move.
  m5_yahuar_pampa: {
    advisor: { name: 'Cusi Yupanqui', portrait: 'cusi_yupanqui' },
    steps: [
      {
        id: 'pircas',
        text: 'Tus obreros levantan las pircas. Junta piedra, selecciónalos, elige «Pirca» en Defensa y arrastra una línea dentro del círculo de Carmenca: cada tramo es una obra que ellos construyen. Deja algún hueco para salir a pelear.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_pircas' },
      },
      {
        id: 'army',
        gateObjective: 'obj_defend',
        text: 'Es tu primera batalla abierta: pulsa {key:selectArmy} para seleccionar a todo el ejército, o haz doble clic en un guerrero para elegir a todos los de su tipo.',
        check: { type: 'selectUnit', unitKind: UnitKind.SOLDIER },
      },
      {
        id: 'groups',
        text: 'Guarda tus tropas en grupos: con ellas seleccionadas pulsa Ctrl + 1, y luego 1 para recuperarlas al instante. Así cubres el noroeste y el oeste a la vez.',
        check: { type: 'elapsed', seconds: 14 },
      },
      {
        id: 'counter',
        text: 'Para contraatacar sin detenerte ante cada enemigo, usa Atacar-mover: Ctrl + clic derecho en el campamento chanca. Tus tropas pelean con lo que encuentren por el camino.',
        gateObjective: 'obj_kill',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_kill' },
      },
    ],
  },
  // Heroes, winning a siege by cutting the water, and holding for a surrender.
  m6_chimu_inca: {
    advisor: { name: 'Túpac Yupanqui', portrait: 'tupac_yupanqui' },
    steps: [
      {
        id: 'hero',
        text: 'Un héroe es más que un guerrero: selecciona a Túpac Yupanqui y mira su ficha. Si cae, la campaña se pierde; mantenlo detrás de la primera línea.',
        check: { type: 'selectUnit', unitKind: UnitKind.INCA_WARRIOR },
      },
      {
        id: 'canal',
        text: 'Los campos de Chan Chan viven del riego. Lleva piedra a la bocatoma, deja obreros en el dique hasta que lo levanten, y luego abre la ficha del canal y cierra la compuerta. Un asedio puede ganarse sin asaltar los muros.',
        gateObjective: 'a2_piedra',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_canal' },
      },
      {
        id: 'rendicion',
        text: 'La rendición se recibe, no se arranca: deja al menos cuatro unidades dentro del círculo de Chan Chan y mantenlas hasta que el contador llegue al final.',
        gateObjective: 'obj_rendicion',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_rendicion' },
      },
    ],
  },
  // Formations for an open field, and a capture held inside a ring instead of a demolition.
  m6b_guerra_civil: {
    advisor: { name: 'Atahualpa', portrait: 'atahualpa' },
    steps: [
      {
        id: 'qollqas',
        text: 'El ejército marcha de depósito en depósito: recoge maíz con los obreros (bayas y caza junto al campamento), llévalos a la terraza de las qollqas y usa «Entregar materiales» en su ficha.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_maiz' },
      },
      {
        id: 'formation',
        text: 'Antes de la batalla, elige la formación: con el ejército seleccionado pulsa «Formación» para pasar de caja a línea o dispersa. En la pampa, la línea aprovecha a todos tus guerreros.',
        // The march opens once the qollqas stand (Act I's deliveries and work turn were taught in Yahuar Pampa).
        gateObjective: 'obj_avanzar',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_avanzar' },
      },
      {
        id: 'captura',
        text: 'Capturar no es destruir: el centro de Huáscar queda en pie. Lleva tus tropas al círculo y sostenlas allí; si las mandas al ataque, saldrán de él.',
        gateObjective: 'obj_captura',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_captura' },
      },
    ],
  },
  // The Viceroyalty campaign’s opener: selection and orders, heritage cards, work turns, placing a building,
  // deliveries and stances (a player may start the saga here).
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
        text: 'Los lugares importantes tienen ficha: lleva una unidad a la Plaza Mayor, haz clic sobre ella y usa el botón de su ficha para trazar la ciudad.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_traza' },
      },
      {
        id: 'solares',
        text: 'Un turno de obra reparte los solares: lleva obreros al círculo dorado de la plaza y déjalos allí. Comen de tu reserva mientras trabajan; si la comida se acaba, la obra se detiene.',
        gateObjective: 'a1_solares',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_solares' },
      },
      {
        id: 'cabildo',
        text: 'Con obreros seleccionados, elige el cabildo en la barra inferior y haz clic en su solar para colocarlo. Los obreros lo levantan solos.',
        highlight: buildBottom,
        gateObjective: 'a1_cabildo',
        check: { type: 'build', buildingKind: BuildingKind.MARKET, baseline: 'markets' },
      },
      {
        id: 'entregas',
        text: 'La ciudad crece con entregas: junta madera y piedra, lleva un obrero a la plaza, haz clic en la ficha de la Plaza Mayor y pulsa «Entregar materiales». Luego un último turno de obra la levanta.',
        gateObjective: 'a2_madera',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_obra' },
      },
      {
        id: 'cerco',
        text: 'Durante el cerco, cambia la postura de tus tropas en su ficha: «Defensivo» las mantiene en la plaza en vez de perseguir a los guerreros de Quizu.',
        gateObjective: 'a3_cerco',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_cerco' },
      },
    ],
  },
  // Supplying an army, holding a fortress with a unit count, guarding a work turn, and a siege that eats food.
  m_cusco_1536: {
    advisor: { name: 'Manco Inca', portrait: 'manco_inca' },
    steps: [
      {
        id: 'qollqas',
        text: 'Un ejército se sostiene con sus depósitos: recoge maíz con los obreros (bayas y caza junto al campamento), llévalos a la terraza de las qollqas y usa «Entregar materiales» en su ficha.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_maiz' },
      },
      {
        id: 'sacsay',
        text: 'Una fortaleza se ocupa con número: el círculo dorado cuenta cuántas unidades tienes dentro. Lleva al menos seis y no las saques para perseguir.',
        gateObjective: 'a2_sacsay',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_sacsay' },
      },
      {
        id: 'pircas',
        text: 'Los jinetes salen contra la obra: deja a tus guerreros junto a los obreros de la pirca mientras alzan la línea y cavan los hoyos.',
        gateObjective: 'a3_pircas',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_pircas' },
      },
      {
        id: 'cerco',
        text: 'El cerco consume comida mientras dura: vigila la reserva en la barra superior. Si se vacía, el cerco se detiene hasta reponerla.',
        gateObjective: 'a3_cerco',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_cerco' },
      },
    ],
  },
  // Supplying a defence with stone, defensive stance on a wall, guarding a work turn and queued waypoints.
  m_vilcabamba: {
    advisor: { name: 'Curi Paucar', portrait: 'curi_paucar' },
    steps: [
      {
        id: 'galgas',
        text: 'Una cresta se defiende con piedra: extrae piedra con los obreros (la cantera junto al campamento), llévalos al parapeto de Huayna Pucará y usa «Entregar materiales» en su ficha.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_piedra' },
      },
      {
        id: 'huayna',
        text: 'Defender un pucará es aguantar dentro: selecciona a tus guerreros y ponlos en postura «Defensivo» para que no abandonen la muralla.',
        gateObjective: 'a2_huayna',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_huayna' },
      },
      {
        id: 'fardos',
        text: 'La corte no sale con las manos vacías: lleva comida a la ramada de los fardos y deja guerreros junto a los cargadores en postura «Agresivo»; en «Defensivo» no salen a proteger a los obreros.',
        gateObjective: 'a3_fardos',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_fardos' },
      },
      {
        id: 'evacua',
        text: 'Una retirada también se gana: marca el camino con clic derecho y encola los tramos con Shift + clic derecho, para que la columna siga la ruta de la selva sin detenerse.',
        gateObjective: 'a3_evacua',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_evacua' },
      },
    ],
  },
  // Training units at a barracks with a rally point, supplying a work by delivery and guarding a work turn.
  m7_tupac_amaru: {
    advisor: { name: 'Micaela Bastidas', portrait: 'micaela_bastidas' },
    steps: [
      {
        id: 'cuartel',
        text: 'La rebelión se arma: con obreros seleccionados levanta un cuartel, luego selecciónalo y pulsa una unidad en su ficha para instruirla. Con Shift + clic derecho fijas dónde se reúnen.',
        highlight: buildBottom,
        check: { type: 'build', buildingKind: BuildingKind.BARRACKS, baseline: 'barracks' },
      },
      {
        id: 'viveres',
        text: 'Una rebelión come antes de marchar: recoge comida con los obreros, llévalos a la ramada de Tungasuca y usa «Entregar materiales» en su ficha. Después déjalos allí para que armen las cargas.',
        gateObjective: 'a1_viveres',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_acopio' },
      },
      {
        id: 'trincheras',
        text: 'Un cerco se cava: lleva piedra a la línea frente al Cusco y entrégala en su ficha. Mientras los obreros alzan las pircas, deja milicianos junto a ellos en postura «Agresivo» para que salgan a protegerlos.',
        gateObjective: 'a3_piedra',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_trincheras' },
      },
    ],
  },
  // The Independence campaign’s opener: orders, the Junta’s heritage card, training, supplying the columns by
  // delivery and guarding a work turn.
  m_junta_cusco: {
    advisor: { name: 'Mateo Pumacahua', portrait: 'pumacahua' },
    steps: [
      {
        id: 'select',
        text: 'Selecciona la infantería de la Junta: haz clic en un soldado o arrastra un recuadro. Clic derecho en el suelo para moverla; sobre un enemigo, para atacar.',
        check: { type: 'selectUnit', unitKind: UnitKind.SOLDIER },
      },
      {
        id: 'cabildo',
        text: 'El Cabildo tiene ficha: lleva una unidad junto a él, haz clic sobre el edificio y pulsa el botón de su ficha para reunir la Junta.',
        highlight: buildBottom,
        check: { type: 'objectiveCompleted', objectiveId: 'a1_cabildo' },
      },
      {
        id: 'cuartel',
        text: 'Con obreros seleccionados, levanta un cuartel desde la barra inferior. Después selecciónalo y pulsa una unidad para instruir milicias.',
        gateObjective: 'a1_cuartel',
        check: { type: 'build', buildingKind: BuildingKind.BARRACKS, baseline: 'barracks' },
      },
      {
        id: 'viveres',
        text: 'Una expedición come antes de marchar: recoge comida con los obreros, llévalos a la ramada y usa «Entregar materiales» en su ficha. Después déjalos allí para que armen las cargas.',
        gateObjective: 'a1_viveres',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_expedicion' },
      },
      {
        id: 'bateria',
        text: 'Una batería se cava: lleva piedra a la orilla del Llalli y entrégala en su ficha. Mientras los obreros alzan el parapeto, deja tropa junto a ellos en postura «Agresivo» para que salga a protegerlos.',
        gateObjective: 'a3_piedra',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_bateria' },
      },
    ],
  },
  // Fast fragile raiders, provisions carried to the Plaza Mayor, a proclamation made from a heritage card and
  // the siege battery raised by a delivery and a work turn.
  m_lima_1821: {
    advisor: { name: 'José de San Martín', portrait: 'san_martin' },
    steps: [
      {
        id: 'montoneras',
        text: 'Las montoneras son rápidas y frágiles: úsalas para cortar caminos, no para batallas campales. Haz doble clic en una para seleccionarlas todas.',
        check: { type: 'selectUnit', unitKind: UnitKind.PATRIOTA_MONTONERA },
      },
      {
        id: 'viveres',
        text: 'Una capital cercada pasa hambre: recoge comida con los obreros, llévalos a la Plaza Mayor y usa «Entregar materiales» en su ficha.',
        gateObjective: 'a2_viveres',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_viveres' },
      },
      {
        id: 'plaza',
        text: 'Proclamar es usar una ficha: lleva una unidad a la Plaza Mayor, haz clic sobre ella y pulsa el botón de su ficha. No hace falta asaltar la ciudad.',
        gateObjective: 'a2_plaza',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_plaza' },
      },
      {
        id: 'bateria',
        text: 'Un sitio se cava: lleva piedra a las obras frente al Callao y entrégala en su ficha. Mientras los obreros levantan la batería, deja la infantería delante en postura «Defensivo» para recibir la salida de La Mar.',
        gateObjective: 'a3_piedra',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_bateria' },
      },
    ],
  },
  // The army's rations and the bivouac's firewood carried by deliveries and work turns, a cavalry-only hold,
  // and following a unit with the camera on a long march. Bolívar commanded at Junín and led the march south;
  // Sucre's infantry did not fight in the charge.
  m8_independencia: {
    advisor: { name: 'Simón Bolívar', portrait: 'bolivar' },
    steps: [
      {
        id: 'viveres',
        text: 'Un ejército come antes de marchar: recoge comida con los obreros, llévalos a las raciones del campamento y usa «Entregar materiales» en su ficha. Después déjalos allí para que levanten el campamento de la revista.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_revista' },
      },
      {
        id: 'charge',
        text: 'Junín es solo de caballería y sin disparos: la carga realista se resiste sosteniendo el círculo, no persiguiendo. Pon la caballería en «Defensivo» para que no se disperse.',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_junin' },
      },
      {
        id: 'march',
        text: 'Para la marcha a Ayacucho, sigue a tu columna con {key:followUnit}: la cámara acompaña a la unidad seleccionada hasta que vuelvas a pulsarla.',
        gateObjective: 'obj_marcha',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_marcha' },
      },
      {
        id: 'vivac',
        text: 'Los obreros marchan con el ejército: corta leña en la pampa, llévala al vivac y entrégala en su ficha. Mientras lo levantan, deja infantería delante en postura «Defensivo»: los realistas hostigan el campamento.',
        gateObjective: 'a3_lena',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_vivac' },
      },
    ],
  },
  // Artillery batteries on marked points, and screening them against sorties.
  m_real_felipe: {
    advisor: { name: 'Bartolomé Salom', portrait: 'salom' },
    steps: [
      {
        id: 'baterias',
        text: 'Una batería se levanta con piedra: tus obreros la extraen y la llevan a la obra de Bellavista, marcada en el mapa. Con la piedra entregada, mantén obreros en la obra para emplazar los cañones; comen mientras trabajan.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_bateria' },
      },
      {
        id: 'bloqueo',
        text: 'El bloqueo es naval, pero la playa se cubre desde tierra: lleva al menos dos cañones al círculo junto a la bahía y mantenlos allí.',
        gateObjective: 'a2_bloqueo',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_bloqueo' },
      },
      {
        id: 'salidas',
        text: 'Rodil saldrá contra la batería avanzada mientras la levantas: deja la infantería entre el fuerte y los obreros, en postura «Defensivo», para que no persiga a las salidas hasta los cañones del fuerte.',
        gateObjective: 'a3_bateria',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_bateria' },
      },
      {
        id: 'capitulacion',
        text: 'La capitulación se fuerza con hambre: mantén ocho unidades en el círculo del Real Felipe. El ejército consume comida mientras sostiene el cerco; no la gastes antes.',
        gateObjective: 'a4_capitulacion',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_capitulacion' },
      },
    ],
  },
  // The Republic campaign’s opener: orders, holding a ring, and clearing a contested position.
  m_tarapaca: {
    advisor: { name: 'Andrés A. Cáceres', portrait: 'caceres' },
    steps: [
      {
        id: 'select',
        text: 'Selecciona a los defensores: haz clic en uno o arrastra un recuadro. Clic derecho en el suelo para moverlos; sobre un enemigo, para atacar. {key:selectArmy} selecciona a todo el ejército.',
        check: { type: 'selectUnit', unitKind: UnitKind.REPUBLICA_DEFENSOR },
      },
      {
        id: 'pueblo',
        text: 'Sostener una posición es estar dentro del círculo dorado con suficientes unidades. El contador solo avanza mientras la mantienes; si la pierdes, vuelve a cero.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_pueblo' },
      },
      {
        id: 'alturas',
        text: 'Reconquistar es despejar: mientras quede un enemigo dentro del círculo, la posición no es tuya. Usa Atacar-mover (Ctrl + clic derecho) para limpiar las alturas.',
        gateObjective: 'a2_alturas',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_alturas' },
      },
      {
        id: 'rancho',
        text: 'En la pausa, los obreros recogen comida en los huertos del oasis y la guardan en el cuartel. Con el círculo del rancho activo, abre su ficha en el mapa y entrega las raciones; luego mantén obreros en el rancho mientras se levanta. Comen mientras trabajan.',
        gateObjective: 'a3_viveres',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_rancho' },
      },
      {
        id: 'convoy',
        text: 'La retirada necesita víveres: entrega comida en el convoy del camino de la sierra y arma las cargas con obreros. Después lleva a Cáceres por el camino hacia Arica; la línea lo cubre.',
        gateObjective: 'a4_viveres',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_convoy' },
      },
    ],
  },
  // Arica teaches a fort that fights, and sappers who work instead of fighting.
  m9_guerra_pacifico: {
    advisor: { name: 'Francisco Bolognesi', portrait: 'bolognesi' },
    steps: [
      {
        id: 'battery',
        text: 'El fuerte cubre el puerto: su cañón dispara a las oleadas. Lleva fusileros junto a él y no dejes que lo asalten.',
        highlight: buildBottom,
        check: { type: 'unitNearEntity', entityTag: 'puerto', unitKind: UnitKind.RIFLEMAN, radius: 8 },
      },
      {
        id: 'parlamento',
        text: 'Los zapadores son obreros: no los mandes al combate. Su trabajo es revisar y cebar las minas que sembró Elmore antes del asalto.',
        check: { type: 'elapsed', seconds: 12 },
      },
      {
        id: 'minas',
        text: 'Lleva dos obreros a la marca de las minas, en el acceso del este, y sostén el trabajo hasta que esté listo.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_minas' },
      },
      {
        id: 'parapetos',
        text: 'Los parapetos se levantan con piedra: extráela con obreros, abre la ficha de los fuertes del Este en el mapa y entrégala. Después mantén obreros en la obra hasta que el parapeto esté en pie; comen mientras trabajan.',
        gateObjective: 'a1_piedra',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_fuertes' },
      },
      {
        id: 'morro',
        text: 'La última línea es la cumbre del Morro: lleva la piedra a su parapeto y levántalo antes del alba. Cuando empiece el asalto, sube la guarnición a la cumbre y no la bajes.',
        gateObjective: 'a3_piedra',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_parapeto' },
      },
    ],
  },
  // Building a line of redoubts, and a reserve held in a control group.
  m_miraflores: {
    advisor: { name: 'Andrés A. Cáceres', portrait: 'caceres' },
    steps: [
      {
        id: 'reductos',
        text: 'Una línea defensiva se construye por tramos: con obreros seleccionados, levanta un reducto en cada punto marcado. El minimapa señala el siguiente que falta.',
        highlight: buildBottom,
        check: { type: 'objectiveCompleted', objectiveId: 'a1_reductos' },
      },
      {
        id: 'fajina',
        text: 'La fajina es madera: los obreros la cortan en las arboledas y la guardan en el centro. Con el círculo de la trinchera activo, abre su ficha en el mapa y entrega la madera; luego mantén obreros en la obra mientras se cierra. Comen mientras trabajan.',
        gateObjective: 'a2_fajina',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_trinchera' },
      },
      {
        id: 'reserva',
        text: 'Muchos defensores son reservistas: guarda a los veteranos en un grupo (Ctrl + 2) y llévalos al tramo que ceda, en vez de mover toda la línea.',
        gateObjective: 'a3_linea',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_linea' },
      },
      {
        id: 'ambulancia',
        text: 'Cuando la línea cede, la ambulancia del camino de Lima necesita víveres y manos: entrega la comida desde su ficha, mantén obreros allí y lleva después a Cáceres, lejos de la caballería, hasta el camino de Lima.',
        gateObjective: 'a4_viveres',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_retirada' },
      },
    ],
  },
  // A network of communities, and an ambush staged with stances.
  m_brena: {
    advisor: { name: 'Andrés A. Cáceres', portrait: 'caceres' },
    steps: [
      {
        id: 'comunidades',
        text: 'En la Breña la fuerza son las comunidades: levanta una vivienda en cada comunidad marcada para sumarla a la red. Dan apoyo, comida y terreno.',
        highlight: buildBottom,
        check: { type: 'objectiveCompleted', objectiveId: 'a1_comunidades' },
      },
      {
        id: 'galgas',
        text: 'Las galgas son piedra: los obreros la sacan de las canteras y la guardan en el centro. Con el círculo de las galgas activo, abre su ficha en el mapa y entrega la piedra; luego mantén obreros en la ladera mientras las amontonan. Comen mientras trabajan.',
        gateObjective: 'a2_piedra',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_obra' },
      },
      {
        id: 'emboscada',
        text: 'Una emboscada espera: pon a tus tropas en postura «Pasivo» dentro del paso para que no salgan a perseguir antes de tiempo, y cámbiala a «Agresivo» cuando la columna chilena entre.',
        gateObjective: 'a2_galgas',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_galgas' },
      },
      {
        id: 'acopio',
        text: 'Tras Concepción, las comunidades abastecen a las montoneras: entrega la comida en el acopio desde su ficha, mantén obreros allí para armar las cargas y luego sal a hostigar la columna que se retira hacia La Oroya.',
        gateObjective: 'a4_viveres',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_oroya' },
      },
    ],
  },
};

export function tutorialForMission(missionId: string): TutorialDef | undefined {
  return TUTORIALS[missionId];
}
