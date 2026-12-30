export interface CinematicBeat {
  kicker?: string;
  title: string;
  text: string;
  /** Seconds before advancing automatically. */
  seconds?: number;
  /** Dossier or source used for this beat. */
  source?: string;
  /** Optional backdrop for this beat (public asset path, e.g. 'media/caral/intro-aspero.webp'). */
  image?: string;
  /** Slow camera move over the backdrop in the cinema intro (Ken Burns). Defaults to `push`. */
  motion?: CinematicMotion;
  /** Animated campaign map drawn from the mission terrain; replaces the backdrop for this beat. */
  map?: CinematicMap;
}

export type CinematicMotion = 'push' | 'pull' | 'pan-left' | 'pan-right';

/** A point on the mission map, in world coordinates (x east, z south; 0..map size). */
export interface CinematicMapPoint {
  x: number;
  z: number;
}

/** A labelled place or a force marker on the animated map. */
export interface CinematicMapMark extends CinematicMapPoint {
  label: string;
  /** `place` is a town or feature; `player`/`enemy` draw a force marker in the side's colour. */
  side: 'place' | 'player' | 'enemy';
  /** Seconds after the beat opens before the mark appears. */
  delay?: number;
}

/** A movement arrow drawn progressively along its points. */
export interface CinematicMapRoute {
  points: CinematicMapPoint[];
  side: 'player' | 'enemy';
  label?: string;
  /** Seconds after the beat opens before the arrow starts drawing. */
  delay?: number;
  /** Seconds the arrow takes to reach its head (default 2.2). */
  draw?: number;
  /** A dashed line: reinforcements, a secondary road. */
  dashed?: boolean;
}

/** Square part of the map to show, in world coordinates (top-left corner and side). */
export interface CinematicMapView {
  x: number;
  z: number;
  size: number;
}

export interface CinematicMap {
  marks: CinematicMapMark[];
  routes: CinematicMapRoute[];
  /** Crop to the theatre of operations; missing, the whole map. */
  view?: CinematicMapView;
}

/** Short first-visit prologue for the whole saga. */
export const SERIES_INTRO: CinematicBeat[] = [
  {
    kicker: 'HACE CINCO MIL AÑOS',
    title: 'Entre el océano y los Andes',
    text: 'En el valle de Supe, una comunidad levantó plazas, pirámides y canales. Caral es una de las ciudades más antiguas de América.',
    seconds: 6,
    source: 'docs/historia/campanas/caral.md',
  },
  {
    kicker: 'UNA HISTORIA DE LARGA DURACIÓN',
    title: 'El Perú antes del Perú',
    text: 'De los primeros centros ceremoniales a los estados regionales, de los incas al Virreinato y la República: una historia hecha de continuidades y rupturas.',
    seconds: 7,
    source: 'docs/historia/periodizacion.md',
  },
  {
    kicker: 'LA SENDA DEL SOL',
    title: 'Cinco campañas',
    text: 'Culturas Preincas, El Tahuantinsuyo, El Virreinato, La Independencia y La República. La primera comienza en Caral.',
    seconds: 6,
    source: 'docs/historia/periodizacion.md',
  },
];

/** Prologue for the first released campaign. All facts come from the Caral dossiers. */
export const PREINCA_PROLOGUE: CinematicBeat[] = [
  {
    kicker: 'VALLE DE SUPE · c. 3000 a.C.',
    title: 'La Ciudad Sagrada',
    text: 'En el Perú nació una de las primeras civilizaciones del mundo y una de las más antiguas de América. Hace cinco mil años, en el valle de Supe, se levantó Caral, con sus pirámides, plazas y canales.',
    seconds: 7,
    source: 'docs/historia/campanas/caral.md',
  },
  {
    kicker: 'UNA ECONOMÍA DEL VALLE Y DEL MAR',
    title: 'El trabajo comunal',
    text: 'La pesca en el litoral y la agricultura irrigada sostuvieron a una población estimada en miles de personas. El excedente y la organización comunal hicieron posible las plazas y los templos.',
    seconds: 7,
    source: 'docs/historia/campanas/caral.md',
  },
  {
    kicker: 'SIN GUERRA DOCUMENTADA',
    title: 'El desafío de sostener la vida',
    text: 'En Caral no hay guerra documentada. Organiza el trabajo, reúne alimentos y levanta la Pirámide Mayor: la ciudad se sostiene con cooperación.',
    seconds: 7,
    source: 'docs/historia/campanas/caral.md',
  },
  {
    kicker: 'DESPUÉS DE CARAL',
    title: 'Templos, señoríos y horizontes',
    text: 'Chavín articula un culto andino; Moche y Recuay comparten los valles y la sierra; Wari teje una red de centros y caminos. Cuatro escenarios, una misma historia.',
    seconds: 7,
    source: 'docs/historia/periodizacion.md',
  },
];

/** Prologue for the second released campaign, El Tahuantinsuyo. */
export const INCA_PROLOGUE: CinematicBeat[] = [
  {
    kicker: 'PACARITAMBO · LEYENDA',
    title: 'Los hijos del Sol',
    text: 'Según la tradición, los hermanos Ayar salieron de Pacaritambo y tomaron el valle del Cusco. Las crónicas nombran a los huallas, sauaseray y alcabizas; la arqueología del valle muestra una ocupación Killke anterior al imperio.',
    seconds: 8,
    source: 'docs/historia/campanas/tambotoco.md',
  },
  {
    kicker: 'CUSCO · c. 1438',
    title: 'El imperio que nace',
    text: 'Hacia 1438, según la cronología tradicional, los chancas marchan sobre el Cusco. Cusi Yupanqui organiza la defensa y vence; asume el poder como Pachacútec.',
    seconds: 7,
    source: 'docs/historia/campanas/yahuar_pampa.md',
  },
  {
    kicker: 'COSTA NORTE · c. 1460–1470',
    title: 'Los valles del norte',
    text: 'Túpac Yupanqui sube por la costa contra el reino de Chimor. Valle a valle, la guerra es tan dura que el príncipe pide veinte mil hombres más al Cusco.',
    seconds: 7,
    source: 'docs/historia/campanas/chimu_inca.md',
  },
  {
    kicker: 'CUSCO–QUITO · c. 1529–1532',
    title: 'La guerra civil',
    text: 'Tras la muerte de Huayna Cápac, Huáscar y Atahualpa se disputan el trono. La guerra civil enfrenta a los ejércitos incas y deja al Tahuantinsuyo debilitado cuando los españoles ya han desembarcado en el norte.',
    seconds: 7,
    source: 'docs/historia/campanas/guerra_civil_inca.md',
  },
  {
    kicker: 'LEYENDA, DEFENSA, EXPANSIÓN Y GUERRA CIVIL',
    title: 'Cuatro capítulos, un imperio',
    text: 'La fundación legendaria, la defensa frente a los chancas, la guerra del norte y la guerra civil muestran cómo el Tahuantinsuyo se formó, se expandió y se desgarró en una guerra entre hermanos.',
    seconds: 7,
    source: 'docs/historia/periodizacion.md',
  },
];

/** Prologue for the third released campaign, El Virreinato. */
export const VIRREINATO_PROLOGUE: CinematicBeat[] = [
  {
    kicker: 'CUSCO · 1533',
    title: 'Un Inca para los conquistadores',
    text: 'Preso Atahualpa en Cajamarca y ejecutado al año siguiente, Francisco Pizarro entra en el Cusco y reconoce como Inca a Manco. Necesita un aliado; Manco no tardará en alzarse contra él.',
    seconds: 8,
    source: 'docs/historia/campanas/guerra_civil_inca.md',
  },
  {
    kicker: 'LIMA · 1535–1536',
    title: 'La Ciudad de los Reyes',
    text: 'Francisco Pizarro funda Lima junto al Rímac. Al año siguiente, el ejército de Manco Inca, al mando de Quizu Yupanqui, cerca la ciudad; la defensa depende también de los curacas aliados.',
    seconds: 10,
    source: 'docs/historia/campanas/lima.md',
  },
  {
    kicker: 'CUSCO · 1536',
    title: 'El cerco del Cusco',
    text: 'Manco Inca se alza contra los conquistadores y cerca el Cusco. Sacsayhuamán y los campos de cultivo que sostienen a la ciudad son claves del cerco.',
    seconds: 8,
    source: 'docs/historia/propuestas/virreinato.md',
  },
  {
    kicker: 'VILCABAMBA · 1572',
    title: 'El último Inca',
    text: 'La resistencia inca sobrevive en Vilcabamba. En 1572 la expedición del virrey Toledo entra en la selva y captura a Túpac Amaru I; la resistencia armada termina.',
    seconds: 8,
    source: 'docs/historia/propuestas/virreinato.md',
  },
  {
    kicker: 'SUR ANDINO · 1780',
    title: 'La Gran Rebelión',
    text: 'El reparto de mercancías, la mita minera y los obrajes pesan sobre las comunidades, y las reformas borbónicas suben la alcabala. José Gabriel Condorcanqui, Túpac Amaru II, se alza en Tinta contra los abusos del Virreinato.',
    seconds: 11,
    source: 'docs/historia/campanas/tupac_amaru.md',
  },
  {
    kicker: 'SANGARARÁ · NOVIEMBRE DE 1780',
    title: 'Una rebelión que se extiende',
    text: 'Túpac Amaru II ofrece la libertad a los esclavos que se unan a la rebelión (16 de noviembre) y dos días después vence en Sangarará. Micaela Bastidas organiza el avituallamiento y la red de apoyo de la rebelión.',
    seconds: 7,
    source: 'docs/historia/campanas/tupac_amaru.md',
  },
  {
    kicker: 'CUSCO · 1781',
    title: 'Derrota y legado',
    text: 'El asedio al Cusco fracasa. Túpac Amaru II es capturado y ejecutado, pero la rebelión fuerza la abolición del reparto y de los corregimientos y queda como antecedente de la independencia.',
    seconds: 8,
    source: 'docs/historia/campanas/tupac_amaru.md',
  },
];

/** Prologue for the fourth released campaign, La Independencia. */
export const INDEPENDENCIA_PROLOGUE: CinematicBeat[] = [
  {
    kicker: 'CUSCO · 1814',
    title: 'La Junta del Cusco',
    text: 'En agosto de 1814 el Cusco forma una junta. Mateo Pumacahua, que había combatido contra Túpac Amaru en 1780, se une a los hermanos Angulo. La rebelión cae en Umachiri en marzo de 1815.',
    seconds: 8,
    source: 'docs/historia/propuestas/independencia-republica.md',
  },
  {
    kicker: 'LIMA · 28 DE JULIO DE 1821',
    title: 'La independencia proclamada',
    text: 'San Martín proclama la independencia del Perú en Lima. La guerra no termina allí: la campaña final se libra en la sierra, con Bolívar y Sucre al mando de los ejércitos patriotas.',
    seconds: 7,
    source: 'docs/historia/campanas/independencia.md',
  },
  {
    kicker: 'SIERRA DEL PERÚ · 1824',
    title: 'Junín y Ayacucho',
    text: 'El 6 de agosto de 1824, la caballería patriota que manda Bolívar vence en Junín. El 9 de diciembre, el ejército de Sucre vence en la pampa de Ayacucho y sella la independencia del Perú.',
    seconds: 8,
    source: 'docs/historia/campanas/independencia.md',
  },
  {
    kicker: 'CALLAO · 1824–1826',
    title: 'El último bastión',
    text: 'La capitulación de Ayacucho no termina la guerra. En el Callao, los últimos realistas resisten en el Real Felipe hasta enero de 1826, cuando capitula el último bastión español en el Perú.',
    seconds: 8,
    source: 'docs/historia/propuestas/independencia-republica.md',
  },
];

export const REPUBLICA_PROLOGUE: CinematicBeat[] = [
  {
    kicker: 'TARAPACÁ · 27 DE NOVIEMBRE DE 1879',
    title: 'La quebrada',
    text: 'En la quebrada de Tarapacá, el ejército peruano resiste sin caballería ni artillería. La victoria táctica no cambia el curso de la guerra: la provincia se pierde y la campaña continúa en el sur.',
    seconds: 8,
    source: 'docs/historia/campanas/tarapaca.md',
  },
  {
    kicker: 'ARICA · 7 DE JUNIO DE 1880',
    title: 'La defensa del puerto',
    text: 'La guarnición peruana de Arica resiste el asalto chileno. Francisco Bolognesi muere en la defensa; la plaza cae, pero su resistencia queda como símbolo.',
    seconds: 8,
    source: 'docs/historia/campanas/guerra_del_pacifico.md',
  },
  {
    kicker: 'LIMA · ENERO DE 1881',
    title: 'San Juan y Miraflores',
    text: 'El ejército chileno avanza sobre Lima. Las líneas de San Juan y Miraflores resisten en dos jornadas; la ciudad cae y la guerra continúa en la sierra.',
    seconds: 8,
    source: 'docs/historia/propuestas/independencia-republica.md',
  },
  {
    kicker: 'SIERRA CENTRAL · 1881–1883',
    title: 'La Breña',
    text: 'En la sierra central, la resistencia se organiza en montoneras y columnas móviles. Andrés A. Cáceres sostiene una campaña de desgaste hasta Huamachuco, en la sierra norte, en 1883.',
    seconds: 10,
    source: 'docs/historia/propuestas/independencia-republica.md',
  },
];

/** Closes El Tahuantinsuyo: Cajamarca told as the massacre it was, never played as a battle. */
export const INCA_ENDING: CinematicBeat[] = [
  {
    kicker: 'CAJAMARCA · NOVIEMBRE DE 1532',
    title: 'El vencedor',
    text: 'La guerra ha terminado en el Cusco y Huáscar está preso. Atahualpa acampa con su ejército junto a Cajamarca. De la costa ha subido un grupo de extranjeros, y él acepta ir a verlos a la plaza.',
    seconds: 15,
    source: 'docs/historia/campanas/guerra_civil_inca.md',
    image: 'media/cusco-inca/cierre-campamento.webp',
  },
  {
    kicker: 'CAJAMARCA · 16 DE NOVIEMBRE DE 1532',
    title: 'La plaza',
    text: 'Entra al caer la tarde, en su litera, con miles de servidores casi todos desarmados. El ejército se queda fuera. Nadie sale a recibirlo: los españoles esperan escondidos en los edificios, con sus caballos y sus cañones.',
    seconds: 15,
    source: 'docs/historia/campanas/guerra_civil_inca.md',
    image: 'media/cusco-inca/cierre-plaza.webp',
  },
  {
    kicker: 'CAJAMARCA · ESA MISMA TARDE',
    title: 'La emboscada',
    text: 'No es una batalla. En poco más de media hora, los españoles matan a miles de personas que apenas pueden huir o defenderse. Jerez, secretario de Pizarro, contó dos mil muertos en la plaza. Atahualpa queda prisionero.',
    seconds: 15,
    source: 'docs/historia/campanas/guerra_civil_inca.md',
    image: 'media/cusco-inca/cierre-emboscada.webp',
  },
  {
    kicker: 'ANTAMARCA Y CAJAMARCA · 1533',
    title: 'Sin sus dos Incas',
    text: 'Desde su prisión, Atahualpa manda matar a Huáscar; según Sarmiento, muere en Antamarca, junto al río Yanamayu. Atahualpa paga su rescate en oro y plata, y los españoles lo ejecutan igual.',
    seconds: 13,
    source: 'docs/historia/campanas/guerra_civil_inca.md',
    image: 'media/cusco-inca/cierre-yanamayu.webp',
  },
];

/** Closes La República: the last pitched battle of the Breña and the peace that followed. */
export const REPUBLICA_ENDING: CinematicBeat[] = [
  {
    kicker: 'SIERRA NORTE · 1883',
    title: 'Hacia Huamachuco',
    text: 'La Breña sigue un año más. Miguel Iglesias negocia la paz con Chile, y Cáceres lleva lo que queda de su ejército a la sierra norte, contra la división chilena que lo sostiene.',
    seconds: 13,
    source: 'docs/historia/campanas/brena.md',
    image: 'media/brena/cierre-marcha.webp',
  },
  {
    kicker: 'HUAMACHUCO · 10 DE JULIO DE 1883',
    title: 'El cerro Sazón',
    text: 'Sus hombres suben hacia las líneas chilenas hasta que se acaban los cartuchos. No llevan bayoneta y pelean a culatazos. Entonces la caballería chilena carga, y la línea se rompe.',
    seconds: 12,
    source: 'docs/historia/campanas/brena.md',
    image: 'media/brena/cierre-sazon.webp',
  },
  {
    kicker: 'HUAMACHUCO · JULIO DE 1883',
    title: 'Los que no volvieron',
    text: 'Mueren cientos de peruanos, y a muchos heridos y prisioneros los matan después. A Leoncio Prado, herido en una pierna, lo fusilan el día 15. Cáceres se abre paso y escapa hacia Ayacucho.',
    seconds: 13,
    source: 'docs/historia/campanas/brena.md',
    image: 'media/brena/cierre-retirada.webp',
  },
  {
    kicker: 'ANCÓN · 20 DE OCTUBRE DE 1883',
    title: 'La paz',
    text: 'Por el tratado, Tarapacá pasa a Chile. Tacna y Arica quedan diez años bajo administración chilena, y luego debe decidir un plebiscito que nunca se hará. En el Perú, Cáceres e Iglesias se enfrentarán todavía en una guerra civil.',
    seconds: 15,
    source: 'docs/historia/campanas/brena.md',
    image: 'media/arica/cierre-paz.webp',
  },
];

/** The farewell of the game, after the closing of La República: Tacna, and one look back at each campaign. */
export const SERIES_ENDING: CinematicBeat[] = [
  {
    kicker: 'TACNA · 28 DE JULIO DE 1901',
    title: 'Una bandera en silencio',
    text: 'Tacna lleva más de veinte años en manos de Chile. El intendente permite bendecir una bandera peruana, a condición de que nadie se manifieste. La gente la acompaña por las calles sin decir una palabra.',
    seconds: 14,
    source: 'docs/historia/campanas/brena.md',
    image: 'media/arica/cierre-procesion.webp',
  },
  {
    kicker: 'TACNA · 28 DE AGOSTO DE 1929',
    title: 'El regreso',
    text: 'El Tratado de Lima reparte lo que el plebiscito no decidió: Arica queda en Chile y Tacna vuelve al Perú. Han pasado cuarenta y nueve años desde que la ocuparon.',
    seconds: 12,
    source: 'docs/historia/campanas/brena.md',
    image: 'media/arica/cierre-regreso.webp',
  },
  {
    kicker: '3000 A.C. — 1000 D.C.',
    title: 'Las primeras ciudades',
    text: 'Caral, Chavín, Moche y Wari levantaron ciudades, templos y caminos mucho antes de que hubiera incas.',
    seconds: 8,
    source: 'docs/historia/periodizacion.md',
    image: 'media/caral/cine-aspero.webp',
  },
  {
    kicker: 'LEYENDA — 1532',
    title: 'El Tahuantinsuyo',
    text: 'Un pueblo del valle del Cusco llegó a gobernar los Andes, y se partió en una guerra entre hermanos.',
    seconds: 9,
    source: 'docs/historia/campanas/guerra_civil_inca.md',
    image: 'media/cusco-inca/cine-cusco.webp',
  },
  {
    kicker: '1532 — 1781',
    title: 'El Virreinato',
    text: 'Los incas perdieron el Cusco y Vilcabamba. Dos siglos después, los Andes volvieron a alzarse con Túpac Amaru.',
    seconds: 8,
    source: 'docs/historia/campanas/tupac_amaru.md',
    image: 'media/cusco-1536/cine-ciudad.webp',
  },
  {
    kicker: '1814 — 1826',
    title: 'La Independencia',
    text: 'Costó doce años, y la pelearon también arrieros, montoneras y pueblos enteros.',
    seconds: 6,
    source: 'docs/historia/campanas/independencia.md',
    image: 'media/lima-1821/cine-lima.webp',
  },
  {
    kicker: '1879 — 1883',
    title: 'La República',
    text: 'El Perú perdió la guerra. En la quebrada, en el morro y en la sierra hubo quien no se rindió.',
    seconds: 9,
    source: 'docs/historia/campanas/brena.md',
    image: 'media/brena/cine-valle.webp',
  },
  {
    kicker: 'LA SENDA DEL SOL',
    title: 'Cinco mil años',
    text: 'Ninguna de estas historias empezó ni terminó con una batalla. Las hicieron quienes sembraron, construyeron y defendieron esta tierra, y casi ninguno dejó su nombre. Gracias por recorrerla con ellos.',
    seconds: 12,
    source: 'docs/historia/periodizacion.md',
    image: 'media/menu/caral-dawn.webp',
  },
];
