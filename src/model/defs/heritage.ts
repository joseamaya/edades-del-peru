import type { Resources } from '../../core/types';

export type HeritageBuildingId =
  | 'aspero_huaca_idolos'
  | 'caral_pyramid_mayor'
  | 'caral_pyramid_central'
  | 'caral_pyramid_quarry'
  | 'caral_pyramid_lesser'
  | 'caral_pyramid_gallery'
  | 'caral_pyramid_huanca'
  | 'caral_anfiteatro'
  | 'caral_canal'
  | 'caral_lurihuasi'
  | 'chavin_plaza_circular'
  | 'chavin_edificio_a'
  | 'chavin_edificio_b'
  | 'chavin_portada'
  | 'chavin_galeria'
  | 'chavin_canal'
  | 'moche_huaca_sol'
  | 'moche_huaca_luna'
  | 'moche_templo_nuevo'
  | 'moche_plaza'
  | 'moche_canal'
  | 'moche_frisos'
  | 'moche_nucleo_urbano'
  | 'moche_adobes'
  | 'wari_templo_d'
  | 'wari_plaza'
  | 'wari_galeria'
  | 'wari_mural'
  | 'wari_moraduchayuq'
  | 'wari_cheqo_wasi'
  | 'wari_conchopata_d'
  | 'wari_cerro_baul'
  | 'wari_tiahuanaco_sector'
  | 'wari_canal'
  | 'chanca_pucara'
  | 'cusco_inticancha'
  | 'yahuar_carmenca'
  | 'chimu_compound'
  | 'chimu_canal'
  | 'chimu_paramonga'
  | 'colonial_church'
  | 'cusco_cabildo_1814'
  | 'cusco_catedral'
  | 'independence_chapel'
  | 'arica_battery'
  | 'cusco_ushnu'
  | 'quipaipan_qollqas'
  | 'quiuipay'
  | 'tambotoco_huanacaure'
  | 'tambotoco_acequia'
  | 'tambotoco_inticancha'
  | 'lima_plaza'
  | 'suntur_huasi'
  | 'sacsayhuaman'
  | 'ollantaytambo'
  | 'vilcabamba_galgas'
  | 'vilcabamba_casa_inca'
  | 'tupac_viveres'
  | 'tupac_obraje'
  | 'tupac_muro'
  | 'junta_cuartel'
  | 'junta_fundicion'
  | 'lima_bateria_callao'
  | 'rancas_viveres'
  | 'quinua_vivac'
  | 'bellavista_bateria'
  | 'callao_bateria_avanzada'
  | 'tarapaca_visagra'
  | 'tarapaca_san_lorenzo'
  | 'miraflores_reducto'
  | 'brena_galgas'
  | 'brena_puente'
  | 'brena_concepcion'
  | 'arica_fuertes'
  | 'arica_morro';

export type HeritageSector =
  | 'Áspero'
  | 'Caral Alto'
  | 'Caral Bajo'
  | 'Valle de Supe'
  | 'Chavín'
  | 'Moche'
  | 'Wari'
  | 'Chanca'
  | 'Chimú'
  | 'Virreinato'
  | 'Independencia'
  | 'República'
  | 'Guerra Civil Inca'
  | 'Cusco';

export interface HeritageBuildingDef {
  id: HeritageBuildingId;
  name: string;
  sector: HeritageSector;
  role: string;
  summary: string;
  confidence: string;
  citation: string;
  /** Optional scenario operation exposed by the field card. */
  operation?: 'toggle-canal' | 'assembly' | 'offer' | 'trade';
  /** Resource and amount consumed by an `offer` operation. */
  operationResource?: keyof Resources;
  operationAmount?: number;
  sources: string[];
}

export const HERITAGE_BUILDINGS: Record<HeritageBuildingId, HeritageBuildingDef> = {
  aspero_huaca_idolos: {
    id: 'aspero_huaca_idolos',
    name: 'Huaca de los Ídolos',
    sector: 'Áspero',
    role: 'Plataforma ceremonial del pueblo pesquero',
    summary:
      'Áspero, en la desembocadura del Supe, ocupaba 18,8 ha con 22 conjuntos arquitectónicos. En la Huaca de los Ídolos se hallaron figurillas de arcilla sin cocer bajo un piso: la huaca creció por fases, con ofrendas antes de cada nueva construcción. Las proporciones y los recintos de la cima son una reconstrucción.',
    confidence: 'documentado: crecimiento por fases y ofrendas; forma y recintos supuestos',
    citation: 'Dossier de Caral · Feldman 1985 · Zona Arqueológica Caral',
    sources: ['docs/historia/campanas/caral.md'],
  },
  caral_lurihuasi: {
    id: 'caral_lurihuasi',
    name: 'Lurihuasi',
    sector: 'Valle de Supe',
    role: 'Centro urbano de acopio e intercambio',
    summary:
      'Centro de 38 ha a 3 km al oeste de Caral, en una quebrada con manantiales. Comía pescado del litoral (la anchoveta es el 70 % de los restos marinos) y cultivaba algodón, mate y frutales, y una red de caminos lo unía al valle y al litoral de Huaura. Habría sido un punto de acopio de excedentes; el trueque de pescado por algodón es una abstracción del juego.',
    confidence:
      'documentado: economía mixta, caminos y punto de acopio (propuesto); trueque pescado-algodón, abstracción',
    citation: 'Zona Arqueológica Caral, Lurihuasi (2025)',
    sources: ['docs/historia/campanas/caral.md'],
  },
  caral_pyramid_mayor: {
    id: 'caral_pyramid_mayor',
    name: 'Pirámide Mayor y Plaza Central',
    sector: 'Caral Alto',
    role: 'Complejo ceremonial principal',
    summary:
      'La Pirámide Mayor y la Plaza Central articulan el sector ceremonial del Caral Alto. La reconstrucción combina la planta documentada con remates y techos inferidos. En el juego la obra empieza como una terraza vacía y crece por fases con piedra y fibra reunidas en el depósito comunal; esa secuencia y la asamblea comunal de la plaza son abstracciones jugables. Su cima muestra daños que se atribuyen a un gran sismo; el ritmo de la crisis y la elección de las familias son del juego.',
    confidence: 'documentado en planta; remates inferidos',
    citation: 'Dossier de Caral · UNESCO / Zona Arqueológica Caral',
    operation: 'assembly',
    sources: ['docs/historia/civilizaciones/caral.md', 'docs/historia/arquitectura.md'],
  },
  caral_pyramid_central: {
    id: 'caral_pyramid_central',
    name: 'Pirámide Central',
    sector: 'Caral Alto',
    role: 'Complejo ceremonial',
    summary:
      'Una de las seis pirámides del Caral Alto. El volumen y la jerarquía siguen la planta publicada; los detalles de los remates son una lectura plausible.',
    confidence: 'plausible',
    citation: 'Dossier de Caral · Zona Arqueológica Caral',
    sources: ['docs/historia/civilizaciones/caral.md', 'docs/historia/arquitectura.md'],
  },
  caral_pyramid_quarry: {
    id: 'caral_pyramid_quarry',
    name: 'Pirámide de la Cantera',
    sector: 'Caral Alto',
    role: 'Complejo ceremonial asociado a la cantera',
    summary:
      'La pirámide asociada al sector de la cantera. Su posición y escala relativa se conservan dentro del conjunto ceremonial.',
    confidence: 'plausible',
    citation: 'Dossier de Caral · Zona Arqueológica Caral',
    sources: ['docs/historia/civilizaciones/caral.md', 'docs/historia/arquitectura.md'],
  },
  caral_pyramid_lesser: {
    id: 'caral_pyramid_lesser',
    name: 'Pirámide Menor',
    sector: 'Caral Alto',
    role: 'Complejo ceremonial',
    summary:
      'La menor de las pirámides del Caral Alto. La ficha separa la huella documentada de la reconstrucción de sus plataformas y remates.',
    confidence: 'plausible',
    citation: 'Dossier de Caral · Zona Arqueológica Caral',
    sources: ['docs/historia/civilizaciones/caral.md', 'docs/historia/arquitectura.md'],
  },
  caral_pyramid_gallery: {
    id: 'caral_pyramid_gallery',
    name: 'Pirámide de la Galería',
    sector: 'Caral Alto',
    role: 'Complejo ceremonial',
    summary:
      'La pirámide de la Galería forma parte del conjunto de Caral Alto. La reconstrucción mantiene su relación con la Plaza Central y las plazas de acceso.',
    confidence: 'plausible',
    citation: 'Dossier de Caral · Zona Arqueológica Caral',
    sources: ['docs/historia/civilizaciones/caral.md', 'docs/historia/arquitectura.md'],
  },
  caral_pyramid_huanca: {
    id: 'caral_pyramid_huanca',
    name: 'Pirámide de la Huanca',
    sector: 'Caral Alto',
    role: 'Complejo ceremonial',
    summary:
      'La pirámide se asocia a la Plaza de la Huanca y su monolito. La función exacta de ambos no se conserva en un texto contemporáneo.',
    confidence: 'plausible',
    citation: 'Dossier de Caral · Zona Arqueológica Caral',
    sources: ['docs/historia/civilizaciones/caral.md', 'docs/historia/arquitectura.md'],
  },
  caral_canal: {
    id: 'caral_canal',
    name: 'Canal comunal del valle',
    sector: 'Valle de Supe',
    role: 'Infraestructura agrícola',
    summary:
      'Los canales de riego llevaban agua del valle a los campos. Abrir la compuerta aumenta el rendimiento de las chacras cercanas; es una abstracción jugable del riego documentado. Los pasos de troncos y tierra para cruzarlo son del juego.',
    confidence: 'documentado; trazado y compuerta abstraídos',
    citation: 'Dossier de Caral · Zona Arqueológica Caral',
    operation: 'toggle-canal',
    sources: ['docs/historia/civilizaciones/caral.md', 'docs/historia/campanas/caral.md'],
  },
  caral_anfiteatro: {
    id: 'caral_anfiteatro',
    name: 'Templo del Anfiteatro, Altar Redondo y Templo de la Banqueta',
    sector: 'Caral Bajo',
    role: 'Conjunto ritual y plaza circular',
    summary:
      'El conjunto reúne el Templo del Anfiteatro, el Altar Redondo y el Templo de la Banqueta. La plaza circular es una de las estructuras rituales documentadas de Caral Bajo.',
    confidence: 'documentado en planta; graderíos simplificados',
    citation: 'Dossier de Caral · UNESCO / Zona Arqueológica Caral',
    sources: ['docs/historia/civilizaciones/caral.md', 'docs/historia/arquitectura.md'],
  },
  chavin_plaza_circular: {
    id: 'chavin_plaza_circular',
    name: 'Plaza Circular Hundida',
    sector: 'Chavín',
    role: 'Plaza ritual y atrio',
    summary:
      'La Plaza Circular Hundida y el atrio del Lanzón forman el núcleo del conjunto tradicionalmente llamado Templo Antiguo. El pavimento, las gradas y las escalinatas organizan un acceso ritual; la reconstrucción no inventa techos no conservados.',
    confidence: 'documentado en planta; remates inferidos',
    citation: 'Dossier de Chavín · UNESCO 330 / Ministerio de Cultura',
    sources: ['docs/historia/civilizaciones/chavin.md', 'docs/historia/campanas/chavin.md'],
  },
  chavin_edificio_a: {
    id: 'chavin_edificio_a',
    name: 'Edificio A · El Castillo',
    sector: 'Chavín',
    role: 'Templo y terraza monumental',
    summary:
      'El Edificio A, tradicionalmente “Templo Nuevo” o “Castillo”, se organiza en terrazas y mira al este. La Portada de las Falcónidas marca su fachada principal; la secuencia cronológica del conjunto sigue en revisión.',
    confidence: 'documentado; alturas y cubiertas inferidas',
    citation: 'Dossier de Chavín · Plan de Manejo 2020',
    sources: ['docs/historia/civilizaciones/chavin.md', 'docs/historia/campanas/chavin.md'],
  },
  chavin_edificio_b: {
    id: 'chavin_edificio_b',
    name: 'Edificio B · Templo del Lanzón',
    sector: 'Chavín',
    role: 'Galería y santuario interior',
    summary:
      'El Edificio B alberga la Galería del Lanzón. El Lanzón es una reconstrucción propia y simplificada, no la malla escaneada de CyArk; su escala y posición siguen las fuentes publicadas. Se interpreta que los visitantes llegaban como peregrinos y aportaban bienes y trabajo (Burger 1992); en el juego, las entregas al templo son una abstracción. Los muros del lado oeste se dañaron y se apuntalaron hacia 500 a.C.; que fuera por un gran sismo es una interpretación, y la réplica y la galería obstruida son del juego.',
    confidence: 'planta documentada; escultura y cubierta interpretadas',
    citation: 'Dossier de Chavín · Rick et al. 1998 / UNESCO 330',
    sources: ['docs/historia/civilizaciones/chavin.md', 'docs/historia/campanas/chavin.md'],
  },
  chavin_portada: {
    id: 'chavin_portada',
    name: 'Portada de las Falcónidas',
    sector: 'Chavín',
    role: 'Fachada ritual del Edificio A',
    summary:
      'La portada reúne dos columnas circulares, jambas trilíticas y un friso partido. Las tallas de esta reconstrucción son una lectura geométrica, no una reproducción iconográfica exacta; el dintel se omite por falta de evidencia.',
    confidence: 'documentado en escala; relieves interpretativos',
    citation: 'Dossier de Chavín · Plan de Manejo 2020',
    sources: ['docs/historia/civilizaciones/chavin.md', 'docs/historia/campanas/chavin.md'],
  },
  chavin_galeria: {
    id: 'chavin_galeria',
    name: 'Galería y ventilación',
    sector: 'Chavín',
    role: 'Red interna ceremonial',
    summary:
      'El conjunto conserva una red de galerías, ductos y drenajes. El juego modela una secuencia representativa, no las más de treinta galerías conocidas (la cifra crece con cada temporada de excavación); el recorrido es una abstracción didáctica de un espacio documentado.',
    confidence: 'documentado; secuencia representativa',
    citation: 'Dossier de Chavín · UNESCO 330',
    sources: ['docs/historia/civilizaciones/chavin.md', 'docs/historia/campanas/chavin.md'],
  },
  chavin_canal: {
    id: 'chavin_canal',
    name: 'Canal de drenaje del centro ceremonial',
    sector: 'Chavín',
    role: 'Drenaje pluvial y agua ritual',
    summary:
      'El sistema hidráulico de Chavín drenaba las lluvias de la terraza y se ha interpretado también como parte de la vida ritual y, de forma hipotética, del abastecimiento. Esta compuerta representa una secuencia representativa de una red mucho más extensa: no es un canal de riego agrícola.',
    confidence: 'drenaje documentado; usos rituales interpretados; trazado simplificado',
    citation: 'Dossier de Chavín · Bustamante, Crousillat y Rick 2021',
    operation: 'toggle-canal',
    sources: ['docs/historia/campanas/chavin.md', 'docs/historia/civilizaciones/chavin.md'],
  },
  moche_huaca_sol: {
    id: 'moche_huaca_sol',
    name: 'Huaca del Sol',
    sector: 'Moche',
    role: 'Plataforma monumental y poder político',
    summary:
      'La Huaca del Sol es la mayor plataforma escalonada de adobe de las Huacas de Moche. La reconstrucción representa su volumen y sus terrazas; la altura original es una lectura plausible, no un levantamiento. Se muestra en barro liso porque no hemos encontrado noticia de pintura en ella.',
    confidence: 'planta y volumen documentados; remates inferidos',
    citation: 'Dossier de Moche · Huacas del Sol y de la Luna',
    sources: ['docs/historia/civilizaciones/moche.md', 'docs/historia/campanas/moche_recuay.md'],
  },
  moche_huaca_luna: {
    id: 'moche_huaca_luna',
    name: 'Huaca de la Luna',
    sector: 'Moche',
    role: 'Templo principal; frisos y plazas',
    summary:
      'La Huaca de la Luna fue el templo principal del conjunto: plazas, terrazas, frisos y una plaza de sacrificios. Los talleres y las viviendas estaban en el núcleo urbano entre las dos huacas. El juego no la usa como mercado: el intercambio de élite con la sierra se representa en el núcleo urbano, entre los talleres.',
    confidence: 'planta documentada; secuencia ritual interpretada',
    citation: 'Dossier de Moche · Uceda y Morales 2010 / Bourget 2016',
    sources: ['docs/historia/civilizaciones/moche.md', 'docs/historia/campanas/moche_recuay.md'],
  },
  moche_templo_nuevo: {
    id: 'moche_templo_nuevo',
    name: 'Templo Nuevo',
    sector: 'Moche',
    role: 'Ampliación de la Huaca de la Luna',
    summary:
      'Tras un episodio climático tipo El Niño hacia el 600 d.C., el Templo Viejo se clausuró y la Huaca de la Luna se amplió con un Templo Nuevo construido al este del anterior, en la misma ladera del Cerro Blanco (Uceda y Morales 2010). El juego representa esa secuencia como dos volúmenes distintos y no como una simple pirámide más alta.',
    confidence: 'secuencia documentada; proporciones y remates inferidos',
    citation: 'Dossier de Moche · Uceda y Morales 2010',
    sources: ['docs/historia/civilizaciones/moche.md', 'docs/historia/campanas/moche_recuay.md'],
  },
  moche_plaza: {
    id: 'moche_plaza',
    name: 'Plaza entre las huacas',
    sector: 'Moche',
    role: 'Espacio público y ceremonial',
    summary:
      'La plaza ceremonial se abre delante de la fachada de la Huaca de la Luna, mirando hacia el núcleo urbano y la Huaca del Sol. Allí se reunía el público de los rituales y por su rampa se subía al templo. El juego la usa como punto de reunión y de defensa; su trazado es una síntesis legible del espacio documentado.',
    confidence: 'documentado en planta; mobiliario omitido',
    citation: 'Dossier de Moche · Huacas del Sol y de la Luna',
    sources: ['docs/historia/civilizaciones/moche.md', 'docs/historia/arquitectura.md'],
  },
  moche_frisos: {
    id: 'moche_frisos',
    name: 'Fachada de los frisos',
    sector: 'Moche',
    role: 'Fachada escalonada del templo',
    summary:
      'La fachada de la Huaca de la Luna sobre su plaza sube en gradas, cada una con un registro de frisos en relieve pintados de rojo, amarillo, blanco y negro: guerreros, prisioneros, arañas, el rostro de la divinidad. Cada templo nuevo rellenaba y cubría el anterior, y así se conservaron los frisos de las etapas antiguas. El juego pinta los registros como paneles de color; no reproduce las figuras.',
    confidence: 'fachada y colores documentados; figuras no reproducidas',
    citation: 'Dossier de Moche · Uceda y Morales 2010',
    sources: ['docs/historia/civilizaciones/moche.md', 'docs/historia/campanas/moche_recuay.md'],
  },
  moche_nucleo_urbano: {
    id: 'moche_nucleo_urbano',
    name: 'Núcleo urbano',
    sector: 'Moche',
    role: 'Talleres, conjuntos e intercambio de élite',
    summary:
      'Entre las dos huacas se excavaron conjuntos de adobe con patios, depósitos y calles, y talleres de cerámica, metal y chicha. Los conjuntos del juego son plantas representativas: muros de adobe, techos de caña sobre postes y tinajas; no reproducen un conjunto excavado concreto. El intercambio de élite con la sierra está atestiguado por objetos y contactos, y el juego lo representa aquí, en los talleres; no es un mercado documentado.',
    confidence: 'sector urbano documentado; plantas representativas',
    citation: 'Dossier de Moche · Uceda y Morales 2010 / Chapdelaine 2011',
    sources: ['docs/historia/civilizaciones/moche.md', 'docs/historia/arquitectura.md'],
  },
  moche_adobes: {
    id: 'moche_adobes',
    name: 'Tendal de adobes',
    sector: 'Moche',
    role: 'Fabricación de adobes marcados',
    summary:
      'Las huacas se levantaron con millones de adobes moldeados con barro y paja y secados al sol. Muchos llevan marcas de fabricante, que suelen leerse como la señal de los grupos que aportaban su trabajo. El agua del canal hace posible el barro. El tendal del juego es una abstracción: su ubicación y su planta no están documentadas.',
    confidence: 'adobes marcados documentados; el tendal es una abstracción',
    citation: 'Dossier de Moche · Hastings y Moseley 1975',
    sources: ['docs/historia/civilizaciones/moche.md', 'docs/historia/arquitectura.md'],
  },
  wari_templo_d: {
    id: 'wari_templo_d',
    name: 'Templo en D',
    sector: 'Wari',
    role: 'Arquitectura ceremonial wari',
    summary:
      'Los templos en D son una forma diagnóstica de Wari: un recinto sin techo con muro curvo, nichos en su cara interior y un muro recto con un solo acceso. Hay ejemplos excavados en Vegachayoq Moqo, en la capital, y en Conchopata. El juego sintetiza esa forma; sus medidas no reproducen un templo concreto.',
    confidence: 'forma documentada; medidas interpretadas',
    citation: 'Dossier de Wari · Ministerio de Cultura / Ochatoma y Cabrera',
    sources: ['docs/historia/civilizaciones/wari.md', 'docs/historia/campanas/wari_tiahuanaco.md'],
  },
  wari_plaza: {
    id: 'wari_plaza',
    name: 'Plaza y patios',
    sector: 'Wari',
    role: 'Espacio público y administración',
    summary:
      'El complejo Wari combina plazas, patios y galerías dentro de recintos amurallados. La plaza del juego representa esa organización pública y administrativa; el trazado completo sigue en discusión.',
    confidence: 'documentado; trazado representativo',
    citation: 'Dossier de Wari · Ministerio de Cultura',
    sources: ['docs/historia/civilizaciones/wari.md', 'docs/historia/campanas/wari_tiahuanaco.md'],
  },
  wari_galeria: {
    id: 'wari_galeria',
    name: 'Grandes recintos',
    sector: 'Wari',
    role: 'Administración y residencia de élite',
    summary:
      'La capital se organizó en grandes recintos de muros altos de piedra con mortero de barro, enlucidos, que encerraban galerías, patios y viviendas. Los muros llegaron a superar los diez metros; el juego los deja en siete para leerlos desde la cámara.',
    confidence: 'documentado; recinto representativo',
    citation: 'Dossier de Wari · Isbell / Ministerio de Cultura',
    sources: ['docs/historia/civilizaciones/wari.md', 'docs/historia/arquitectura.md'],
  },
  wari_mural: {
    id: 'wari_mural',
    name: 'Muro con revoque y pintura',
    sector: 'Wari',
    role: 'Identidad material y mural',
    summary:
      'Los muros wari conservaron revoques y pintura blanca y roja. El juego usa esas bandas como abstracción material; no reconstruye un mural figurado específico.',
    confidence: 'revoque documentado; motivos interpretados',
    citation: 'Dossier de Wari · Metropolitan Museum / Ministerio de Cultura',
    sources: ['docs/historia/civilizaciones/wari.md', 'docs/historia/arquitectura.md'],
  },
  wari_moraduchayuq: {
    id: 'wari_moraduchayuq',
    name: 'Moraduchayuq',
    sector: 'Wari',
    role: 'Del templo hundido a los patios',
    summary:
      'En Moraduchayuq hubo primero un templo semisubterráneo de piedra finamente labrada. Los wari lo desmontaron y levantaron encima un conjunto ortogonal de grupos de patio: patios cuadrados rodeados de galerías largas y estrechas, la celda que repitieron en la capital y en los centros provinciales. El juego condensa esa secuencia en las fases de la misión.',
    confidence: 'secuencia documentada; fechas y cubiertas interpretadas',
    citation: 'Isbell, Brewster-Wray y Spickard (1991)',
    sources: ['docs/historia/campanas/wari_tiahuanaco.md', 'docs/historia/arquitectura.md'],
  },
  wari_cheqo_wasi: {
    id: 'wari_cheqo_wasi',
    name: 'Cheqo Wasi',
    sector: 'Wari',
    role: 'Cámaras funerarias megalíticas',
    summary:
      'En el sector de Cheqo Wasi se levantaron cámaras de grandes losas de piedra labrada, ligadas a enterramientos de élite. El juego reúne unas pocas dentro de un recinto bajo; el número y la disposición son representativos.',
    confidence: 'documentado; disposición representativa',
    citation: 'Dossier de Wari · Ministerio de Cultura',
    sources: ['docs/historia/campanas/wari_tiahuanaco.md', 'docs/historia/arquitectura.md'],
  },
  wari_conchopata_d: {
    id: 'wari_conchopata_d',
    name: 'Templo en D de Conchopata',
    sector: 'Wari',
    role: 'Precinto ceremonial y producción artesanal',
    summary:
      'Conchopata, a unos diez kilómetros de la capital, reunió espacios domésticos, talleres alfareros, patios y un precinto ceremonial en D. Las excavaciones documentan allí producción de cerámica y actividades rituales. El juego comprime la distancia y sintetiza el conjunto; su planta no reproduce un edificio concreto.',
    confidence: 'documentado; planta y medidas interpretadas',
    citation: 'Ochatoma y Cabrera (2002) · Dossier de Wari',
    sources: ['docs/historia/civilizaciones/wari.md', 'docs/historia/campanas/wari_tiahuanaco.md'],
  },
  wari_cerro_baul: {
    id: 'wari_cerro_baul',
    name: 'Enclave wari de Cerro Baúl',
    sector: 'Wari',
    role: 'Frontera y presencia territorial',
    summary:
      'Cerro Baúl, en Moquegua, fue un centro wari sobre una mesa frente a colonias tiwanaku: el único contacto directo bien documentado entre ambas esferas. El mapa lo acerca desde los ~550–600 km reales y lo declara como compresión; el enclave del juego es representativo, no una excavación.',
    confidence: 'documentado; el enclave es representativo y la distancia está comprimida',
    citation: 'Williams (2001) · Dossier de Wari',
    sources: ['docs/historia/civilizaciones/wari.md', 'docs/historia/campanas/wari_tiahuanaco.md'],
  },
  wari_tiahuanaco_sector: {
    id: 'wari_tiahuanaco_sector',
    name: 'Sector tiahuanaco',
    sector: 'Wari',
    role: 'Esfera vecina en la frontera',
    summary:
      'Junto al enclave wari de Cerro Baúl se documentaron colonias tiwanaku. Eran aldeas agrícolas con un templo de terrazas modestas en Omo; el juego representa esa esfera con un modelo monumental abstracto que no corresponde a Moquegua, y una convivencia con poco intercambio documentado, no una guerra. No hay una batalla Wari–Tiahuanaco documentada.',
    confidence: 'documentado (coexistencia); el trazado del juego es una abstracción',
    citation: 'Williams (2001) · Moseley et al. (2005)',
    sources: ['docs/historia/civilizaciones/tiahuanaco.md', 'docs/historia/campanas/wari_tiahuanaco.md'],
  },
  wari_canal: {
    id: 'wari_canal',
    name: 'Canal de riego del valle',
    sector: 'Wari',
    role: 'Agua y agricultura de altura',
    summary:
      'Los wari encauzaron el agua del valle para regar sus andenes y campos, y con ella sostuvieron una población agrícola densa. La compuerta es una abstracción jugable del control del agua; no se reconstruye un canal específico, y los pasos de losas para cruzarlo son del juego. La sequía del Quelccaya (c. 562–594 d.C.) fue anterior al auge wari; repartir o guardar la comida es una escena del juego.',
    confidence: 'documentado; trazado y compuerta abstraídos',
    citation: 'Dossier de Wari · Ministerio de Cultura',
    operation: 'toggle-canal',
    sources: ['docs/historia/civilizaciones/wari.md', 'docs/historia/campanas/wari_tiahuanaco.md'],
  },
  moche_canal: {
    id: 'moche_canal',
    name: 'Canal de riego del valle',
    sector: 'Moche',
    role: 'Agua y agricultura de valle',
    summary:
      'Los canales moche llevaban el agua del río Moche a los campos y sostenían la producción agrícola. La compuerta es una abstracción jugable del control del agua; no se reconstruye un canal específico, y los pasos de troncos y tierra para cruzarlo son del juego.',
    confidence: 'abstracción jugable sobre práctica documentada',
    citation: 'Dossier de Moche · Cultura moche',
    operation: 'toggle-canal',
    sources: ['docs/historia/civilizaciones/moche.md', 'docs/historia/campanas/moche_recuay.md'],
  },
  chanca_pucara: {
    // The id is the old one, from when the camp was drawn as a pucará: saves and missions name it.
    id: 'chanca_pucara',
    name: 'Campamento chanca',
    sector: 'Chanca',
    role: 'Campamento de un ejército en marcha',
    summary:
      'Según Sarmiento, los chancas de Asto Huaraca y Tomay Huaraca acamparon en Ichupampa, unas cinco leguas al oeste del Cusco; el mapa acerca ese campamento a la ciudad. Cieza cuenta que plantaron sus tiendas ante el Cusco, en Carmenca. Ninguno habla de muros. Las tiendas son de tela clara por comparación con las del campamento de Atahualpa en 1532; su forma, su número y su orden son del juego. «Yahuarpampa», el nombre de la misión, es el que da Garcilaso a la batalla.',
    confidence: 'campamento y tiendas documentados; lugar de las tiendas, tela, forma y distancia abstraídos',
    citation: 'Dossier de Yahuar Pampa · Sarmiento, caps. XXVI–XXVIII; Cieza, Señorío, caps. XLIV–XLV; Betanzos',
    sources: ['docs/historia/campanas/yahuar_pampa.md', 'docs/historia/arquitectura.md'],
  },
  cusco_inticancha: {
    id: 'cusco_inticancha',
    name: 'Inticancha · Coricancha',
    sector: 'Cusco',
    role: 'La casa del Sol, rehecha por Pachacútec',
    summary:
      'La Inticancha era la casa del Sol del Cusco desde los primeros incas. Tras la guerra con los chancas, según Sarmiento, Pachacútec rehízo la ciudad con mampostería de piedra muy ajustada y reconstruyó la casa del Sol, donde puso los cuerpos de los incas anteriores y nuevas imágenes. De ese templo, el Coricancha, se conserva el muro curvo bajo Santo Domingo. El juego condensa en unos minutos una obra de años y dibuja una planta representativa, no la del templo.',
    confidence: 'reconstrucción documentada por las crónicas; planta, salas y tiempos interpretados',
    citation: 'Sarmiento de Gamboa, Historia de los Incas, caps. XXX–XXXI',
    sources: ['docs/historia/campanas/yahuar_pampa.md', 'docs/historia/civilizaciones/inca.md'],
  },
  yahuar_carmenca: {
    id: 'yahuar_carmenca',
    name: 'Defensas de Carmenca',
    sector: 'Cusco',
    role: 'Pircas y hoyos en la entrada del noroeste',
    summary:
      'Los chancas entraron al Cusco por Carmenca, la ladera del noroeste. Cieza cuenta que los defensores cavaron en los accesos hoyos con piedras ocultos. En el juego tus obreros levantan pircas bajas de piedra suelta en esa entrada, por donde tú decides, y también pueden cavar hoyos y cubrirlos con ramas.',
    confidence: 'defensa documentada por Cieza; trazado y pircas abstraídos, a cargo del jugador',
    citation: 'Cieza de León, El señorío de los Incas, cap. XLV; Sarmiento, cap. XXVII',
    sources: ['docs/historia/campanas/yahuar_pampa.md'],
  },
  chimu_compound: {
    id: 'chimu_compound',
    name: 'Ciudadela de Chan Chan',
    sector: 'Chimú',
    role: 'Residencia y sede del señor de Chimu',
    summary:
      'Chan Chan, capital del reino de Chimor, tenía nueve o diez grandes recintos de adobe, cada uno con muros altos y una sola entrada por el norte. Tras la puerta se abría una gran plaza con una rampa baja; detrás, las audiencias, cuartos en forma de U con techo a dos aguas, daban paso a los depósitos; al fondo estaban la plataforma funeraria del señor, con su rampa lateral, y un estanque hundido. El juego levanta tres, muy reducidos, con las audiencias más grandes de lo que fueron (unos 4 m²) y techos de caña y barro supuestos, y las casas de caña y adobe de la gente común fuera de los muros. Garcilaso no cuenta ningún asalto a la ciudad: la guerra se decidió en el campo.',
    confidence: 'recintos, sectores y piezas documentados; número, tamaño, orientación y techos, abstraídos',
    citation: 'Moseley y Day (1982), Chan Chan: Andean Desert City; Garcilaso, Comentarios reales, VI, 33',
    sources: ['docs/historia/campanas/chimu_inca.md', 'docs/historia/arquitectura.md'],
  },
  chimu_canal: {
    id: 'chimu_canal',
    name: 'Acequias del valle de Chimu',
    sector: 'Chimú',
    role: 'Riego de las chacras de la capital',
    summary:
      'Acequias sacadas del río regaban las chacras; la ciudad bebía sobre todo de pozos que bajaban hasta el agua del subsuelo, más de 140. Garcilaso cuenta que, tras la rendición, el príncipe mandó sacar nuevas acequias para ganar tierras de cultivo: es la que abres aquí. Una tradición tardía dice, en cambio, que los incas vencieron cortando el agua de Chan Chan; ni Garcilaso, ni Cieza, ni Sarmiento lo cuentan, y por eso el juego no lo usa.',
    confidence:
      'orden de abrir acequias en Garcilaso; trazado y compuerta abstraídos; el corte del agua, sin confirmar',
    citation: 'Garcilaso, Comentarios reales, VI, 33; Moseley y Day (1982); Ortloff et al. (1982)',
    operation: 'toggle-canal',
    sources: ['docs/historia/campanas/chimu_inca.md', 'docs/historia/arquitectura.md'],
  },
  chimu_paramonga: {
    id: 'chimu_paramonga',
    name: 'Fortaleza de Paramonga',
    sector: 'Chimú',
    role: 'Trofeo de la guerra, en el primer valle ganado',
    summary:
      'Garcilaso cuenta que el príncipe mandó levantar una fortaleza en el valle de Parmunca como trofeo de la victoria, porque allí empezó la guerra y fue muy reñida. Cieza la vio pintada y ya en ruinas. Sobre un cerro quedan terrazas de adobe escalonadas con salientes en las esquinas. Quién la construyó, y si fue fortaleza o templo, se discute; el juego la levanta al final, como en Garcilaso.',
    confidence: 'ruina y relato documentados; autoría y función en debate; medidas comprimidas',
    citation: 'Garcilaso, Comentarios reales, VI, 33; Cieza, Crónica del Perú, cap. LXX',
    sources: ['docs/historia/campanas/chimu_inca.md'],
  },
  colonial_church: {
    id: 'colonial_church',
    name: 'Templo y plaza colonial',
    sector: 'Virreinato',
    role: 'Centro urbano y símbolo del orden colonial',
    summary:
      'La iglesia y la plaza articulan el orden urbano colonial del Cusco. La reconstrucción representa una iglesia de nave, torre y atrio; no reproduce un templo específico ni inventa su planta.',
    confidence: 'tipología documentada; planta y remates plausibles',
    citation: 'Dossier de Túpac Amaru II · arquitectura colonial',
    sources: ['docs/historia/campanas/tupac_amaru.md', 'docs/historia/arquitectura.md'],
  },
  cusco_cabildo_1814: {
    id: 'cusco_cabildo_1814',
    name: 'Cabildo del Cusco',
    sector: 'Independencia',
    role: 'Sede del cabildo y de la Junta de 1814',
    summary:
      'El cabildo cusqueño fue el marco institucional de la Junta de los hermanos Angulo. Estaba en la plaza del Regocijo, frente a La Merced. El edificio de hoy se rehízo en el siglo XIX y no se sabe cómo era el de entonces: el juego dibuja un cabildo colonial típico.',
    confidence: 'lugar documentado; planta y fachada del juego',
    citation: 'Dossier de la Junta del Cusco · actas del cabildo',
    sources: ['docs/historia/campanas/junta_cusco.md', 'docs/historia/arquitectura.md'],
  },
  cusco_catedral: {
    id: 'cusco_catedral',
    name: 'Catedral del Cusco',
    sector: 'Virreinato',
    role: 'Iglesia mayor, entre el Triunfo y la Sagrada Familia',
    summary:
      'De andesita y con dos torres, cierra la Plaza Mayor con sus dos templos menores a los lados. En 1773 la plaza estaba rodeada de portales menos delante de la catedral y del colegio de los jesuitas. En el juego es más pequeña y mira al sur; la real mira al suroeste.',
    confidence: 'lugar, piedra y torres documentados; tamaño y detalle del juego',
    citation: 'Lazarillo de ciegos caminantes (1773); Squier (1877)',
    sources: ['docs/historia/campanas/tupac_amaru.md', 'docs/historia/campanas/junta_cusco.md'],
  },
  independence_chapel: {
    id: 'independence_chapel',
    name: 'Iglesia de Quinua',
    sector: 'Independencia',
    role: 'El pueblo a espaldas del ejército de Sucre',
    summary:
      'Quinua queda al oeste de la pampa donde se dio la batalla del 9 de diciembre de 1824. El ejército de Sucre llegó el día 6 y formó con el pueblo a la espalda. La posición está documentada; la iglesia, la plaza y las casas usan una tipología de la sierra colonial y no reproducen el pueblo de 1824.',
    confidence: 'pueblo y posición documentados; planta y remates plausibles',
    citation: 'Miller 1829, tomo 2; Dossier de La Independencia',
    sources: ['docs/historia/campanas/independencia.md', 'docs/historia/arquitectura.md'],
  },
  arica_battery: {
    id: 'arica_battery',
    name: 'Baterías del norte',
    sector: 'República',
    role: 'San José, Dos de Mayo y Santa Rosa, sobre la playa',
    summary:
      'Tres baterías bajas guardaban la playa al norte de Arica, por donde se esperaba el desembarco. El 6 de junio de 1880 el Lautaro se dejó ver por ese lado y al día siguiente el asalto entró por el contrario. Sin infantería que las cubriera, sus artilleros las volaron. El juego junta en trescientos metros una playa de unos tres kilómetros.',
    confidence: 'baterías y voladura documentadas; planta y distancias inferidas',
    citation: 'Parte de La Torre, 1880; Molinare, Asalto y toma de Arica',
    sources: ['docs/historia/campanas/guerra_del_pacifico.md'],
  },
  cusco_ushnu: {
    id: 'cusco_ushnu',
    name: 'Ushnu y plaza del Cusco',
    sector: 'Guerra Civil Inca',
    role: 'Centro ceremonial y político',
    summary:
      'El ushnu y la plaza articulaban el poder ritual y político del Cusco. La reconstrucción representa una plataforma escalonada y un recinto amurallado; no reproduce una planta exacta.',
    confidence: 'tipología documentada; planta y remates plausibles',
    citation: 'Dossier de la Guerra Civil Inca · crónicas y arqueología del Cusco',
    sources: ['docs/historia/civilizaciones/inca.md', 'docs/historia/campanas/guerra_civil_inca.md'],
  },
  quipaipan_qollqas: {
    id: 'quipaipan_qollqas',
    name: 'Qollqas del camino',
    sector: 'Guerra Civil Inca',
    role: 'Depósitos que sostienen la marcha del ejército',
    summary:
      'El Tahuantinsuyo guardaba maíz, chuño, ropa y armas en qollqas: depósitos en hileras sobre terrazas junto a los tambos del Qhapaq Ñan. Los ejércitos marchaban de depósito en depósito, y en la guerra civil tomar o vaciar las qollqas del rival era parte de la campaña. La hilera del juego es representativa; su lugar y su número son una abstracción.',
    confidence: 'práctica documentada en los caminos incas; hilera y sitio abstraídos',
    citation: 'LeVine 1992, Inka Storage Systems; Cieza, Crónica del Perú',
    sources: ['docs/historia/campanas/guerra_civil_inca.md', 'docs/historia/civilizaciones/inca.md'],
  },
  quiuipay: {
    id: 'quiuipay',
    name: 'Casas de Quiuipay',
    sector: 'Guerra Civil Inca',
    role: 'Cuartel de los vencedores, a media legua del Cusco',
    summary:
      'Tras romper al ejército de Huáscar junto al puente de Cotabamba, Chalcuchímac y Quizquiz llegan a las casas de Quiuipay, a media legua del Cusco, y hacen de ellas su cuartel con Huáscar prisionero. Allí salen a sentarse los ayllus de la ciudad para reconocer a Atahualpa, y desde allí parten los mensajeros que le piden órdenes. Según Sarmiento (cap. LXVII), Cusi Yupanqui, enviado de Atahualpa, hizo matar después, en el camino a Xaquixahuana, a mujeres, hijos y parientes de Huáscar y a señores cusqueños de su bando, ante el propio prisionero. Sarmiento nombra las casas, no su planta: el recinto con la sala de la guardia y la casa del prisionero es una reconstrucción inferida.',
    confidence: 'casas documentadas (Sarmiento); planta inferida',
    citation: 'Sarmiento de Gamboa 1572, caps. LXV y LXVII',
    sources: ['docs/historia/campanas/guerra_civil_inca.md'],
  },
  tambotoco_huanacaure: {
    id: 'tambotoco_huanacaure',
    name: 'Huanacaure',
    sector: 'Cusco',
    role: 'Huaca de la peregrinación de los Ayar',
    summary:
      'Huanacaure es el cerro donde Ayar Uchu se convierte en piedra según la tradición recogida por Sarmiento; en la versión de Cieza, el petrificado es Ayar Cachi. Sarmiento dice que los hermanos encontraron allí una huaca con forma humana; Molina habla de una peña grande con figura de hombre, y Cobo, de una piedra mediana, sin figura y algo ahusada, que estuvo en lo alto hasta la llegada de los españoles. Los incas lo tuvieron por uno de sus principales santuarios. En el cerro real quedan restos incas excavados, que esta misión no muestra porque cuenta un tiempo anterior. La forma exacta de la peña es del juego.',
    confidence: 'tradición documentada; forma de la peña, interpretada',
    citation: 'Sarmiento, cap. XII · Molina · Cobo, Relación de los ceques',
    sources: ['docs/historia/campanas/tambotoco.md', 'docs/historia/arquitectura.md'],
  },
  lima_plaza: {
    id: 'lima_plaza',
    name: 'Plaza Mayor de Lima',
    sector: 'Virreinato',
    role: 'Traza de 1535 y proclamación de 1821',
    summary:
      'Lima se fundó en 1535 junto al Rímac, en tierras del curacazgo de Lima, uno de los señoríos del valle. El señor del valle era Taulichusco; según la tradición, Pizarro levantó su casa donde estaba la suya. Las primeras casas fueron bajas, de adobe, con techos de cañas y esteras; la planta de los solares y de la iglesia es del juego. El valle ya estaba habitado, y su gente levantó la ciudad y la alimentó. En 1821, tras el acta del cabildo abierto del 15 de julio, San Martín proclamó aquí la independencia el 28 de julio, y luego en otras plazas de la ciudad.',
    confidence: 'fundación y proclamación documentadas; planta y edificios, abstracción',
    citation: 'Dossier de La Ciudad de los Reyes · actas de fundación y crónicas',
    sources: ['docs/historia/campanas/lima.md', 'docs/historia/arquitectura.md'],
  },
  suntur_huasi: {
    id: 'suntur_huasi',
    name: 'Suntur Huasi y Hatun Cancha',
    sector: 'Virreinato',
    role: 'Refugio de los españoles durante el cerco',
    summary:
      'Suntur Huasi era un edificio redondo y alto, de techo cónico, junto a la plaza. A su lado estaba Hatun Cancha, un gran recinto cerrado con una sola puerta. Allí se encerraron en mayo de 1536 los españoles, sus aliados andinos y mucha gente de servicio, mientras ardía la ciudad. El techo de Suntur Huasi no se quemó. Los cronistas españoles lo contaron como un milagro. Según Titu Cusi Yupanqui, hijo de Manco, había hombres sobre el techo apagando el fuego. En ese lugar se levantó después la iglesia del Triunfo.',
    confidence: 'edificios y refugio documentados; planta y medidas inferidas',
    citation: 'Titu Cusi Yupanqui, 1570; Garcilaso, Comentarios reales; Hemming, La conquista de los incas, cap. 10',
    sources: ['docs/historia/campanas/cusco_1536.md'],
  },
  sacsayhuaman: {
    id: 'sacsayhuaman',
    name: 'Sacsayhuamán',
    sector: 'Virreinato',
    role: 'Fortaleza sobre la ciudad',
    summary:
      'Tres murallas en zigzag, de piedras enormes, miran a la explanada del norte. Del lado de la ciudad la defendía la pendiente. En la cumbre se alzaban tres torres: Muyuq Marca, redonda, y Sallaq Marca y Paucar Marca, cuadradas. De ellas quedan los cimientos, porque sus piedras se usaron para construir la ciudad colonial. En el juego la muralla mide la mitad de alto que la real y tiene dos puertas.',
    confidence: 'murallas y cimientos conservados; alzado de las torres inferido',
    citation: 'Hemming, La conquista de los incas, cap. 10; Valcárcel, excavaciones de 1934',
    sources: ['docs/historia/campanas/cusco_1536.md', 'docs/historia/arquitectura.md'],
  },
  ollantaytambo: {
    id: 'ollantaytambo',
    name: 'Ollantaytambo',
    sector: 'Virreinato',
    role: 'Fortaleza de Manco Inca en el valle',
    summary:
      'A unos 60 km del Cusco, andenes empinados suben hasta un templo que quedó sin terminar, con seis grandes monolitos en pie. Manco Inca lo fortificó y en enero de 1537 rechazó allí a Hernando Pizarro. Durante el combate hizo soltar el agua sobre el llano y los caballos se hundieron hasta la cincha. El juego comprime el lugar: seis andenes, una escalera y dos canales con sus compuertas, cuyo trazado es inventado.',
    confidence: 'andenes, templo y batalla documentados; canales y medidas del juego',
    citation: 'Protzen, Inca Architecture and Construction at Ollantaytambo; Prescott, libro III, cap. X',
    sources: ['docs/historia/campanas/cusco_1536.md'],
  },
  vilcabamba_galgas: {
    id: 'vilcabamba_galgas',
    name: 'Galgas de Huayna Pucará',
    sector: 'Virreinato',
    role: 'Piedras listas en la cuchilla para echarlas sobre la columna',
    summary:
      'En junio de 1572 los capitanes incas prepararon en lo alto de una cuchilla piedras grandes con palancas, para soltarlas sobre el camino angosto que bordea el río. No llegaron a caer sobre la columna. Puma Inga reveló el plan, y unos 150 soldados subieron por detrás hasta quedar encima de los defensores, que se retiraron al fuerte. La forma de estos montones es del juego.',
    confidence: 'plan y desenlace documentados; forma de los montones, interpretada',
    citation: 'Murúa, Historia general del Perú, caps. 79 a 84',
    sources: ['docs/historia/campanas/vilcabamba.md'],
  },
  vilcabamba_casa_inca: {
    id: 'vilcabamba_casa_inca',
    name: 'Casa del Inca en Vilcabamba',
    sector: 'Virreinato',
    role: 'Residencia de los últimos Incas',
    summary:
      'Murúa cuenta que el Inca tenía en Vilcabamba una casa de dos pisos, cubierta de tejas y pintada, con puertas de cedro oloroso. El resto de la ciudad era de casas de paja, con la traza del Cusco. En Espíritu Pampa, el sitio que hoy se identifica con Vilcabamba, se han hallado tejas de tradición española. La planta y las medidas de esta casa son del juego.',
    confidence: 'casa, tejas y pinturas documentadas; planta y medidas, inferidas',
    citation: 'Murúa, Historia general del Perú, caps. 79 a 84; hallazgos de Espíritu Pampa',
    sources: ['docs/historia/campanas/vilcabamba.md'],
  },
  tupac_viveres: {
    id: 'tupac_viveres',
    name: 'Avituallamiento de Tungasuca',
    sector: 'Virreinato',
    role: 'Los víveres que Micaela Bastidas reúne para la rebelión',
    summary:
      'Micaela Bastidas organizó la intendencia de la rebelión desde Tungasuca: pedía a las comunidades víveres, coca, mulas y pólvora, y despachaba cartas y salvoconductos. Sus cartas y el proceso de 1781 lo documentan; esta ramada con sus fardos es una abstracción del acopio.',
    confidence: 'papel documentado; la ramada es una abstracción',
    citation: 'Walker 2014, The Tupac Amaru Rebellion; Stavig 1999, The World of Túpac Amaru',
    sources: ['docs/historia/campanas/tupac_amaru.md'],
  },
  tupac_obraje: {
    id: 'tupac_obraje',
    name: 'Obraje de Pomacanchi',
    sector: 'Virreinato',
    role: 'Taller de telas donde se trabajaba a la fuerza',
    summary:
      'En los obrajes tejían, encerrados, quienes debían tributos o deudas. En noviembre de 1780 Túpac Amaru abrió los de Parapuquio y Pomacanchi, mandó pagar lo que se debía a los trabajadores y repartió las telas. Un testigo dice en cambio que el de Pomacanchi fue saqueado, y que no lo quemaron porque el cura pidió la madera. La guardia que lo defiende y la forma del edificio son del juego.',
    confidence: 'apertura y reparto documentados; guardia y traza, abstracción',
    citation: 'Colección documental de la Independencia; Walker 2014, The Tupac Amaru Rebellion',
    sources: ['docs/historia/campanas/tupac_amaru.md'],
  },
  tupac_muro: {
    id: 'tupac_muro',
    name: 'Muro de Combapata',
    sector: 'Virreinato',
    role: 'Muro de adobe con espinos en el camino de Tinta',
    summary:
      'En abril de 1781 los rebeldes esperaron al ejército de José del Valle junto a Combapata, tras un muro de adobes coronado de espinos. Con cinco cañones, los realistas los hicieron retirarse en menos de una hora. Que lo defendieran para dar tiempo a Diego Cristóbal es del juego, igual que la traza del muro.',
    confidence: 'muro, espinos y cañones documentados; motivo y traza, abstracción',
    citation: 'Relación histórica de los sucesos de la rebelión, en De Angelis 1836',
    sources: ['docs/historia/campanas/tupac_amaru.md'],
  },
  junta_cuartel: {
    id: 'junta_cuartel',
    name: 'Cuartel del Cusco',
    sector: 'Independencia',
    role: 'Donde estaban presos los que harían la Junta',
    summary:
      'En la noche del 2 al 3 de agosto de 1814 los hermanos Angulo, José Gabriel Béjar y Manuel Hurtado de Mendoza, presos por conspirar, salieron con ayuda de la propia guarnición y tomaron la ciudad sin derramar sangre. Una fuente los sitúa en el cuartel y otra en la capilla de San Ignacio, en la plaza. La planta de este cuartel y su sitio al sur de la ciudad son del juego.',
    confidence: 'golpe incruento documentado; lugar exacto en discusión; planta inferida',
    citation: 'Rebelión del Cuzco de 1814; Dossier de la Junta del Cusco',
    sources: ['docs/historia/campanas/junta_cusco.md'],
  },
  junta_fundicion: {
    id: 'junta_fundicion',
    name: 'Fundición de cañones',
    sector: 'Independencia',
    role: 'Los cañones «vivorones» de la Junta',
    summary:
      'El ejército de la Junta llevó a Umachiri entre 37 y 40 cañones. Los partes realistas cuentan que se fundieron en el Cusco bajo la dirección de un inglés llamado George, y los llaman «vivorones». Es una sola fuente, y contraria a la Junta. El taller, su lugar y sus hornos son una reconstrucción del juego.',
    confidence: 'cañones documentados; su fundición, por una sola fuente; el taller es una abstracción',
    citation: 'Batalla de Umachiri (parte de Ramírez y diario de Alarcón); Dossier de la Junta del Cusco',
    sources: ['docs/historia/campanas/junta_cusco.md'],
  },
  lima_bateria_callao: {
    id: 'lima_bateria_callao',
    name: 'Batería del camino real',
    sector: 'Independencia',
    role: 'La línea patriota entre Lima y el Callao',
    summary:
      'El 11 de septiembre de 1821, con Canterac dentro del Callao, los patriotas formaron desde el Rímac hasta la Magdalena y pusieron una batería en el camino real de Lima. Desde esa línea impidieron que los realistas sacaran comida del valle. Canterac se fue el 16 y La Mar capituló el 19. La línea está documentada; el lugar exacto y el trazado de la batería son una reconstrucción.',
    confidence: 'línea y batería documentadas; lugar y trazado, inferidos',
    citation: 'García Camba 1846, Memorias; Dossier del cerco de Lima',
    sources: ['docs/historia/campanas/lima_1821.md'],
  },
  rancas_viveres: {
    id: 'rancas_viveres',
    name: 'Cobertizo del camino',
    sector: 'Independencia',
    role: 'Cebada y maíz para los caballos, a trechos de la marcha',
    summary:
      'Antes de cruzar los Andes, Sucre mandó levantar cobertizos a lo largo del camino, y Miller escondió víveres y forraje en galerías de minas agotadas. Los caballos se herraron con hierro sacado en gran parte de fusiles fundidos. El 2 de agosto de 1824 Bolívar pasó revista a unos 9.000 hombres entre Rancas y Pasco. El sistema está documentado; la forma y el lugar de este cobertizo son inferidos.',
    confidence: 'depósitos, herraje y revista documentados; forma y lugar inferidos',
    citation: 'Miller 1829, tomo 2, pp. 147-155',
    sources: ['docs/historia/campanas/independencia.md'],
  },
  quinua_vivac: {
    id: 'quinua_vivac',
    name: 'Campamento de Sucre',
    sector: 'Independencia',
    role: 'La noche del 8 de diciembre de 1824',
    summary:
      'Los realistas ocupaban el Condorcunca a tiro de fusil. Para que no bajaran a oscuras, Sucre mandó al pie del cerro las bandas de dos batallones y una compañía, que tocaron y dispararon durante la noche. El ejército dormía al raso, junto a sus fuegos. La posición y la estratagema están documentadas; el número de corros y su orden son inferidos.',
    confidence: 'posición y estratagema documentadas; orden del vivac inferido',
    citation: 'Miller 1829, tomo 2; Dossier de La Independencia',
    sources: ['docs/historia/campanas/independencia.md'],
  },
  bellavista_bateria: {
    id: 'bellavista_bateria',
    name: 'Batería Bolívar',
    sector: 'Independencia',
    role: 'La primera batería de Salom frente al Real Felipe',
    summary:
      'Tras Ayacucho, Rodil se negó a capitular y el general Bartolomé Salom sitió el Real Felipe por tierra desde Bellavista, al este del Callao, mientras la escuadra lo bloqueaba por mar. El sitio duró hasta enero de 1826, con cuatro baterías que las fuentes llaman Bolívar, Valero, Puller y Libertad. Los nombres están documentados; el lugar y el trazado de esta son una reconstrucción inferida.',
    confidence: 'sitio y nombre documentados; el lugar de la batería es inferido',
    citation: 'Rodríguez Aldana 2025; Stiglich 1926',
    sources: ['docs/historia/campanas/real_felipe.md'],
  },
  callao_bateria_avanzada: {
    id: 'callao_bateria_avanzada',
    name: 'Batería Puller',
    sector: 'Independencia',
    role: 'Las obras que estrechan el cerco bajo las salidas de Rodil',
    summary:
      'Entre mayo y septiembre de 1825 los sitiadores cavaron fosos cubiertos hacia el Callao y los ingenieros de Juan Jacinto Puller adelantaron la artillería tras ellos. Quienes cavaban eran soldados pardos y morenos, bajo las salidas y los cañones de Rodil. Una de las baterías llevó el nombre de Puller; su lugar y el zigzag de la zanja son una reconstrucción inferida.',
    confidence: 'fosos, ingenieros y nombre documentados; lugar y trazado, inferidos',
    citation: 'Rodríguez Aldana 2025; Stiglich 1926; Memorias de Miller',
    sources: ['docs/historia/campanas/real_felipe.md'],
  },
  tarapaca_visagra: {
    id: 'tarapaca_visagra',
    name: 'Cuesta de la Visagra',
    sector: 'República',
    role: 'La subida del pueblo a la pampa, un poco al sur de Tarapacá',
    summary:
      'Los cultivos de la quebrada salían por esta cuesta labrada en la pared del poniente. En la tarde del 27 de noviembre de 1879 el 2.º de Línea chileno intentó subirla y la encontró tomada desde arriba. Molinare sitúa aquí la caída de su estandarte, que tomó Mariano Santos, del Guardias de Arequipa; otros relatos la ponen en la entrada del pueblo, donde ocurre en el juego.',
    confidence: 'cuesta y combate documentados; el lugar del estandarte, discutido; su forma en el mapa, inferida',
    citation: 'Molinare 1911',
    sources: ['docs/historia/campanas/tarapaca.md'],
  },
  tarapaca_san_lorenzo: {
    id: 'tarapaca_san_lorenzo',
    name: 'San Lorenzo',
    sector: 'República',
    role: 'El caserío donde los cirujanos chilenos pusieron su hospital',
    summary:
      'Aquí murió el comandante Eleuterio Ramírez, herido, con muchos de los suyos. Fuentes chilenas acusan a soldados peruanos de haber matado a los heridos e incendiado las casas con ellos dentro; el acta que reconoció su cuerpo lo describe a medio carbonizar. Tras la batalla las casas quemadas y los muertos estaban allí; las versiones discrepan en cómo ocurrió. El juego lo cuenta y no lo representa.',
    confidence:
      'hospital, muerte de Ramírez e incendio documentados por fuentes chilenas; las circunstancias, discutidas',
    citation: 'Acta de reconocimiento, 1880, en Molinare 1911',
    sources: ['docs/historia/campanas/tarapaca.md'],
  },
  miraflores_reducto: {
    id: 'miraflores_reducto',
    name: 'Reducto 2',
    sector: 'República',
    role: 'El reducto del Batallón 4 de la Reserva, junto a los rieles de Chorrillos',
    summary:
      'Lo guarnecía el Batallón 4 de la Reserva, mandado por Ramón Ribeyro: vecinos de Lima, entre 300 y 400 hombres. Ribeyro escribió que la obra estaba sin terminar el día de la batalla. Era de tierra, abierta por detrás, con un foso delante. Entre los combatientes de la línea hubo también niños y muchachos; de tres se conserva el nombre: Agustín Salas, Alejandro Tirado Báscones y Manuel Bonilla, de 13 años. El trazado del reducto en el juego es una reconstrucción, y que su frente se acabe, en diciembre o durante la tregua, es una licencia.',
    confidence:
      'batallón, jefe y obra incompleta documentados; trazado y cierre inferidos; los tres nombres, de una sola fuente',
    citation: 'R. Ribeyro, 1916; CEHMP; Basadre',
    sources: ['docs/historia/campanas/miraflores.md'],
  },
  brena_galgas: {
    id: 'brena_galgas',
    name: 'Galgas de Sierralumi',
    sector: 'República',
    role: 'Las piedras amontonadas sobre el camino estrecho de Comas',
    summary:
      'El 2 de marzo de 1882 los comuneros de Comas esperaron aquí a un piquete de Carabineros de Yungay que volvía de la hacienda Runatullo con ganado requisado. Unos cincuenta hombres soltaron galgas desde lo alto; otros cerraban el puente tras una doble trinchera de piedra. Las cifras discrepan: el parte chileno admite tres muertos y los relatos de Comas llegan a treinta y cinco. También se discute cuánto mandó Ambrosio Salazar, que escribió la versión más conocida.',
    confidence: 'emboscada, galgas y trinchera documentadas; cifras y mando, discutidos; el parapeto es inferido',
    citation: 'Parte de Ambrosio Salazar, 1882; Manrique 1981; Mallon 1983',
    sources: ['docs/historia/campanas/brena.md'],
  },
  brena_puente: {
    id: 'brena_puente',
    name: 'Puente colgante de Sicaya',
    sector: 'República',
    role: 'El paso entre Sicaya y el cuartel chileno de Huancayo',
    summary:
      'El 18 de abril de 1882, cuando la división chilena iba a pasar a la margen derecha del Mantaro para castigar a los pueblos alzados, la gente de Sicaya cortó su puente colgante. La caballería cruzó el río de todos modos y al día siguiente cayó sobre Chupaca. La forma del puente en el mapa es inferida.',
    confidence: 'corte del puente y paso del río documentados; su forma, inferida',
    citation: 'Milón Duarte, Exposición; Manrique 1981',
    sources: ['docs/historia/campanas/brena.md'],
  },
  brena_concepcion: {
    id: 'brena_concepcion',
    name: 'Iglesia y cuartel de Concepción',
    sector: 'República',
    role: 'La plaza donde murió la 4.ª compañía del Chacabuco',
    summary:
      'El 9 y el 10 de julio de 1882 la compañía de Ignacio Carrera Pinto, 77 hombres, resistió toda la noche en el cuartel, junto a la iglesia, hasta el último. Con ellos murieron dos mujeres y un recién nacido. Al día siguiente la división de Del Canto fusiló a vecinos y quemó el pueblo. En Chile es una fecha fundacional; en el Perú, una victoria de los pueblos del valle.',
    confidence:
      'combate, muertes e incendio documentados; horas y número de atacantes, discutidos; el trazado es inferido',
    citation: 'Parte de Ambrosio Salazar, 10 de julio de 1882; Del Canto, Memorias; Machuca',
    sources: ['docs/historia/campanas/brena.md'],
  },
  arica_fuertes: {
    id: 'arica_fuertes',
    name: 'La Ciudadela y el fuerte Este',
    sector: 'República',
    role: 'Los fuertes de sacos de arena que cerraban el este',
    summary:
      'Dos fuertes de muros de sacos, con foso hacia Azapa, eran la primera línea por tierra. Al amanecer del 7 de junio de 1880 el 3.º de Línea entró en la Ciudadela y el 4.º en el Este, rajando los sacos. El polvorín de la Ciudadela voló con hombres de los dos bandos dentro; las fuentes no acuerdan quién lo encendió. Los que pudieron salir se replegaron a Cerro Gordo.',
    confidence: 'fuertes, asalto y voladura documentados; medidas y puertas inferidas',
    citation: 'Parte de La Torre, 1880; Molinare, Asalto y toma de Arica; Sater 2007',
    sources: ['docs/historia/campanas/guerra_del_pacifico.md'],
  },
  arica_morro: {
    id: 'arica_morro',
    name: 'Batería del Morro',
    sector: 'República',
    role: 'Las piezas de More sobre la bahía y el último reducto',
    summary:
      'Ocho o nueve cañones y unos 160 artilleros, al mando del marino Juan Guillermo More, dominaban el puerto desde la cumbre. El 6 de junio de 1880 alcanzaron al Cochrane y a la Covadonga. A la mañana siguiente se juntaron aquí los restos de la guarnición; antes de caer inutilizaron las piezas. El Morro real se alza unos 130 metros sobre el mar; el del juego, 18.',
    confidence: 'batería, impactos y caída documentados; trazado de piezas y trincheras inferido',
    citation: 'Parte de La Torre, 1880; Molinare, Asalto y toma de Arica; Sater 2007',
    sources: ['docs/historia/campanas/guerra_del_pacifico.md'],
  },

  tambotoco_acequia: {
    id: 'tambotoco_acequia',
    name: 'Acequia de los alcabizas',
    sector: 'Cusco',
    role: 'Riego de valle y palanca política',
    summary:
      'Sarmiento cuenta que, por idea de Mama Huaco, los recién llegados quitaron el agua a los alcabizas para obligarlos a ceder tierras. Lo sitúa después de la fundación de Inticancha, y la misión respeta ese orden; que volvieran a pelear por la bocatoma es del juego. La acequia es una abstracción jugable del riego andino y del control del agua como poder.',
    confidence: 'tradición documentada; trazado y compuerta abstraídos',
    citation: 'Dossier de Tambotoco · Sarmiento, segundo cap. XIV',
    operation: 'toggle-canal',
    sources: ['docs/historia/campanas/tambotoco.md', 'docs/historia/arquitectura.md'],
  },
  tambotoco_inticancha: {
    id: 'tambotoco_inticancha',
    name: 'Inticancha',
    sector: 'Cusco',
    role: 'Primer asiento de Manco Cápac en el valle',
    summary:
      'Sarmiento cuenta que Manco Cápac y los suyos levantaron la Casa del Sol donde después estuvo el Coricancha y repartieron el sitio en cuatro barrios que llamaban canchas: Quinticancha, Chumpicancha, Sayricancha y Yarampuycancha. Cieza dice que empezó por una casa pequeña de piedra con techo de paja. Lo levantas con maíz y madera del depósito y turnos de obra; el uso de cada cancha es del juego, y la planta y el tamaño de las casas son una reconstrucción inferida.',
    confidence: 'tradición documentada; planta inferida',
    citation: 'Dossier de Tambotoco · Sarmiento, cap. XIII',
    sources: ['docs/historia/campanas/tambotoco.md', 'docs/historia/arquitectura.md'],
  },
};

export function getHeritageBuilding(id: string | null | undefined): HeritageBuildingDef | null {
  if (!id) return null;
  return HERITAGE_BUILDINGS[id as HeritageBuildingId] ?? null;
}
