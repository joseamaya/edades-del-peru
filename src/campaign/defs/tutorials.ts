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
        highlight: buildCard(BuildingKind.HOUSE),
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
        highlight: buildCard(BuildingKind.FARM),
        gateObjective: 'a2_campos',
        check: { type: 'build', buildingKind: BuildingKind.FARM, baseline: 'farms' },
      },
      {
        id: 'canal',
        text: 'Haz clic en la compuerta del canal del valle y ábrela: el agua corre a las chacras y el río crece.',
        highlight: `[data-tutorial="${tutorialTarget.canal('gate')}"]`,
        gateObjective: 'a2_canal',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_canal' },
      },
      {
        id: 'storage',
        text: 'Construye un depósito comunal para guardar el excedente de la comunidad.',
        highlight: buildCard(BuildingKind.MILL),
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
  // The four-act construction: the community, the first mound, the water, the plazas and the oracle.
  m2_chavin: {
    advisor: { name: 'Voz de la comunidad' },
    steps: [
      {
        id: 'crew',
        text: 'Somos una comunidad constructora: selecciona a tus obreros para empezar. No hay peregrinos ni ejército al comienzo.',
        check: { type: 'selectUnit', unitKind: UnitKind.WORKER },
      },
      {
        id: 'site',
        text: 'Explora la terraza ceremonial entre el Wacheqsa y el Mosna: lleva un obrero al círculo dorado del sitio.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_explorar' },
      },
      {
        id: 'depot',
        text: 'La obra necesita un Depósito: con obreros seleccionados, constrúyelo cerca del sitio. Allí se guardan la piedra, la madera y los alimentos de cada turno.',
        highlight: buildCard(BuildingKind.MILL),
        gateObjective: 'a1_deposito',
        check: { type: 'build', buildingKind: BuildingKind.MILL, baseline: 'mills' },
      },
      {
        id: 'stone',
        text: 'La piedra sale de la cantera de la ladera: llévala al Depósito junto con madera y comida hasta reunir lo que pide la obra.',
        gateObjective: 'a1_acopio',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_acopio' },
      },
      {
        id: 'mound',
        text: 'Selecciona el Edificio B y pulsa «Iniciar el montículo». Mantén obreros en la obra: cada turno consume lo guardado y, si falta algo, la construcción se detiene.',
        gateObjective: 'a1_monticulo',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_monticulo' },
      },
      {
        id: 'water',
        text: 'El agua de lluvia debe drenar: haz clic en la compuerta del canal y ábrela desde su ficha antes de continuar la obra.',
        gateObjective: 'a2_canal',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_canal' },
      },
      {
        id: 'gallery',
        text: 'Las galerías son el interior del templo: mantén un obrero en su entrada y comida en el Depósito para despejarlas y ventilarlas.',
        gateObjective: 'a2_galeria',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_galeria' },
      },
      {
        id: 'chacras',
        text: 'Prepara dos chacras junto a la comunidad: la comida sostiene a la cuadrilla durante los turnos.',
        highlight: buildCard(BuildingKind.FARM),
        gateObjective: 'a2_chacras',
        check: { type: 'build', buildingKind: BuildingKind.FARM, baseline: 'farms' },
      },
      {
        id: 'plaza',
        text: 'Con piedra fina y cantería investigada, selecciona la Plaza Circular y pulsa «Construir la Plaza Circular».',
        gateObjective: 'a3_plaza',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_plaza' },
      },
      {
        id: 'lanzon',
        text: 'Lleva al especialista ritual y a un obrero a la Galería del Lanzón: el oráculo no es una tecnología, es un espacio del templo.',
        gateObjective: 'a3_lanzon',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_lanzon' },
      },
      {
        id: 'pututos',
        text: 'Reúne a la comunidad en la plaza con el especialista para el toque de pututos: el sonido de caracola es una abstracción del juego.',
        gateObjective: 'a4_pututos',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_pututos' },
      },
      {
        id: 'record',
        // The tour is optional flavour; the step follows the final works so it never blocks the tutorial.
        text: 'Si quieres, recorre las cinco fichas del centro con un obrero cerca de cada monumento. Luego sostén el mantenimiento final y el cierre documentado.',
        gateObjective: 'a4_mantenimiento',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_mantenimiento' },
      },
    ],
  },
  // What is new on the north coast: the canal gate, the adobe chain, two phased huacas, a growing city and
  // the exchange of the workshops' goods.
  m3_moche_recuay: {
    advisor: { name: 'Voz de los valles moche' },
    steps: [
      {
        id: 'canal',
        text: 'En la costa el agua manda: sigue el río hasta la toma, haz clic en la compuerta y ábrela desde su ficha. Sin agua, las chacras del valle no producen.',
        highlight: `[data-tutorial="${tutorialTarget.canal('gate')}"]`,
        check: { type: 'objectiveCompleted', objectiveId: 'obj_canal' },
      },
      {
        id: 'acequia',
        text: 'La acequia de la comunidad reparte el agua del canal: ábrela desde la ficha del canal y lleva una unidad a su compuerta.',
        gateObjective: 'a1_acequia',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_acequia' },
      },
      {
        id: 'campos',
        text: 'Siembra tres chacras junto a la acequia, dentro del círculo dorado: el riego llega a las parcelas cercanas al cauce y todas comparten el caudal.',
        gateObjective: 'a1_campos',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_campos' },
      },
      {
        id: 'deposito',
        text: 'La obra necesita un Depósito: constrúyelo junto al campamento. Allí se guardan los adobes, la madera y la comida de las huacas.',
        gateObjective: 'a1_deposito',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_deposito' },
      },
      {
        id: 'arcilla',
        text: 'Las huacas son de adobe: extrae arcilla y tierra de la cantera marcada (el círculo dorado del mapa), no de canteras de piedra.',
        gateObjective: 'a2_arcilla',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_arcilla' },
      },
      {
        id: 'barro',
        text: 'Lleva dos obreros a la cantera y mantén el círculo: preparan el barro y moldean la primera hornada. Los adobes se secan al sol.',
        gateObjective: 'a2_barro',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_barro' },
      },
      {
        id: 'acopio',
        text: 'Reúne adobes, madera y comida en el Depósito para la obra monumental.',
        gateObjective: 'a2_acopio',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_acopio' },
      },
      {
        id: 'luna',
        text: 'Selecciona la Huaca de la Luna y pulsa «Iniciar construcción». Mantén la cuadrilla en el círculo: cada turno toma adobes, madera y comida del Depósito; si falta algo, la obra se detiene pero no pierde lo avanzado.',
        gateObjective: 'a2_luna_relleno',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_luna_relleno' },
      },
      {
        id: 'luna_nuevo',
        text: 'El Templo Nuevo se levanta al este del Viejo. El segundo turno lo completa con sus frisos: mantén la cuadrilla y el Depósito lleno.',
        gateObjective: 'a2_luna_nuevo',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_luna_nuevo' },
      },
      {
        id: 'sol',
        text: 'La Huaca del Sol tiene su propia progresión: selecciónala y pulsa «Iniciar construcción» para su primer cuerpo.',
        gateObjective: 'a2_sol_cuerpo',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_sol_cuerpo' },
      },
      {
        id: 'ciudad',
        text: 'La ciudad crece: levanta viviendas en el sector residencial y abre el taller de cerámica en el barrio de talleres.',
        gateObjective: 'a3_viviendas',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_viviendas' },
      },
      {
        id: 'ceramica',
        text: 'La cerámica se hace, no solo se construye: selecciona el taller y pulsa «Hornear hornada de cerámica»; consume arcilla y leña. El textil se abre después.',
        gateObjective: 'a3_ceramica_lote',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_ceramica_lote' },
      },
      {
        id: 'textil',
        text: 'Teje una pieza en el taller textil desde su panel: la fibra se trabaja allí mismo.',
        gateObjective: 'a3_textil_lote',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_textil_lote' },
      },
      {
        id: 'acequia_ciudad',
        text: 'Más viviendas piden más comida: abre la acequia de la ciudad y siembra dos chacras en el sector sur. Si el caudal no alcanza, todas las chacras rinden menos.',
        gateObjective: 'a3_acequia',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_campos' },
      },
      {
        id: 'sol_cima',
        text: 'Con la ciudad en pie, corona la Huaca del Sol desde su ficha: nueva plataforma y cima.',
        gateObjective: 'a3_sol_cumbre',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_sol_cumbre' },
      },
      {
        id: 'renovacion',
        text: 'Renueva los frisos de la Luna desde su ficha y reúne a la comunidad en la plaza para la ceremonia.',
        gateObjective: 'a4_renovacion',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_renovacion' },
      },
      {
        id: 'metal',
        text: 'Construye y selecciona el taller metalúrgico; pulsa «Forjar pieza de metal». La metalurgia moche se aprende después.',
        gateObjective: 'a4_metal_lote',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_metal_lote' },
      },
      {
        id: 'trade',
        text: 'Abre la Plaza de intercambio y una segunda plaza como puesto de trueque. Forma caravanas en la Plaza y llévalas al puesto: cada llegada descarga bienes reales de tus reservas. Después entrega en el núcleo urbano la cerámica, el textil y la pieza de metal.',
        gateObjective: 'a4_llevar_comida',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_entregar_bienes' },
      },
    ],
  },
  // The first network mission: Conchopata's fields and workshops, the capital's works, provincial centres on
  // marked nodes, caravans that really supply them, and camera shortcuts for a spread-out map.
  m4_wari: {
    advisor: { name: 'Voz de los Andes' },
    steps: [
      {
        id: 'idle',
        text: 'La red se sostiene con suministros: que ningún obrero quede parado. Pulsa {key:nextIdleWorker} para saltar al siguiente obrero ocioso, o Ctrl + {key:nextIdleWorker} para seleccionarlos a todos.',
        check: { type: 'elapsed', seconds: 14 },
      },
      {
        id: 'andenes',
        text: 'Conchopata vive del campo: abre la compuerta del canal y levanta tres andenes dentro de su círculo dorado, junto al cauce que los riega.',
        gateObjective: 'a1_andenes',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_canal' },
      },
      {
        id: 'talleres',
        text: 'El depósito guarda la cosecha y los talleres la transforman: construye un depósito y los talleres estatales, y aprende allí la técnica de las vasijas.',
        gateObjective: 'a1_deposito',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_vasijas' },
      },
      {
        id: 'obra',
        text: 'Moraduchayuq crece con turnos de trabajo y entregas: mantén obreros dentro del círculo de la obra (comen de tu depósito; si se vacía, la obra se detiene) y, para la piedra, abre la ficha de Moraduchayuq con un obrero al lado y pulsa «Entregar materiales».',
        gateObjective: 'a2_desmonte',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_obra' },
      },
      {
        id: 'network',
        text: 'Wari no conquista ciudades: une centros. Los nodos están marcados en el mapa y en el minimapa; con tus obreros, levanta un centro administrativo (en la barra inferior) y su depósito en cada uno.',
        highlight: buildCard(BuildingKind.MARKET),
        gateObjective: 'a3_red',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_red' },
      },
      {
        id: 'caravana',
        text: 'Forma caravanas en un centro administrativo y envíalas al otro nodo: cada llegada descarga bienes del depósito y cuenta como abasto. La caravana debe salir del centro indicado; si no hay víveres guardados, vuelve sin descargar.',
        gateObjective: 'a3_abasto_a',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_abasto_a' },
      },
      {
        id: 'frontier',
        text: 'El enclave del sur se sostiene con presencia y abasto: envía una caravana con comida al centro de Cerro Baúl y mantén el depósito lleno, porque la administración come mientras dura la sequía. Con la sequía, más andenes o los canales de regadío ayudan. Usa {key:centerBase} para volver a tu ciudad.',
        gateObjective: 'a4_camino',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_abastecer' },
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
        id: 'hermano',
        text: 'Algunos objetivos piden a un hermano concreto. Haz clic sobre Ayar Cachi, que lleva su nombre sobre la cabeza, y envíalo con clic derecho al círculo dorado de la cueva.',
        gateObjective: 'a1_cachi',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_cachi' },
      },
      {
        id: 'huanacaure',
        text: 'Lleva a alguien junto a la huaca, haz clic sobre ella y pulsa «🔎 Visitar» en su ficha.',
        gateObjective: 'a2_huanacaure',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_huanacaure' },
      },
      {
        id: 'valle',
        text: 'Copalimayta sale a tu encuentro: pulsa {key:selectArmy}, vuelve con tu gente al círculo dorado de Huanaypata y haz clic derecho sobre sus guerreros para defenderte.',
        gateObjective: 'a3_resiste',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_resiste' },
      },
      {
        id: 'cuartel',
        text: 'Hazte fuerte antes de volver sobre los sauaseray: con obreros seleccionados levanta un Cuartel y siembra dos Chacras; haz clic derecho sobre una chacra para que la trabajen. Después haz clic en el cuartel para armar guerreros con el maíz del depósito.',
        highlight: buildCard(BuildingKind.BARRACKS),
        gateObjective: 'a3_cuartel',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_sauaseray' },
      },
      {
        id: 'acopio',
        text: 'Inticancha se levanta desde el depósito comunal: junta 180 de maíz y 120 de madera con la recolección normal. Los recursos se acumulan en el depósito; no hace falta entregarlos a mano en ningún edificio.',
        gateObjective: 'a4_traza',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_acopio' },
      },
      {
        id: 'canchas',
        text: 'Con los materiales en el depósito, haz clic en la ficha de Inticancha y pulsa la obra de una cancha (por ejemplo, «🏗️ Quinticancha»). Mantén obreros en el círculo: el depósito paga los materiales mientras trabajan, y la obra se detiene si se agota.',
        gateObjective: 'a4_acopio',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_obra_q' },
      },
      {
        id: 'agua',
        text: 'Ya fundaste Inticancha. Vence a los alcabizas que guardan la toma de la acequia, abre la compuerta con «💧 Abrir compuerta» y riega dos chacras junto al cauce: el agua sube el rendimiento de los campos y, sin ella, los alcabizas cederán sus tierras.',
        gateObjective: 'a5_toma',
        check: { type: 'objectiveCompleted', objectiveId: 'a5_riego' },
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
        text: 'Lo que hagas ahora decidirá el asalto. Tres obreros en el círculo cavan hoyos ante Carmenca; dos casas nuevas traen defensores; dos pircas más alargan la línea. Elige: no hay tiempo para todo.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_plazo' },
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
        gateObjective: 'a2_carga',
        text: 'Cusi Yupanqui pelea por varios, pero si muere pierdes la partida. Llévalo contra la imagen de Uscovilca con el ejército alrededor, y retíralo si está malherido.',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_imagen' },
      },
      {
        id: 'counter',
        text: 'Para avanzar sin detenerte ante cada enemigo, usa Atacar-mover: Ctrl + clic derecho sobre el campo de Ichupampa. Tus tropas pelean con lo que encuentren por el camino.',
        gateObjective: 'obj_kill',
        check: { type: 'objectiveCompleted', objectiveId: 'obj_kill' },
      },
      {
        id: 'obra',
        gateObjective: 'a4_acopio',
        text: 'La casa del Sol se levanta desde el depósito: acopia los materiales y pulsa su obra en la ficha de Inticancha. Mantén obreros en el círculo; cada fase gasta lo guardado y se detiene si falta.',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_recintos' },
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
        highlight: `[data-tutorial="${tutorialTarget.canal('gate')}"]`,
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
  // Formations for an open field, a retreat that is an order, and an ambush laid with two commanders.
  m6b_guerra_civil: {
    advisor: { name: 'Atahualpa', portrait: 'atahualpa' },
    steps: [
      {
        id: 'qollqas',
        text: 'El ejército marcha de depósito en depósito: recoge comida con los obreros (caza y recolección junto al campamento), llévala a la terraza de las qollqas y usa «Entregar materiales» en su ficha.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_maiz' },
      },
      {
        id: 'formation',
        text: 'Antes de la batalla, elige la formación: con el ejército seleccionado pulsa «Formación» para pasar de caja a línea o dispersa. En el llano, la línea aprovecha a todos tus guerreros.',
        // The plateau opens once the army is across the ford (Act I's deliveries and work turn were taught in
        // Yahuar Pampa).
        gateObjective: 'a1_cruce',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_cruce' },
      },
      {
        id: 'retirada',
        text: 'Retirarse también es una orden: selecciona todo el ejército y haz clic derecho al otro lado del vado. Un ejército que sale del fuego a tiempo puede volver a pelear al día siguiente.',
        gateObjective: 'a2_retirada',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_retirada' },
      },
      {
        id: 'flancos',
        text: 'Una emboscada se tiende con dos grupos: selecciona a Chalcuchímac con unos guerreros y pulsa Ctrl + 1; a Quizquiz con otros y pulsa Ctrl + 2. Con 1 y 2 los recuperas para llevar cada grupo a su flanco.',
        gateObjective: 'a3_flanco_n',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_emboscada' },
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
        highlight: buildCard(BuildingKind.MARKET),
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
        id: 'deposito',
        text: 'Un ejército se sostiene con sus depósitos: levanta el depósito junto al campamento y lleva allí el maíz, la piedra y la madera que recogen tus obreros.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_deposito' },
      },
      {
        id: 'qollqas',
        text: 'Con la piedra y la madera guardadas, abre la ficha de las qollqas y pulsa «Levantar las qollqas»: los obreros trabajan en la terraza y el depósito paga el material mientras dura la obra.',
        gateObjective: 'a1_qollqas',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_qollqas' },
      },
      {
        id: 'sacsay',
        text: 'Una fortaleza se ocupa con número: el círculo dorado cuenta cuántas unidades tienes dentro. Lleva al menos seis y no las saques para perseguir.',
        gateObjective: 'a2_sacsay',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_sacsay' },
      },
      {
        id: 'pircas',
        text: 'Los jinetes salen contra la obra: deja a tus guerreros junto a los obreros de la pirca mientras alzan la línea y cavan los hoyos. Los hoyos frenan a los caballos.',
        gateObjective: 'a3_pircas',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_pircas' },
      },
      {
        id: 'cerco',
        text: 'El anillo consume comida mientras lo sostienes: vigila la reserva en la barra superior. Si se vacía, el cerco se detiene hasta reponerla.',
        gateObjective: 'a3_cerco',
        check: { type: 'objectiveCompleted', objectiveId: 'a3_cerco' },
      },
      {
        id: 'retirada',
        text: 'La retirada también se gana: reagrupa el ejército, cubre el paso con la retaguardia y sal con Manco y ocho unidades más por el camino de Ollantaytambo.',
        gateObjective: 'a4_ejercito',
        check: { type: 'objectiveCompleted', objectiveId: 'a4_ejercito' },
      },
    ],
  },
  // Supplying a defence with stone, defensive stance on a wall, guarding a work turn and queued waypoints.
  m_vilcabamba: {
    advisor: { name: 'Curi Paucar', portrait: 'curi_paucar' },
    steps: [
      {
        id: 'galgas',
        text: 'La cresta se prepara desde el depósito: lleva obreros a la cantera junto al campamento, reúne piedra y madera en el depósito y llama la obra desde la ficha de las galgas de Huayna Pucará.',
        check: { type: 'objectiveCompleted', objectiveId: 'a1_piedra' },
      },
      {
        id: 'huayna',
        text: 'Defender un pucará es aguantar dentro y en alto: selecciona a tus guerreros y ponlos en postura «Defensivo» para que no abandonen la cresta, y coloca los honderos donde dominen la subida.',
        gateObjective: 'a2_huayna',
        check: { type: 'objectiveCompleted', objectiveId: 'a2_huayna' },
      },
      {
        id: 'fardos',
        text: 'La corte no sale con las manos vacías: guarda comida y madera en el depósito, llama «Atar los fardos» desde la ramada y deja guerreros junto a los cargadores en postura «Agresivo»; en «Defensivo» no salen a protegerlos.',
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
        highlight: buildCard(BuildingKind.BARRACKS),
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
        highlight: `[data-tutorial="${tutorialTarget.heritage('start')}"]`,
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
        text: 'El hambre de la plaza trae la capitulación: mantén ocho unidades en el círculo del Real Felipe. Sostener el cerco cuesta víveres a tu ejército; no los gastes antes.',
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
        text: 'Los parapetos se levantan con sacos y piedra: extráela con obreros, abre la ficha de los fuertes del Este en el mapa y entrégala. Después mantén obreros en la obra hasta que el parapeto esté en pie; comen mientras trabajan.',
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
        highlight: buildCard(BuildingKind.FORTRESS),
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
        text: 'En la Breña la fuerza son las comunidades: levanta una vivienda en cada comunidad alzada (Sicaya, Chupaca, Comas) para sumarla a la red. Dan apoyo, comida y terreno.',
        highlight: buildCard(BuildingKind.HOUSE),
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
