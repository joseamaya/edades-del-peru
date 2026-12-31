/**
 * Campaign educational content. All text derives from the dossiers in
 * `docs/historia/campanas/*.md` and cites its sources; facts, names and
 * dates are not invented. When adding new missions, add their entry here.
 */

export interface SourceRef {
  text: string;
  url?: string;
}

export interface EducationalMission {
  /** Short scene-setting paragraph for the briefing; the full context stays in the Codex. */
  briefing?: string;
  /** Expanded historical context, for the Codex. */
  context: string;
  /** Verifiable fun fact shown in the briefing. */
  didYouKnow: string;
  /** Narrative closure after victory. It must not become an assessment. */
  epilogue: string;
  sources: SourceRef[];
}

/** High-level saga prologue retained for the Codex and legacy callers. */
export const PROLOGUE =
  'En el Perú nació una de las primeras civilizaciones del mundo y una de las más antiguas de América. ' +
  'Hace cinco mil años, en el valle de Supe, se levantó Caral, con sus pirámides, plazas y canales.\n' +
  'La Senda del Sol recorre esa historia en cinco campañas: Culturas Preincas, El Tahuantinsuyo, ' +
  'El Virreinato, La Independencia y La República. Cada escenario revive un hecho documentado —sin inventar ' +
  'nombres ni batallas— para comprender cómo se construyó el Perú.';

export const EDUCATIONAL: Record<string, EducationalMission> = {
  m1_caral: {
    briefing:
      'Valle de Supe, c. 3000–1800 a.C. Empiezas como pescadores en Áspero, sin ciudad en el valle; subes a ' +
      'sembrar algodón, guardas excedente, reúnes piedra y fibra en el depósito comunal, levantas la Pirámide ' +
      'Mayor por fases y vives la crisis que cerró la ciudad. No hay guerra documentada.',
    context:
      'En el valle de Supe, a 182 km al norte de Lima y a 23 km del litoral, Caral fue una de las ciudades ' +
      'más antiguas de América. Se formó con una economía pesquero-agraria complementaria —pesca con redes de algodón en ' +
      'Áspero y agricultura en el valle—, canales de riego y una ideología religiosa que cohesionaba a una ' +
      'población estimada en miles de personas. Funcionó casi un milenio (3000–1800 a.C.). La asamblea comunal ' +
      'de la misión es una abstracción de juego: no hay actas ni registros de sus decisiones. También son del juego ' +
      'la secuencia que lleva de Áspero a Caral —no hay pruebas de que Áspero fundara la ciudad—, el acopio de ' +
      'piedra en el depósito y la orden de iniciar la obra. Pueblo Nuevo, en la margen derecha frente a Lurihuasi, ' +
      'se representa de forma aproximada con lo que registra su prospección: una gran pirámide con plaza, un ' +
      'montículo en lo alto de un cerro y viviendas.',
    didYouKnow:
      'En Caral se halló en 2005 un conjunto de cuerdas de algodón enrolladas en varillas, descrito como un posible quipu, mucho anterior al Tahuantinsuyo.',
    epilogue:
      'Los pueblos del valle de Supe combinaron la pesca del litoral con la agricultura de riego y produjeron ' +
      'excedentes. Esos excedentes y la organización del trabajo comunal hicieron posibles las plazas y las ' +
      'pirámides. Hacia 1800 a.C., una crisis ambiental transformó el valle: Ruth Shady destaca una sequía ' +
      'prolongada, y otros estudios suman sismos, las lluvias torrenciales de El Niño que desbordaron los ríos y ' +
      'el avance de la arena sobre campos y canales. Sus habitantes sellaron los edificios públicos bajo capas de ' +
      'piedra, y parte de la población se trasladó a lugares como Vichama, en Huaura, mientras otros siguieron en ' +
      'el alto Supe, en Peñico. Aún se debate cuánto pesó cada causa.',
    sources: [
      { text: 'Shady Solís, R. Caral-Supe y su entorno natural y social en los orígenes de la civilización.' },
      { text: 'Zona Arqueológica Caral (Ministerio de Cultura)', url: 'https://zonacaral.gob.pe/' },
      { text: 'UNESCO: Ciudad Sagrada de Caral-Supe', url: 'https://whc.unesco.org/en/list/1269/' },
      {
        text: 'Ministerio de Cultura / Zona Arqueológica Caral. Plan Maestro Supe-Barranca, vol. II (Áspero, Pueblo Nuevo).',
      },
    ],
  },
  m2_chavin: {
    briefing:
      'Chavín de Huántar, Horizonte Temprano (c. 1200–400 a.C.; el inicio está debatido). Una comunidad del Callejón de Conchucos construye durante generaciones un centro ceremonial de plataformas, galerías, plazas y canales. Empieza como comunidad, reúne piedra y alimentos, drena el agua, levanta el centro por etapas y acompaña su apogeo y su declive documentado.',
    context:
      'Chavín de Huántar, a 3180 msnm en el Callejón de Conchucos (Áncash), entre el Wacheqsa y el Mosna, ' +
      'fue uno de los grandes centros ceremoniales del Formativo andino. Kembel documentó al menos 15 fases ' +
      'constructivas en 5 etapas (Montículo Separado, Expansión, Consolidación, Blanco y Negro, Mantenimiento); ' +
      'la división tradicional Templo Viejo/Nuevo no basta para explicar esa secuencia. El sistema hidráulico ' +
      'drenaba las lluvias y se han propuesto usos rituales y de abastecimiento. Se hallaron pututos de ' +
      'strombus, spondylus, obsidiana y cerámica fina; no se conocen nombres de gobernantes ni de sacerdotes.',
    didYouKnow:
      'No hay guerra directa documentada en Chavín: la misión no tiene enemigo. La cronología sigue debatida: Rick propone el inicio monumental antes de 1200 a.C.; Burger, hacia 950 a.C.; ambos sitúan el final de la función ceremonial hacia 500–400 a.C. Kembel fecha las plazas en la etapa Blanco y Negro, pero la fecha de la Plaza Circular está discutida. La secuencia del juego es una síntesis divulgativa. En la ciudad, los visitantes y sus banquetes parten de la evidencia (restos de grandes comidas, bienes de lejos), pero cuántos vienen, cada cuánto, la «fama» y lo que dejan son reglas del juego; también las familias por casa, el corral y la alfarería.',
    epilogue:
      'Hacia 500–400 a.C. el centro ceremonial dejó de convocar peregrinos; su influencia artística y ' +
      'religiosa se fragmentó en tradiciones regionales. La comunidad siguió en el valle. No hay guerra ni ' +
      'destrucción documentada en ese final.',
    sources: [
      { text: 'UNESCO: Chavín (Archaeological Site)', url: 'https://whc.unesco.org/en/list/330/' },
      { text: 'Ministerio de Cultura: Plan de Manejo 2020 de Chavín.' },
      { text: 'Rick, J. W. et al. (1998). La arquitectura del complejo ceremonial de Chavín de Huántar.' },
      {
        text: 'Rick, J. W. et al. (2009). La cronología de Chavín de Huántar y sus implicancias para el Periodo Formativo.',
      },
      {
        text: 'Kembel, S. R. (2001). Architectural Sequence and Chronology at Chavín de Huántar, Perú (tesis doctoral).',
      },
      {
        text: 'Kembel, S. R. (2008). The Architecture at the Monumental Center of Chavín de Huántar: Sequence, Transformations, and Chronology.',
      },
      {
        text: 'Bustamante, J., Crousillat, E. y Rick, J. (2021). Nuevos conceptos sobre la secuencia constructiva y usos de la red de canales de Chavín de Huántar. Devenir 8(15).',
      },
      { text: 'Burger, R. L. (1992). Chavín and the Origins of Andean Civilization. Londres: Thames & Hudson.' },
      {
        text: 'Burger, R. L. (2019). Understanding the Socioeconomic Trajectory of Chavín de Huántar: A New Radiocarbon Sequence. Latin American Antiquity 30(2).',
        url: 'https://doi.org/10.1017/laq.2019.17',
      },
      {
        text: 'Mesía Montenegro, C. (2023). To Convince, Indoctrinate, and Rule: Religion and the Exercise of Power in Chavín de Huántar. Senri Ethnological Studies 112.',
        url: 'https://doi.org/10.15021/00010045',
      },
      {
        text: 'Rosenfeld, S. A. (2023). Bone Craft Production at Chavín de Huántar, Peru. Senri Ethnological Studies 112.',
        url: 'https://doi.org/10.15021/00010046',
      },
      {
        text: 'Stanford CCRMA: Chavín de Huántar Archaeological Acoustics Project (pututos)',
        url: 'https://ccrma.stanford.edu/groups/chavin/pututus.html',
      },
    ],
  },
  m3_moche_recuay: {
    briefing:
      'Valle de Moche (La Libertad), c. 100–800 d.C. El río Moche riega el valle y la comunidad crece entre ' +
      'templos de adobe, talleres y plazas. Decide a quién llega antes el agua, salva los adobes de las lluvias ' +
      'y abre la ruta de la sierra. El Guerrero Moche y los honderos escoltan la caravana; el Guerrero Recuay, ' +
      'vecino contemporáneo, disputa el paso.',
    context:
      'El complejo de las Huacas de Moche se alza en la margen sur del río, al pie del Cerro Blanco: la ' +
      'Huaca del Sol, la Huaca de la Luna y, entre ambas, un núcleo urbano con conjuntos y talleres. Las ' +
      'huacas se construyeron con millones de adobes de barro; muchos llevan marcas que suelen leerse como ' +
      'la señal de las cuadrillas que aportaban su trabajo. Los canales llevaban el agua del río a los campos. ' +
      'El contacto con Recuay (sierra de Áncash) tuvo un componente bélico en la frontera sur, en Santa y ' +
      'Nepeña, no una invasión del valle de Moche. La cerámica moche pinta combates cuerpo a cuerpo y ' +
      'cautivos; en la Huaca de la Luna se excavaron restos de decenas de personas sacrificadas, que varios ' +
      'investigadores leen como cautivos de guerra. Que esos ritos respondieran a El Niño se discute.',
    didYouKnow:
      'La Huaca del Sol, levantada con unos 140 millones de adobes, es una de las mayores estructuras de adobe de América, y el Templo Nuevo de la Luna se construyó al este del Viejo tras un episodio climático hacia el 600 d.C.',
    epilogue:
      'Los moche del sur, desde el valle de Moche, y los del norte, en Lambayeque y Jequetepeque, fueron ' +
      'probablemente entidades políticas distintas; el poder del sur se fragmentó hacia 800–850 d.C. por una ' +
      'combinación de clima, ambiente y tensiones internas. La interacción con Recuay combinó conflicto, ' +
      'intercambio de élite y circulación de objetos entre costa y sierra.',
    sources: [
      {
        text: 'Uceda, S. y Morales, R. (eds.) (2010). Moche: pasado y presente. Trujillo: PHVM / UNT.',
      },
      {
        text: 'Uceda, S., Gayoso, H., Castillo, F. y Rengifo, C. (2021). Climate and Social Changes: Reviewing the Equation with Data from the Huacas de Moche Archaeological Complex, Peru. Latin American Antiquity 32(4).',
        url: 'https://doi.org/10.1017/laq.2021.35',
      },
      {
        text: 'Bourget, S. (2016). Sacrifice, Violence, and Ideology Among the Moche. Austin: University of Texas Press.',
      },
      {
        text: 'Hastings, C. M. y Moseley, M. E. (1975). The Adobes of Huaca del Sol and Huaca de la Luna. American Antiquity 40(2).',
      },
      {
        text: 'Billman, B. R. (1996). The Evolution of Prehistoric Political Organizations in the Moche Valley, Peru. PhD, UC Santa Barbara.',
      },
      {
        text: 'Lau, G. F. (2004). Object of Contention: An Examination of Recuay–Moche Combat Imagery. Cambridge Archaeological Journal 14.',
        url: 'https://ueaeprints.uea.ac.uk/id/eprint/9319/',
      },
      {
        text: 'Chapdelaine, C. (2011). Recent Advances in Moche Archaeology. Journal of Archaeological Research 19(2).',
      },
      { text: 'Wikipedia: Cultura moche', url: 'https://es.wikipedia.org/wiki/Cultura_moche' },
    ],
  },
  m4_wari: {
    briefing:
      'Andes centrales, c. 600–1000 d.C. Wari teje una red de centros provinciales, caminos, andenes y ' +
      'caravanas; Tiahuanaco compite por la misma esfera de influencia sin una guerra única documentada. ' +
      'Haz crecer Conchopata y la capital, y mantén cerca a sus centros con las túnicas y vasijas de tus talleres.',
    context:
      'Wari (núcleo en el valle de Ayacucho) y Tiahuanaco (altiplano del Titicaca) fueron dos grandes estados ' +
      'suprarregionales coetáneos que difundieron el culto al dios de los báculos. Wari levantó centros ' +
      'provinciales planificados unidos por caminos —que, según algunos autores, los incas reutilizaron después— y aseguró los ' +
      'andenes agrícolas; el grado de control territorial sigue en debate. Su único contacto directo bien ' +
      'documentado fue en Moquegua, donde el enclave wari de Cerro Baúl convivió con colonias tiwanaku; el ' +
      'mapa acerca esa frontera para jugarla. Ambos colapsan hacia 1000–1100 d.C.',
    didYouKnow:
      'No existe una guerra única documentada Wari–Tiahuanaco: su rivalidad fue de coetaneidad y competencia de influencia. La sequía del siglo VI está registrada en el hielo del Quelccaya, pero su relación con la expansión wari es una hipótesis.',
    epilogue:
      'Wari y Tiahuanaco colapsaron hacia 1000–1100 d.C. El Horizonte Medio dio paso al Intermedio Tardío; ' +
      'la red de centros y andenes fue una forma de expansión e influencia, no una guerra única documentada.',
    sources: [
      { text: 'Wikipedia: Horizonte Medio', url: 'https://es.wikipedia.org/wiki/Horizonte_Medio' },
      { text: 'Wikipedia: Cultura wari', url: 'https://es.wikipedia.org/wiki/Cultura_wari' },
      {
        text: 'Williams, P. R., Nash, D. J., Henkin, J. M. y Armitage, R. A. (2019). Archaeometric Approaches to Defining Sustainable Governance: Wari Brewing Traditions. Sustainability 11(8), 2333.',
        url: 'https://www.mdpi.com/2071-1050/11/8/2333',
      },
      {
        text: 'Williams, P. R. (2001). Cerro Baúl: A Wari Center on the Tiwanaku Frontier. Latin American Antiquity 12(1).',
      },
      { text: 'Schreiber, K. J. (1992). Wari Imperialism in Middle Horizon Peru. Universidad de Michigan.' },
      {
        text: 'Jennings, J. (2006). Understanding Middle Horizon Peru: Wari Administrative Centers. Latin American Antiquity 17(3).',
      },
    ],
  },
  m_tambotoco: {
    briefing:
      'Pacaritambo, tiempo de la leyenda. Ocho hermanos salen de la cueva de Tambotoco, al sur-suroeste del ' +
      'Cusco, y peregrinan hacia el valle. Allí ya viven huallas, sauaseray y alcabizas. Decide cuándo apartar ' +
      'a Ayar Cachi y cuándo ir contra Copalimayta: cada camino tiene su precio.',
    context:
      'Versión principal, la de Sarmiento (1572): ocho hermanos salen de Tambotoco; en Tambo Quiro nace Sinchi ' +
      'Roca; en Haysquisro acuerdan apartar a Ayar Cachi, que queda emparedado en Capac Tocco; Ayar ' +
      'Uchu se vuelve piedra en Huanacaure; en Matahua arman a Sinchi Roca y lanzan dos varas de oro, y Ayar Auca ' +
      'se vuelve la piedra de posesión que da nombre al sitio. Después toman el valle por la fuerza: Mama Huaco mata ' +
      'a un hualla para espantar a los demás, y a los que quedan los matan; Copalimayta, sinchi de los sauaseray, los ' +
      'rechaza una vez y cae preso meses más tarde. Fundan Inticancha en cuatro ' +
      'canchas y, después, por consejo de Mama Huaco, quitan el agua a los alcabizas para obligarlos a ceder. ' +
      'El juego no muestra la matanza, pero la cuenta. ' +
      'Otras versiones: para Betanzos, Alcaviza recibió a los recién llegados en amistad, y para Cieza no hicieron ' +
      'daño a los naturales. Cieza cuenta tres hermanos y tres hermanas, y pone la transformación de Ayar Cachi en Huanacaure; ' +
      'Betanzos reordena nombres y episodios; Garcilaso (1609) cuenta la salida de Manco Cápac y Mama Ocllo ' +
      'desde el Titicaca. Evidencia arqueológica: una ocupación Killke del valle del Cusco c. 1000–1400, ' +
      'anterior al imperio. El relato no tiene fecha histórica demostrada. ' +
      'Son del juego, y de ninguna crónica: el combate del paso y las familias que se marchan, las cifras de ' +
      'guerreros, la espera de la cosecha como elección, los ataques de los alcabizas a la bocatoma y el uso de cada cancha.',
    didYouKnow:
      'Sarmiento de Gamboa escribió su crónica por encargo del virrey Toledo para demostrar la «tiranía» de los incas: su versión de la fundación es hostil y debe leerse con ese contexto.',
    epilogue:
      'Inticancha quedó fundada y el sitio se ordenó en cuatro canchas; después, la tradición cuenta que los ' +
      'recién llegados desviaron el agua de los alcabizas, que se alzarían otra vez en tiempos de Mayta Cápac. La historia no puede fechar la peregrinación: es ' +
      'leyenda. Sarmiento la cuenta como una toma violenta de tierras y agua; Garcilaso, como una misión ' +
      'civilizadora desde el Titicaca. El juego muestra la versión de Sarmiento y advierte en el Códice que no ' +
      'es la única ni una crónica neutral. La fundación de Inticancha no es el nacimiento del imperio: el ' +
      'señorío del Cusco se formaría después.',
    sources: [
      {
        text: 'Sarmiento de Gamboa, P. Historia de los Incas (1572), caps. IX–XIV',
        url: 'https://www.gutenberg.org/ebooks/20218',
      },
      {
        text: 'Cieza de León, P. El señorío de los Incas, caps. VI–VIII',
        url: 'https://www.gutenberg.org/ebooks/48785',
      },
      { text: 'Betanzos, J. de. Suma y narración de los incas (1551)' },
      { text: 'Garcilaso de la Vega, I. Comentarios reales (1609), lib. I' },
      {
        text: 'Bauer, B. (1991). Pacariqtambo and the Mythical Origins of the Inca. Latin American Antiquity 2(1).',
      },
      { text: 'Bauer, B. y Covey, R. A. (2002). Processes of State Formation in the Inca Heartland.' },
    ],
  },
  m5_yahuar_pampa: {
    briefing:
      'Cusco, c. 1438 (cronología tradicional). Los chancas avanzan sobre la ciudad desde el oeste. Cusi Yupanqui organiza la defensa: ' +
      'prepara la ciudad, decide si hablas con Asto Huaraca, vence a las columnas y toma la imagen de Uscovilca. Protege al príncipe. El Guerrero Inca es la unidad única ' +
      'de tu bando; el Guerrero Chanca, de lanza larga, guarda el campamento de Ichupampa.',
    context:
      'Según Sarmiento, los chancas de Andahuaylas, guiados por los sinchis Asto Huaraca y ' +
      'Tomay Huaraca y con la imagen de su fundador Uscovilca, acamparon en Ichupampa, al oeste del Cusco, y ' +
      'entraron por Carmenca (Cieza los hace acampar en Carmenca; Betanzos hace de Uscovilca el caudillo vivo). El inca Viracocha y el heredero Inca Urco huyeron; el príncipe Cusi Yupanqui ' +
      'organizó la defensa, rechazó el asalto a la ciudad y venció después en Ichupampa. Asumió el poder como ' +
      'Pachacútec e inició la expansión del Tahuantinsuyo. El parlamento con Asto Huaraca, que acaba a golpes, es de ' +
      'Cieza; Sarmiento no lo cuenta. Garcilaso da otra versión: el caudillo chanca es ' +
      'Hancohuallu, el vencedor es el príncipe Viracocha y la batalla, en Yahuarpampa, junto a Sacsahuana; de ' +
      'él viene el nombre de la misión. La fecha de 1438 es la cronología tradicional de Rowe (1945), calculada ' +
      'a partir de Cabello Valboa; el radiocarbono sugiere que la expansión inca empezó antes, hacia 1400.',
    didYouKnow:
      'Sarmiento cuenta que Chañan Curi Coca, una mujer, defendió el barrio de Chocos-chacona, y que mucha gente miraba la batalla desde los cerros y bajó a ayudar cuando los chancas cedieron. De esa ayuda inesperada nació la leyenda de los pururaucas, «soldados de piedra». Las crónicas tampoco coinciden sobre Asto Huaraca: en Sarmiento muere en Ichupampa; Cieza cuenta que escapó y sirvió después al Inca. Ni sobre la gente de Urco: en Sarmiento, Yupanqui sigue su camino sin hacer caso; en Betanzos, rodea el monte de la emboscada.',
    epilogue:
      'Los chancas fueron derrotados y luego se integraron como aliados militares del Tahuantinsuyo. Cusi Yupanqui ' +
      'asumió el poder como Pachacútec e inició la expansión incaica desde el Cusco.',
    sources: [
      { text: 'Wikipedia: Cultura chanca', url: 'https://es.wikipedia.org/wiki/Cultura_chanca' },
      { text: 'Betanzos, J. (1551). Suma y narración de los incas.' },
      {
        text: 'Sarmiento de Gamboa, P. Historia de los Incas (1572), caps. XXVI–XXXI',
        url: 'https://www.gutenberg.org/ebooks/20218',
      },
      {
        text: 'Cieza de León, P. El señorío de los Incas, caps. XLIV–XLVI',
        url: 'https://www.gutenberg.org/ebooks/48785',
      },
      { text: 'Rowe, J. H. (1945). Absolute Chronology in the Andean Area. American Antiquity 10(3).' },
      {
        text: 'Ogburn, D. (2012). Reconceiving the Chronology of Inca Imperial Expansion. Radiocarbon 54(2).',
      },
    ],
  },
  m6_chimu_inca: {
    briefing:
      'Costa norte, c. 1460–1470 (cronología tradicional). Con Túpac Yupanqui, gana la entrada de Paramonga, sube ' +
      'por Huarmey y el Santa con dos señores aliados y resiste en el valle de Chimu hasta que Minchancaman se ' +
      'rinda. El Guerrero Inca y el Guerrero Chimú son las unidades únicas de cada bando.',
    context:
      'La misión sigue a Garcilaso (Comentarios reales, VI, 32–33): treinta mil hombres, un combate muy duro en ' +
      'Paramonga, veinte mil más pedidos al Cusco, la resistencia del Santa y la batalla del valle de Chimu, hasta ' +
      'que los capitanes convencen a su señor de rendirse. Garcilaso llama al jefe «el príncipe Inca Yupanqui»; ' +
      'Cieza y Sarmiento ponen en la costa norte a Túpac Yupanqui, y ese nombre usa el juego. Las crónicas no ' +
      'concuerdan: Cieza lo hace bajar desde Túmbez, de norte a sur, con una batalla en el valle de Chimu en la ' +
      'que casi pierde; Sarmiento cuenta antes una campaña de Cápac Yupanqui. El mapa junta en un solo terreno ' +
      'cuatro valles repartidos en unos 350 km de costa. Las cifras de tropa son simbólicas.\n' +
      'Son invención del juego: tu decisión sobre los cautivos de Huarmey y sus efectos, el ataque por el flanco, ' +
      'que las vueltas del Santa sean tres, que el refuerzo llegue en el peor momento, la tropa formada para la rendición ' +
      'y que tú abras la acequia. La ropa de los aliados y el dibujo de la litera son una inferencia.',
    didYouKnow:
      'Chan Chan bebía sobre todo de pozos, más de 140. Por eso cortar las acequias, como cuenta una tradición tardía, ' +
      'habría arruinado las cosechas, pero no dejado sin agua a la ciudad.',
    epilogue:
      'Según Garcilaso, el príncipe confirmó a su rival en el señorío, le regaló ropa, mandó sacar acequias y levantó ' +
      'en Paramonga una fortaleza como trofeo. Cieza añade que muchos plateros fueron llevados al Cusco. La Historia ' +
      'anónima de Trujillo (1604), que sigue Rowe, da otro final: Minchancaman fue llevado al Cusco y gobernó un hijo suyo.',
    sources: [
      {
        text: 'Garcilaso de la Vega, Comentarios reales de los incas, libro VI, caps. XXXII–XXXIII',
        url: 'https://museogarcilaso.culturacusco.gob.pe/mediaelement/pdf/3-ComentariosReales.pdf',
      },
      { text: 'Cieza de León, P. El señorío de los Incas, cap. LVIII', url: 'https://www.gutenberg.org/ebooks/48785' },
      {
        text: 'Sarmiento de Gamboa, P. Historia de los Incas (1572), caps. XXXVIII y XLIV',
        url: 'https://www.gutenberg.org/ebooks/20218',
      },
      { text: 'Rowe, J. H. (1948). The Kingdom of Chimor. Acta Americana 6.' },
      { text: 'Moseley, M. E. y Day, K. C. (eds.) (1982). Chan Chan: Andean Desert City.' },
    ],
  },
  m6b_guerra_civil: {
    briefing:
      'Sierra andina, c. 1529–1532. Tras la muerte de Huayna Cápac, Huáscar y Atahualpa se disputan el trono. ' +
      'Baja con el ejército de Atahualpa por el camino de Cotabamba; en el campo mandan sus generales ' +
      'Chalcuchímac y Quizquiz. No recibirás refuerzos del norte: resiste el día en Huanacu-pampa, salva a tu ' +
      'gente y tiende la emboscada en la quebrada sin perder a ninguno de los dos generales. Ambos ejércitos ' +
      'alistan al Guerrero Inca.',
    context:
      'La guerra civil inca enfrentó a los partidarios de Huáscar, en el Cusco, con los de Atahualpa, en Quito. ' +
      'La misión sigue a Sarmiento de Gamboa (1572): Chalcuchímac y Quizquiz dejan el camino real en Curahuasi y ' +
      'bajan por Cotabamba; los collas de Arampa Yupanqui matan a Tomay Rima; Huáscar, con otras dos divisiones, gana el día en ' +
      'Huanacu-pampa y prende fuego al pajonal; a la mañana siguiente Tupac Atao y luego Huáscar caen en la ' +
      'quebrada; Chalcuchímac va en la litera hasta el ejército del Cusco, que huye hacia el puente; y los ' +
      'ayllus se sientan en Quiuipay rodeados de gente armada. Las crónicas no coinciden: Santa Cruz ' +
      'Pachacuti cuenta una batalla de varios días y sitúa la captura en Utcu-pampa, a la puesta del sol. De él ' +
      'vienen aquí el viento fuerte y el presagio de los dos sebos. ' +
      'Son invención del juego: poder elegir entre socorrer a Tomay Rima o formar, y entre mandar espías o ' +
      'dormir; que las compañías de Huáscar esperen a la vista y entren por turnos, la hora del ataque de Huanca Auqui y ' +
      'la guardia de ocho hombres en su tienda; que la gente del ejército cocine en los corros; ' +
      'los fugitivos que avisan a Huáscar; y elegir el momento de la cortina. El número de soldados y ' +
      'los tiempos son simbólicos. El mapa reúne en un solo valle lugares separados por decenas de kilómetros. ' +
      'La historiografía moderna llama a la batalla Quipaipan. Atahualpa seguía la campaña desde Huamachuco y ' +
      'Cajamarca, donde los españoles lo capturaron ese mismo año.',
    didYouKnow:
      'La guerra civil terminó con la captura de Huáscar, pero Atahualpa fue capturado por los españoles en Cajamarca en 1532.',
    epilogue:
      'Atahualpa ganó la guerra civil, pero el Tahuantinsuyo quedó debilitado y en disputa. Según Sarmiento, su enviado ' +
      'Cusi Yupanqui hizo matar en el Cusco a mujeres, hijos y parientes de Huáscar, ante el propio prisionero; ' +
      'Huáscar fue muerto en 1533 por orden de Atahualpa, ya preso de los españoles. Poco después de la batalla, los ' +
      'españoles capturaron a Atahualpa en Cajamarca. La guerra civil no fue una guerra contra España: fue una ' +
      'disputa dinástica inca.',
    sources: [
      { text: 'Wikipedia: Guerra civil incaica', url: 'https://es.wikipedia.org/wiki/Guerra_civil_incaica' },
      { text: 'Betanzos, J. (1551). Suma y narración de los incas.' },
      { text: 'Cieza de León, P. Crónica del Perú.' },
      {
        text: 'Sarmiento de Gamboa, P. Historia de los Incas (1572), caps. LXIV–LXVII',
        url: 'https://www.gutenberg.org/ebooks/20218',
      },
      {
        text: 'Santa Cruz Pachacuti Yamqui, J. de. Relación (c. 1613), en Rites and Laws of the Yncas (trad. Markham, 1873)',
        url: 'https://www.gutenberg.org/ebooks/79927',
      },
      { text: 'Hemming, J. (1970). The Conquest of the Incas, cap. 1.' },
    ],
  },
  m_lima: {
    briefing:
      'Lima, 1535–1536. Pizarro traza la Ciudad de los Reyes en tierras del curaca Taulichusco. Año y medio después se pierden ' +
      'los socorros que envía al Cusco, y el ejército de Quizu Yupanqui baja a los cerros de Lima.',
    context:
      'Lima se fundó el 18 de enero de 1535 en un valle ya habitado y regado. Las primeras casas eran pobres y bajas, con ' +
      'techos de esteras. En el centro de la plaza había un rollo, un tronco tosco donde se leían los bandos y se castigaba. ' +
      'Entre los primeros habitantes había africanos esclavizados e indígenas traídos de Nicaragua y Panamá. Las ordenanzas ' +
      'pregonadas en enero de 1536 castigaban con cien azotes a los africanos que obligaran a los indios a cargar por ellos. ' +
      'También mandaron plantar árboles, y casi nadie cumplió. En 1536, con el Cusco cercado, Pizarro envió cuatro o cinco columnas a la sierra. ' +
      'Casi todas fueron destruidas en las quebradas con piedras lanzadas desde lo alto. Después Quizu Yupanqui avanzó sobre Lima. ' +
      'Pedro de Lerma salió de noche con veinte jinetes, se vio rodeado y volvió peleando; le rompieron los dientes. ' +
      'Los de Quizu ocuparon los cerros y atacaron durante varios días. En el asalto final él iba delante, en andas y con una ' +
      'lanza. La caballería, que estaba escondida, cargó cuando ya había entrado en las calles, y allí murió con unos cuarenta ' +
      'capitanes. Lima no la salvaron solo los españoles: Taulichusco y Guachinamo dieron comida, y pelearon a su lado ' +
      'jatunsausas, lurinhuancas y guerreros de Huaylas, enviados por la familia de Inés Huaylas. ' +
      'Las fuentes no coinciden en todo. Unas ponen el cerco en agosto y otras en septiembre. La ayuda de Huaylas ' +
      'se cuenta en mil o en cuatro mil personas, y su fecha es dudosa. Murúa dice que a Quizu lo hirió un arcabuz en la ' +
      'rodilla y que murió después, lejos de Lima. El juego sigue la versión de las calles. ' +
      'Son del juego: poner decenas de hombres donde hubo miles; resumir año y medio y los días del cerco; ' +
      'traer a una esquina del mapa una quebrada que estaba en la sierra; contar una sola columna por todas y poder salvar ' +
      'a algunos; elegir entre avisar o frenar el avance; poder atacar el cerro, algo que no consta durante el cerco; ' +
      'elegir el momento de la emboscada; y los diálogos, las cantidades, las calles y el edificio que se refuerza primero. ' +
      'También lo son el lugar del pregón, el del tendal de adobes y el del nuevo cauce de la acequia, la gente que se ve en ' +
      'las calles y la ropa de los africanos esclavizados, que no consta.',
    didYouKnow:
      'En Puruchuco, al este de Lima, se excavaron tumbas hechas con prisa junto a un cementerio inca. Cerca de una quinta parte de ' +
      'los adultos estudiados murió con heridas violentas, y un cráneo tiene un orificio de bala. Podrían ser personas ' +
      'muertas en la guerra de 1536. No se sabe quién disparó.',
    epilogue:
      'El cerco de Lima se levanta, pero la guerra sigue: el Cusco continúa cercado y Manco Inca, en armas. La tradición cuenta ' +
      'que San Cristóbal ayudó a los españoles y que por eso el cerro lleva su nombre y una cruz. Es un relato religioso, no ' +
      'un hecho militar.',
    sources: [
      {
        text: 'El cerco de Lima de 1536 (CTS Café), con citas de la Relación del sitio del Cusco y de Murúa',
        url: 'https://ctscafe.pe/index.php/ctscafe/article/download/59/69',
      },
      { text: 'Sitio de Lima (Wikipedia)', url: 'https://es.wikipedia.org/wiki/Sitio_de_Lima' },
      { text: 'Quizu Yupanqui (Wikipedia)', url: 'https://es.wikipedia.org/wiki/Quizu_Yupanqui' },
      {
        text: 'Prescott, History of the Conquest of Peru, libro III, cap. X',
        url: 'https://www.gutenberg.org/cache/epub/1209/pg1209.txt',
      },
      {
        text: 'El Sous Zavala, las primeras casas de Lima (Revista del Archivo General de la Nación, 2023)',
        url: 'https://revista.agn.gob.pe/ojs/index.php/ragn/article/download/150/248',
      },
      {
        text: 'Autopsia de la conquista española: los restos de Puruchuco (Público)',
        url: 'https://www.publico.es/ciencias/autopsia-conquista-espanola.amp.html',
      },
      {
        text: 'Augustin Burneo, El damero de Pizarro. El trazo y la forja de Lima (Municipalidad de Lima, 2017)',
        url: 'https://www.publicacioneslima.pe/wp-content/uploads/2018/10/munilibro-8.pdf',
      },
      {
        text: 'Libro primero de Cabildos de Lima (Boletín de la Real Academia de la Historia)',
        url: 'https://www.cervantesvirtual.com/research/libro-primero-de-cabildos-de-lima-0/024041.pdf',
      },
      {
        text: 'Rivasplata, Salud pública impulsada por el Cabildo de Lima (ACHSC, 2014)',
        url: 'https://dialnet.unirioja.es/descarga/articulo/8778871.pdf',
      },
    ],
  },
  m7_tupac_amaru: {
    briefing:
      'Sur andino, 1780. Túpac Amaru II se alza contra el reparto, la mita y los obrajes del Virreinato. ' +
      'Micaela Bastidas gobierna desde Tungasuca los víveres, los correos y las guardias. La misión se juega como ' +
      'la rebelión la vivió: Sangarará se gana, el Cusco no cae y el muro de Combapata cede. Lo que está en tu mano ' +
      'es que la rebelión no termine allí. El epílogo cuenta la captura y la ejecución.',
    context:
      'Entre 1780 y 1781, José Gabriel Condorcanqui, Túpac Amaru II, curaca de Tungasuca, se alzó contra el ' +
      'reparto de mercancías, la mita minera y los obrajes, agravados por las reformas borbónicas (alcabala más ' +
      'alta, aduanas). Al principio decía actuar en nombre del rey contra los malos corregidores. Capturó al corregidor ' +
      'Arriaga y lo hizo ejecutar en Tungasuca (10 de noviembre de 1780; otras fuentes dicen el 9), ofreció la libertad a los esclavos ' +
      'que se unieran a la rebelión (16 de noviembre) y destruyó en Sangarará la expedición de milicias salida del Cusco (18 de noviembre). ' +
      'Luego marchó al Collao y no acampó sobre el Cusco hasta comienzos de enero: el socorro de Lima de Gabriel ' +
      'de Avilés había entrado en la ciudad el 1 de enero. El cerco (2–10 de enero de 1781) se deshizo por ' +
      'las deserciones y por las milicias de curacas leales como Mateo Pumacahua, y el ejército volvió a ' +
      'Tungasuca. El ejército de José del Valle, con el visitador Areche, llegó en febrero; tras las derrotas ' +
      'de Checacupe y Combapata (abril), Túpac Amaru fue entregado en Langui. Areche dictó la sentencia, y ' +
      'Túpac Amaru y Micaela Bastidas fueron ejecutados en el Cusco el 18 de mayo de 1781; Diego Cristóbal ' +
      'Túpac Amaru siguió la guerra hasta aceptar el indulto en enero de 1782, y fue apresado y ejecutado en 1783. Se abolieron el reparto y los corregimientos.',
    didYouKnow:
      'Túpac Amaru II ofreció la libertad a los esclavos que se unieran a la rebelión el 16 de noviembre de 1780. Mateo Pumacahua, que ' +
      'combatió contra él en 1780, encabezaría la rebelión del Cusco en 1814.',
    epilogue:
      'Sangarará fue una victoria sangrienta: la columna se refugió en la iglesia, que ardió con soldados y ' +
      'vecinos dentro, y el obispo del Cusco, Moscoso, excomulgó a Túpac Amaru. El cerco del Cusco, en cambio, fracasó. El ejército de José del Valle derrotó a la rebelión en ' +
      'Checacupe y Combapata (abril de 1781) y Túpac Amaru fue entregado en Langui. El visitador Areche dictó ' +
      'la sentencia: Túpac Amaru II y Micaela Bastidas fueron ejecutados en la plaza del Cusco el 18 de mayo de ' +
      '1781, con su hijo Hipólito, la cacica Tomasa Tito Condemayta y varios capitanes. Diego Cristóbal siguió ' +
      'la guerra hasta el indulto de enero de 1782; fue apresado y ejecutado en 1783. El Virreinato abolió el ' +
      'reparto y los corregimientos, y la Gran Rebelión quedó como antecedente central de la independencia. ' +
      'Las raciones, los desertores de cada noche y las salidas de la ciudad son cuentas del juego. También lo son cuántas ' +
      'casas tiene cada pueblo, la planta y la teja del obraje, la fachada de la casa de Tungasuca y la ropa de los ' +
      'cargadores. El Cusco tiene cada iglesia en su sitio, pero la ciudad está girada y es más pequeña, y no se sabe ' +
      'cómo eran su fuente, su suelo ni la forma de sus portales.',
    sources: [
      { text: "O'Phelan Godoy, S. (2021). La gran rebelión de Túpac Amaru II y la temprana independencia del Perú." },
      { text: 'Serulnikov, S. (2010). Revolution in the Andes: The Age of Túpac Amaru.' },
      { text: 'Walker, C. F. (2014). The Tupac Amaru Rebellion. Harvard University Press.' },
      { text: 'Stavig, W. (1999). The World of Túpac Amaru. University of Nebraska Press.' },
      {
        text: 'Wikipedia: Rebelión de Túpac Amaru II',
        url: 'https://es.wikipedia.org/wiki/Rebeli%C3%B3n_de_T%C3%BApac_Amaru_II',
      },
      {
        text: 'Concolorcorvo, El lazarillo de ciegos caminantes (1773): el Cusco, las casas de paja y los obrajes',
        url: 'https://archive.org/stream/ellazarillodecie00conc_0/ellazarillodecie00conc_0_djvu.txt',
      },
      {
        text: 'Squier, Peru: Incidents of Travel (1877): la plaza, el río y las casas del Cusco',
        url: 'https://kuprienko.info/george-squier-peru-incidents-of-travel-and-exploration-in-the-land-of-the-incas-1877/',
      },
      {
        text: 'La casa de Túpac Amaru II en Tungasuca (Andina)',
        url: 'https://andina.pe/agencia/noticia-ya-es-oficial-casa-tupac-amaru-ii-tungasuca-es-patrimonio-cultural-de-nacion-778887.aspx',
      },
    ],
  },
  m_junta_cusco: {
    briefing:
      'Cusco, 1814. El cabildo constitucional y la Real Audiencia llevan meses enfrentados. Los hermanos Angulo, presos ' +
      'por conspirar, salen del cuartel la madrugada del 3 de agosto y forman una junta. La rebelión llega a La Paz y ' +
      'Arequipa, y termina en Umachiri (1815).',
    context:
      'La revolución del Cusco de 1814 nació del conflicto entre el cabildo, elegido según la Constitución de ' +
      'Cádiz, y la Real Audiencia. El golpe fue incruento: la guarnición se sumó y el presidente Martín de Concha y el ' +
      'regente Manuel Pardo fueron depuestos. La Junta, con José Angulo de capitán general y Mateo García Pumacahua, envió ' +
      'tres expediciones: a Huamanga, a Puno y La Paz, y a Arequipa. Las dos primeras fueron vencidas. La de Arequipa ganó ' +
      'en La Apacheta (9 o 10 de noviembre de 1814; las fuentes discrepan) y tomó presos a Picoaga y al intendente Moscoso, ' +
      'fusilados meses después. En marzo de 1815 el ejército de Juan Ramírez marchó varios días a la vista del rebelde, ' +
      'con los ríos crecidos en medio, y el día 11 cruzó el Llalli con el agua al pecho y rompió la línea de Umachiri. ' +
      'Los rebeldes se rehicieron en los cerros y contraatacaron hasta la noche. La historiografía debate si buscaban la ' +
      'independencia o la autonomía dentro de la monarquía.',
    didYouKnow:
      'Pumacahua había combatido contra Túpac Amaru II en 1780–1781. Y muchos de los veteranos realistas que vencieron en ' +
      'Umachiri eran también cusqueños.',
    epilogue:
      'Umachiri fue una derrota: murieron más de mil rebeldes. Mariano Melgar fue fusilado al día siguiente; Pumacahua fue ' +
      'ejecutado en Sicuani el 17 o 18 de marzo, y los hermanos Angulo y Béjar, en el Cusco, el 29 de mayo de 1815. ' +
      'Salvar a parte de la gente no cambia ese desenlace. Cuántos escaparon no se sabe: ese recuento es del juego, igual ' +
      'que los plazos de la carrera por los vados y que las balsas de Ramírez puedan deshacerse a cañonazos. Tampoco consta en ' +
      'qué casa se reunía la Junta ni cómo vestían los fundidores, y el cuartel estaba en realidad junto a la plaza. ' +
      'La ciudad del juego está girada y es más pequeña; cómo eran entonces el cabildo, la fuente y los portales no se sabe.',
    sources: [
      {
        text: 'Wikipedia: Rebelión del Cuzco de 1814',
        url: 'https://es.wikipedia.org/wiki/Rebeli%C3%B3n_del_Cuzco_de_1814',
      },
      { text: 'Wikipedia: Batalla de Umachiri', url: 'https://es.wikipedia.org/wiki/Batalla_de_Umachiri' },
      { text: "O'Phelan Godoy, S. La independencia en los Andes (2014)." },
      { text: 'Basadre, J. Historia de la República del Perú.' },
      {
        text: 'Squier, Peru: Incidents of Travel (1877): la plaza, el río y las casas del Cusco',
        url: 'https://kuprienko.info/george-squier-peru-incidents-of-travel-and-exploration-in-the-land-of-the-incas-1877/',
      },
      {
        text: 'Concolorcorvo, El lazarillo de ciegos caminantes (1773)',
        url: 'https://archive.org/stream/ellazarillodecie00conc_0/ellazarillodecie00conc_0_djvu.txt',
      },
      {
        text: 'Las casonas del Cusco (Apuntes de Arquitectura Digital, 2019)',
        url: 'http://apuntesdearquitecturadigital.blogspot.com/2019/01/las-casonas-del-cusco-permanencia-y.html',
      },
    ],
  },
  m_lima_1821: {
    briefing:
      'Lima, 1821. Cochrane bloquea el Callao y las montoneras cortan los caminos. Sin asaltar la capital, San Martín ' +
      'la rinde por hambre, proclama la independencia y cierra el paso a Canterac hasta que el Callao capitula.',
    context:
      'La independencia del Perú no se decidió en una sola batalla. Entre 1820 y 1821, la Expedición Libertadora de ' +
      'San Martín combinó desembarcos, montoneras, bloqueo naval y presión política. El virrey La Serna abandonó Lima ' +
      'en julio de 1821 y San Martín proclamó la independencia el 28 de julio. El primer sitio del Callao se extendió ' +
      'hasta septiembre: Canterac bajó de la sierra, entró en las fortalezas sin que San Martín le diera batalla y salió ' +
      'seis días después, sin víveres y con cientos de desertores; José de La Mar capituló el 19. La guerra continuó en la sierra hasta Junín ' +
      'y Ayacucho, en 1824.',
    didYouKnow:
      'La independencia proclamada en Lima no puso fin a la guerra: la sierra siguió en manos realistas hasta 1824, y ' +
      'el Callao, rendido en septiembre de 1821, volvió al rey en 1824 y resistió hasta enero de 1826.',
    epilogue:
      'Lima proclama la independencia y el Callao capitula en septiembre de 1821. La capital cambia de bando, pero la ' +
      'guerra continúa en la sierra. Los historiadores discuten si fue una independencia «concedida» o ' +
      '«conseguida» (Bonilla y Spalding, 1972, y las respuestas posteriores), y ya entonces se discutió si San Martín ' +
      'debió atacar a Canterac: Cochrane y Las Heras lo pidieron. El juego no zanja ninguno de los dos debates. ' +
      'Las partidas que salen de Lima a por comida y que el cerco pueda romperse en septiembre son del juego.',
    sources: [
      { text: 'García Camba, Memorias para la historia de las armas españolas en el Perú (1846), t. I' },
      { text: 'Hall, Extracts from a Journal (1824)' },
      { text: 'Stevenson, Historical and Descriptive Narrative (1825), t. III' },
      { text: 'Primer sitio del Callao (Wikipedia)', url: 'https://es.wikipedia.org/wiki/Primer_sitio_del_Callao' },
      { text: 'Independencia del Perú (Wikipedia)', url: 'https://es.wikipedia.org/wiki/Independencia_del_Per%C3%BA' },
      { text: 'Basadre, Historia de la República del Perú' },
      { text: "O'Phelan, La independencia del Perú" },
    ],
  },
  m8_independencia: {
    briefing:
      'Sierra del Perú, de agosto a diciembre de 1824. El ejército que Bolívar ha rehecho en el norte sale a buscar ' +
      'al del virrey La Serna. Lo llevas de Rancas a Junín, por la quebrada de Corpahuaico, y hasta la pampa de Quinua.',
    context:
      'San Martín proclamó la independencia en Lima el 28 de julio de 1821, pero la guerra siguió en la sierra. En ' +
      'Junín (6 de agosto de 1824) solo combatió la caballería, a lanza y sable: la patriota salía de un paso estrecho ' +
      'cuando Canterac la arrolló, y un escuadrón peruano al mando de Isidoro Suárez, que había quedado atrás, cargó a ' +
      'los perseguidores por la espalda. Una tradición muy repetida cuenta que el mayor José Andrés Rázuri le dio esa ' +
      'orden como si viniera de La Mar; el parte oficial de la batalla no la menciona y los historiadores la discuten. ' +
      'Las fuentes tampoco acuerdan las bajas realistas: 259 según el parte, 364 según Miller. Bolívar dejó el ejército ' +
      'en octubre y Sucre siguió al mando. El 3 de diciembre los realistas cayeron sobre su retaguardia en Corpahuaico; ' +
      'en esos días gente de Huanta, Huando y otros pueblos, partidaria del rey, mató a más de cien enfermos y a sus ' +
      'escoltas. El 9 de diciembre, en la pampa de la Quinua, unos 5.800 patriotas vencieron a entre 7.000 y 9.300 ' +
      'realistas, muchos de ellos nacidos en el Perú. La capitulación lleva fecha del 9; un relato la da por firmada ' +
      'al día siguiente en Huamanga. El Callao resistió hasta enero de 1826.',
    didYouKnow:
      'Para herrar los caballos en las cuatro patas, el ejército fundió casi todas las armas de fuego de su caballería. ' +
      'La ciudad de Ayacucho se llamaba Huamanga en 1824: Bolívar le dio el nombre de la batalla por decreto del 15 de ' +
      'febrero de 1825.',
    epilogue:
      'El juego junta en un mapa cuatro lugares separados por cientos de kilómetros, y cuatro meses en una partida; cada ' +
      'hombre en pantalla representa a más de cien. Son invención del juego: elegir qué escuadrón espera en Junín y ' +
      'cuándo carga, escoger entre el cañón y las mulas de munición (en Corpahuaico se perdió un cañón y también ' +
      'parte de las mulas y del parque), decidir la víspera dónde estará la reserva de Lara, que en realidad acudió ' +
      'durante el combate, y dar la señal a Córdova, que fue orden de Sucre. Los diálogos son inventados, salvo la ' +
      'proclama de Rancas y las frases de Sucre y de Córdova que recogen las crónicas. El número de cañones ' +
      'realistas en Ayacucho varía entre 11 y 15 según la fuente. Otro relato muy conocido cuenta que oficiales de los ' +
      'dos bandos se saludaron antes de la batalla.',
    sources: [
      {
        text: 'Miller, J. Memoirs of General Miller, tomo 2 (1829).',
        url: 'https://archive.org/stream/memoirsofgeneral02milliala/memoirsofgeneral02milliala_djvu.txt',
      },
      {
        text: 'Parte oficial de la batalla de Junín (1824).',
        url: 'https://es.wikisource.org/wiki/Parte_oficial_de_la_batalla_de_Jun%C3%ADn',
      },
      { text: 'Wikipedia: Batalla de Junín', url: 'https://es.wikipedia.org/wiki/Batalla_de_Jun%C3%ADn' },
      { text: 'Wikipedia: Batalla de Corpahuaico', url: 'https://es.wikipedia.org/wiki/Batalla_de_Corpahuaico' },
      { text: 'Wikipedia: Batalla de Ayacucho', url: 'https://es.wikipedia.org/wiki/Batalla_de_Ayacucho' },
      {
        text: 'Wikipedia: Capitulación de Ayacucho',
        url: 'https://es.wikipedia.org/wiki/Capitulaci%C3%B3n_de_Ayacucho',
      },
      { text: 'Basadre, J. Historia de la República del Perú.' },
    ],
  },
  m_real_felipe: {
    briefing:
      'Callao, 1825–1826. La guarnición del Callao se sublevó en febrero de 1824 y entregó la plaza a los ' +
      'realistas. José Ramón Rodil asumió el mando del Real Felipe y, tras Ayacucho, se negó a capitular. El ' +
      'general Salom lo sitió por tierra desde Bellavista y una escuadra combinada (la peruana de Martin Guise, la ' +
      'chilena de Blanco Encalada y los buques grancolombianos de Illingworth) bloqueó el puerto. Durante un año ' +
      'los sitiadores se acercaron con baterías y fosos cubiertos.',
    context:
      'El segundo sitio del Callao fue el último episodio de la guerra de independencia en el Perú. Rodil resistió ' +
      'con unos tres mil militares y miles de civiles refugiados. Hasta abril de 1825 dejó salir a 2789 personas; ' +
      'después expulsó a quienes no podía alimentar y Salom ordenó no recibirlos: quedaron entre los dos fuegos, ' +
      'hasta que los oficiales patriotas consiguieron que los acogieran. Entre mayo y septiembre, soldados pardos y ' +
      'morenos cavaron fosos hacia los muros y cuatro baterías (Bolívar, Valero, Puller y Libertad) avanzaron con ' +
      'ellos. En enero de 1826 se pasó Riera, gobernador del castillo que los realistas llamaban San Rafael y los ' +
      'patriotas Santa Rosa. Con las guías de sus minas cortadas, doscientos hombres llegados en nueve botes ' +
      'lo tomaron la noche del 8. Rodil capituló y salió con honores.',
    didYouKnow:
      'La capitulación se negoció bajo un toldo, en la cabeza de la trinchera patriota. Salom rechazó dos cláusulas y ' +
      'dio a Rodil tres horas para aceptar.',
    epilogue:
      'El Real Felipe se entrega el 23 de enero de 1826. La guerra de independencia termina en el Perú, pero el costo ' +
      'civil del sitio es parte de la historia: miles de personas refugiadas murieron por hambre y enfermedad, y las ' +
      'fuentes no coinciden en cuántas. La resistencia de Rodil y el sufrimiento del Callao se recuerdan sin ' +
      'convertirlos en una gesta. Rodil estorbó las obras del sitio con salidas; que lleguen hasta Salom es del juego.',
    sources: [
      {
        text: 'Rodríguez Aldana, «Resistencia, hambre y capitulación», Tiempos de América, 21 (2025)',
        url: 'https://www.e-revistes.uji.es/index.php/tiemposamerica/article/download/8990/9130/49505',
      },
      {
        text: 'Celis-Estrada y otros, «Real Felipe Fortress», Heritage 8(1), 23 (2025)',
        url: 'https://mdpi.com/2571-9408/8/1/23',
      },
      {
        text: 'Stiglich, El Real Felipe del Callao (1926)',
        url: 'https://archive.org/details/elrealfelipedelc00stig',
      },
      {
        text: 'Memoirs of General Miller, vol. II',
        url: 'https://archive.org/details/memoirsofgeneral00milluoft',
      },
      { text: 'Segundo sitio del Callao (Wikipedia)', url: 'https://es.wikipedia.org/wiki/Segundo_sitio_del_Callao' },
      { text: 'García Camba, Memorias para la historia de las armas españolas en el Perú' },
    ],
  },
  m_tarapaca: {
    briefing:
      'Tarapacá, 27 de noviembre de 1879. El ejército de Juan Buendía ha cruzado el desierto tras la derrota de San ' +
      'Francisco, sin cañones, sin caballos y con hambre. Tres columnas chilenas quieren cerrarlo en la quebrada. ' +
      'Cáceres sube a la pampa; Bolognesi, con fiebre, se queda en el pueblo.',
    context:
      'En la quebrada de Tarapacá había unos 3000 soldados peruanos, y otros 1400 en Pachica, adonde habían ido por ' +
      'víveres. La división chilena de Luis Arteaga sumaba unos 2300 con ocho cañones; llegó casi sin agua y se partió ' +
      'en tres columnas. La niebla de la madrugada extravió a la de Santa Cruz, que quedó sola en la pampa: la división ' +
      'de Cáceres la atacó y le tomó los cañones. Eleuterio Ramírez subió por el fondo hasta el pueblo y Bolognesi lo ' +
      'rechazó. Hacia el mediodía los Granaderos a caballo desordenaron a la línea peruana, que ya no tenía cartuchos. ' +
      'Un cronista chileno llama derrota a esa retirada; otros relatos dicen que fue para reorganizarse. Los chilenos ' +
      'bajaron a beber y a dormir sin poner guardias, y hacia las cuatro cayeron sobre ellos las divisiones de Dávila y ' +
      'Herrera. Ramírez murió en San Lorenzo, donde estaba el hospital chileno. Las casas ardieron con heridos dentro; ' +
      'fuentes chilenas acusan a soldados peruanos de haberlos matado, y el acta que reconoció el cuerpo de Ramírez lo ' +
      'describe a medio carbonizar. Chile perdió más de 500 muertos y el Perú más de 230; las cifras varían. ' +
      'Una junta de guerra decidió ir a Arica por la sierra. Los heridos graves quedaron con los cirujanos y, según un ' +
      'relato peruano, al ejército le restaban seis mulas; no consta qué cargaron. Tampoco hay acuerdo sobre la salida: ' +
      'esa misma noche, según un prisionero, o pasado el mediodía del 28, según Molinare.',
    didYouKnow:
      'Mariano Santos, un soldado del Guardias de Arequipa, tomó el estandarte del 2.º de Línea chileno. Chile lo ' +
      'recuperó en Tacna en 1880. El 27 de noviembre es en el Perú el Día de la Infantería.',
    epilogue:
      'El ejército llega a Pachica y sigue por la sierra: Mocha, Jaiña, Camiña, Codpa. Un prisionero chileno que hizo ' +
      'la misma marcha contó que un trago de agua se pagaba a un sol y que Buendía repartió pan con su propia mano. ' +
      'En Codpa, dice, faltaban más de 650 hombres; a la mayoría los encontraron después. ' +
      'Entra en Arica el 18 de diciembre. Buendía y Suárez pierden el mando y van a proceso. Tarapacá no volverá a ' +
      'ser peruana.',
    sources: [
      { text: 'Batalla de Tarapacá (Wikipedia)', url: 'https://es.wikipedia.org/wiki/Batalla_de_Tarapac%C3%A1' },
      {
        text: 'N. Molinare, Batalla de Tarapacá, 1911 (chileno, muy parcial)',
        url: 'https://www.laguerradelpacifico.cl/Biblioteca/Batalla%20de%20Tarapaca%20Nicanor%20Molinare.pdf',
      },
      {
        text: 'F. Ibarra, La batalla de Tarapacá, 1895',
        url: 'https://www.laguerradelpacifico.cl/Biblioteca/La%20Batalla%20de%20Tarapaca%20de%20Fernando%20Ibarra.pdf',
      },
      {
        text: 'Relato del sargento Gustavo Angulo, batallón Lima N.º 8',
        url: 'https://www.laguerradelpacifico.cl/Biblioteca/Batalla%20de%20Tarpac.%20Version%20del%20Sargento%20Gustavo%20Angulo.pdf',
      },
      {
        text: 'Relato del cabo Juan Plata, prisionero chileno, 1880',
        url: 'https://revistas.udec.cl/index.php/historia/article/download/4133/4059/8624',
      },
    ],
  },
  m_miraflores: {
    briefing:
      'Lima, 25 de diciembre de 1880. La Reserva sale hacia los reductos de Miraflores, la segunda línea que ha ' +
      'dispuesto Nicolás de Piérola. Vecinos de todos los oficios ayudan a cavarla. Cuando caigan San Juan y Chorrillos ' +
      'será la última, y Cáceres mandará el sector derecho, junto al mar.',
    context:
      'La defensa de Lima se libró en dos jornadas: San Juan y Chorrillos el 13 de enero de 1881, y Miraflores ' +
      'el 15 de enero. La línea de Miraflores, preparada antes del 13, iba de la costa hacia el este; las fuentes ' +
      'cuentan siete, ocho o diez reductos, separados de 600 a 1000 metros. El 15, durante una tregua mediada por el cuerpo diplomático, se ' +
      'rompió el fuego a primera hora de la tarde (no se sabe quién disparó primero: cada bando culpa al otro); la división de Pedro Lagos atacó desde ' +
      'Barranco los reductos junto al mar, con apoyo de la escuadra. La línea cedió al caer la tarde; Piérola ' +
      'dejó el campo rumbo a la sierra y el ejército se dispersó. Cáceres, herido, se ocultó en Lima y salió en ' +
      'secreto a la sierra en abril. Tras la batalla del 13, Chorrillos fue saqueado e incendiado por tropa ' +
      'chilena fuera de control; Barranco ardió el 14 y Miraflores después del 15. Lima, entregada por su ' +
      'alcalde Rufino Torrico, fue ocupada el 17 de enero.',
    didYouKnow:
      'Cáceres no salió de Miraflores hacia la sierra: herido, se escondió en Lima y escapó en abril de 1881; ' +
      'a fines de ese mes ya era jefe político y militar del centro, donde organizó la campaña de la Breña.',
    epilogue:
      'La línea cede al caer la tarde sin que lleguen los refuerzos pedidos. Cáceres, herido, se oculta en Lima; ' +
      'tres meses después, en abril, escapa a la sierra, donde empezará la resistencia de la Breña. Lima es ocupada el 17 ' +
      'de enero.',
    sources: [
      { text: 'Batalla de Miraflores (Wikipedia)', url: 'https://es.wikipedia.org/wiki/Batalla_de_Miraflores' },
      {
        text: 'Batalla de San Juan y Chorrillos (Wikipedia)',
        url: 'https://es.wikipedia.org/wiki/Batalla_de_San_Juan_y_Chorrillos',
      },
      { text: 'Basadre, Historia de la República del Perú' },
    ],
  },
  m_brena: {
    briefing:
      'Valle del Mantaro, marzo de 1882. Lima ha caído y una división chilena vive de lo que quita a los pueblos de la ' +
      'sierra. En Comas, unos comuneros esperan con piedras a un piquete que vuelve con sus reses. En julio volverá ' +
      'Cáceres, y el valle entero se levantará a la vez.',
    context:
      'El 2 de marzo de 1882 los comuneros de Comas emboscaron en Sierralumi a unos treinta y cinco Carabineros de ' +
      'Yungay; las bajas chilenas van de tres, según su parte, a treinta y cinco, según los relatos de Comas. En abril ' +
      'los pueblos del oeste del Mantaro se negaron a pagar cupos y eligieron jefes en cabildo: Manuel María Flores en ' +
      'Chupaca, el cura Buenaventura Mendoza en Huaripampa. Se avisaban con chasquis y fogatas, cortaron los puentes, ' +
      'forjaron lanzas y mandaron a los viejos, las mujeres y los niños a las alturas. El 16 corrió la noticia, falsa, de ' +
      'que Cáceres venía. El 19 tres columnas chilenas cayeron sobre Chupaca, que ardió varios días. El historiador ' +
      'Nelson Manrique cuenta unos 400 comuneros muertos, y cree que aquel parte los llevó a dar batalla en el llano de ' +
      'Carato; otro relato habla allí solo de una escaramuza. Una tradición dice que Del Canto exigió 200 doncellas a ' +
      'Chupaca: Manrique duda de que jefe alguno firmara esa orden, no de que hubiera abusos. Vicente Samaniego y otros ' +
      'dos jefes de Sicaya murieron fusilados. ' +
      'El 9 de julio Cáceres atacó Marcavalle y Pucará, mientras Juan Gastó y Ambrosio Salazar cercaban en Concepción a ' +
      'los 77 hombres de Ignacio Carrera Pinto, que murieron todos, y con ellos dos mujeres y un recién nacido. La ' +
      'división de Estanislao del Canto fusiló a vecinos, quemó el pueblo y se retiró a Tarma con cientos de enfermos ' +
      'de tifus. Hubo combates en Tarmatambo y San Juan Cruz, y la noche del 17 salió hacia La Oroya entre la niebla. ' +
      'El puente de La Oroya seguía en sus manos: el ataque de Máximo Tafur había fracasado. La división perdió 534 ' +
      'hombres entre combates, enfermedad y deserción, casi la mitad por el tifus. Un año después, en Huamachuco (10 de ' +
      'julio de 1883), Cáceres fue derrotado y Gorostiaga hizo fusilar a prisioneros y heridos. El Tratado de Ancón ' +
      '(20 de octubre de 1883) cerró la guerra. Son del juego: la tarea única de cada pueblo y lo que ' +
      'da, que Flores los mande a todos, decidir si se cree la noticia, los hombres que esos pueblos envían en julio, el ' +
      'destino de las carabinas y un solo ataque en Tarma, donde hubo dos, y las distancias, muy comprimidas.',
    didYouKnow:
      'En Sierralumi, los de Comas pusieron en la plaza cuatro ollas con agua y paja mojada: tanto humo debía de parecer ' +
      'el rancho de un ejército. En el juego las ollas hacen que la columna entre más deprisa en la trampa.',
    epilogue:
      'La sierra central queda libre, pero la guerra no está ganada. En agosto Miguel Iglesias pide la paz con cesión de ' +
      'territorio. En 1883 Cáceres marcha al norte contra la división que lo sostiene y cae derrotado en Huamachuco: a ' +
      'sus hombres se les acabaron los cartuchos y no llevaban bayoneta. Los pueblos que lucharon en el Mantaro ' +
      'reclamarán después las tierras de las haciendas.',
    sources: [
      { text: 'Campaña de la Breña (Wikipedia)', url: 'https://es.wikipedia.org/wiki/Campa%C3%B1a_de_la_Bre%C3%B1a' },
      {
        text: 'Combate de Sierralumi (L. Linares)',
        url: 'http://elinaresm.blogspot.com/2014/03/combate-de-sierralumi.html',
      },
      {
        text: 'Partes de Marcavalle y Pucará, 1882',
        url: 'http://elinaresm.blogspot.com/2012/07/130-anos-de-los-combates-de-marcavalle.html',
      },
      {
        text: 'Parte de Ambrosio Salazar sobre Concepción, 1882',
        url: 'https://es.wikisource.org/wiki/Parte_oficial_de_la_batalla_de_Concepci%C3%B3n_de_Ambrosio_Salazar_y_M%C3%A1rquez',
      },
      {
        text: 'Manrique, Los movimientos campesinos en la Guerra del Pacífico (Allpanchis, 1978)',
        url: 'https://revistas.ucsp.edu.pe/index.php/Allpanchis/article/download/1100/783/6404',
      },
      {
        text: 'Batalla de Chupaca (Municipalidad de Chupaca)',
        url: 'https://munichupaca.gob.pe/wp-content/uploads/2024/12/BATALLA-DE-CHUPACA-Y-GUIA-TURISTICA.pdf',
      },
      {
        text: 'Sobre Antonia Moreno, que enviaba armas desde Lima: Las mujeres en la Guerra del Pacífico (CEMHAL, 2023)',
        url: 'https://cemhal.org/Las_mujeres_en_guerra_del_Pacifico.pdf',
      },
      { text: 'Manrique, Campesinado y nación; Mallon, The Defense of Community' },
    ],
  },
  m_cusco_1536: {
    briefing:
      'Cusco, mayo de 1536. Manco Inca se ha alzado contra los Pizarro y sus capitanes cercan la ciudad. ' +
      'La lucha irá de los techos en llamas a las torres de Sacsayhuamán y, ocho meses después, al llano de Ollantaytambo.',
    context:
      'El gran asalto empezó el 6 de mayo de 1536. Los sitiadores bajaron desde Sacsayhuamán, tomaron los barrios altos ' +
      'y lanzaron con sus hondas piedras calientes envueltas en algodón. Los techos de paja ardieron durante días. ' +
      'Unos 190 españoles resistieron junto a la plaza con muchos aliados cañaris, chachapoyas y huancas. Hacia mediados ' +
      'de mayo Juan Pizarro salió como si huyera hacia Lima, rodeó la fortaleza y la asaltó de noche. Una pedrada en la ' +
      'cabeza lo mató días después. El sumo sacerdote Villac Umu salió de las torres a pedir refuerzos a Manco, que ' +
      'dirigía la guerra desde Calca. Un noble inca defendió la última torre hasta el final. Los documentos que cita ' +
      'Hemming lo llaman Titu Cusi Gualpa; la tradición le da el nombre de Cahuide. Durante el cerco los españoles ' +
      'mutilaron y mataron a prisioneros y a mujeres que acompañaban al ejército de Manco, para que los hombres se ' +
      'volvieran a casa. El juego no lo muestra. En agosto buena parte del ejército se fue a sembrar. En enero de 1537 ' +
      'Hernando Pizarro atacó Ollantaytambo: Manco inundó el llano, peleó a caballo y lo obligó a retirarse de noche. ' +
      'El juego junta el Cusco y Ollantaytambo, separados por unos 60 km, en un mismo mapa, y pone decenas de hombres ' +
      'donde hubo miles. Son del juego las decisiones: perseguir o no a los jinetes, cuántos salen con Villac Umu, cuántos ' +
      'van a sembrar y cuándo se suelta el agua. La «aparición» de Santiago que cuentan los cronistas es un relato ' +
      'religioso, no un hecho militar.',
    didYouKnow:
      'Suntur Huasi, el edificio redondo donde se refugiaban los españoles, no ardió. Ellos lo contaron como un milagro. ' +
      'Titu Cusi Yupanqui, hijo de Manco, dejó otra explicación: había hombres arriba apagando el fuego.',
    epilogue:
      'Manco gana en Ollantaytambo, pero no recupera el Cusco. En la primavera europea de 1537 Diego de Almagro vuelve de ' +
      'Chile y toma la ciudad; las fuentes no coinciden en el mes en que acabó el cerco. Entre dos ejércitos españoles, ' +
      'Manco se retira a Vilcabamba. Allí sus hijos resistirán hasta 1572.',
    sources: [
      {
        text: 'Prescott, History of the Conquest of Peru, libro III, cap. X',
        url: 'https://www.gutenberg.org/cache/epub/1209/pg1209.txt',
      },
      { text: 'Sitio del Cuzco (Wikipedia)', url: 'https://es.wikipedia.org/wiki/Sitio_del_Cuzco' },
      {
        text: 'Batalla de Sacsayhuamán (Wikipedia)',
        url: 'https://es.wikipedia.org/wiki/Batalla_de_Sacsayhuam%C3%A1n',
      },
      {
        text: 'Batalla de Ollantaytambo (Wikipedia)',
        url: 'https://es.wikipedia.org/wiki/Batalla_de_Ollantaytambo',
      },
      { text: 'Hemming, La conquista de los incas, cap. 10 y 11' },
    ],
  },
  m_vilcabamba: {
    briefing:
      'Vilcabamba, 1572. Túpac Amaru I gobierna el último Estado inca. El virrey Toledo envía a Martín Hurtado de ' +
      'Arbieto a acabar con él. No puedes vencer a la columna: retrásala en el bosque, en la peña y en Huayna ' +
      'Pucará, y saca de la ciudad a su gente.',
    context:
      'En 1571 murió Titu Cusi, y los suyos culparon a los religiosos que estaban con él; le sucedió su hermano ' +
      'Túpac Amaru I. En 1572 los incas mataron a Atilano de Anaya, enviado del virrey, y Toledo declaró la guerra. ' +
      'La expedición llevaba unos doscientos cincuenta españoles y cerca de dos mil aliados indígenas, entre ellos ' +
      'nobles del Cusco y cañaris. Según Martín de Murúa, los capitanes incas la esperaron con púas y lazos en el ' +
      'bosque de Cuyauchaca, y la hostigaron en una peña que se pasaba a gatas. En Huayna Pucará tenían galgas ' +
      'listas sobre el camino, pero Puma Inga reveló el plan: los soldados subieron por encima del fuerte y las ' +
      'galgas no destruyeron la columna. El 24 de junio entraron a pie en la ciudad y la hallaron vacía y humeante. ' +
      'Sus habitantes se habían llevado lo que pudieron y habían quemado los depósitos y la casa del Sol. Martín ' +
      'García de Loyola alcanzó al Inca semanas después, río abajo, junto a una hoguera. El juego reúne en un solo ' +
      'mapa muchas leguas de camino, muestra decenas de figuras por miles de personas e inventa cuánto tiempo gana ' +
      'cada retraso.',
    didYouKnow:
      'Al Inca lo alcanzaron porque esperaba a su esposa, a punto de dar a luz. Murúa cuenta que ella temía la canoa ' +
      'y que él la ayudaba con la carga.',
    epilogue:
      'Dos soldados ven de noche una hoguera: junto a ella están Túpac Amaru, su esposa y Hualpa Yupanqui. Lo llevan ' +
      'al Cusco, y en pocos días lo juzgan y lo condenan. Se le ejecuta en la plaza el 24 de septiembre de 1572. El ' +
      'Estado inca de Vilcabamba termina; la memoria del Inca siguió viva en los Andes.',
    sources: [
      { text: 'Túpac Amaru I (Wikipedia)', url: 'https://es.wikipedia.org/wiki/T%C3%BApac_Amaru_I' },
      { text: 'Incas de Vilcabamba (Wikipedia)', url: 'https://es.wikipedia.org/wiki/Incas_de_Vilcabamba' },
      {
        text: 'Bauer, B. S., Halac-Higashimori, M. y Cantarutti, G. E. (2016). Voices from Vilcabamba. University Press of Colorado.',
      },
      {
        text: 'Murúa, M. de (1616). Historia general del Perú, caps. 79-85.',
        url: 'https://www.biblioteca-antologica.org/es/wp-content/uploads/2018/03/MURUA-Historia-General-del-Per%C3%BA.pdf',
      },
      { text: 'Hemming, La conquista de los incas' },
    ],
  },
  m9_guerra_pacifico: {
    briefing:
      'Arica, 17 de marzo de 1880. La corbeta «Unión» burla el bloqueo, descarga bajo el fuego y escapa. En junio, vencido ' +
      'el ejército aliado junto a Tacna, la plaza queda sin socorro. ' +
      'Francisco Bolognesi rechaza la rendición, aguanta el bombardeo y cae el día 7 en la cumbre del Morro.',
    context:
      'En la Guerra del Pacífico (1879–1883), nacida de la disputa por el salitre de Antofagasta y de la alianza ' +
      'defensiva peruano-boliviana de 1873, el Perú y Bolivia se enfrentaron a Chile. La derrota de Miguel Grau en ' +
      'Angamos (8 de octubre de 1879) entregó el mar, y la del Alto de la Alianza (26 de mayo de 1880) dejó sola a Arica. ' +
      'El 17 de marzo la «Unión», mandada por Manuel Villavicencio, había entrado de noche en el puerto bloqueado. Desde el ' +
      'Morro la tomaron por enemiga, hasta que More y Espinoza la reconocieron. Bajó calzado, lona, dos ametralladoras, cien ' +
      'mil tiros y la torpedera «Alianza» mientras cargaba carbón desde lanchas, con el «Huáscar» y el «Cochrane» tirándole. ' +
      'Hacia las cinco de la tarde, reunidos los comandantes chilenos en el «Cochrane», salió pegada a la isla del Alacrán. ' +
      'El 2 de junio cayó preso Teodoro Elmore, el ingeniero que había minado los accesos. El 5, el mayor Juan de la Cruz ' +
      'Salvo pidió la plaza y Bolognesi consultó a sus jefes antes de responder. El 6 bombardearon el ejército y la ' +
      'escuadra: un tiro del Morro entró en el Cochrane y le causó una treintena de bajas, y la Covadonga recibió dos. ' +
      'Esa tarde el Lautaro asomó por la playa del norte y Bolognesi mandó allí a la Octava División. El asalto llegó de ' +
      'noche por el lado contrario: hacia las cinco y media del 7, el 3.º y el 4.º de Línea, dirigidos por Pedro Lagos, ' +
      'cayeron sobre la Ciudadela y el fuerte Este. Voló el polvorín de la Ciudadela, sin que las fuentes acuerden quién ' +
      'le prendió fuego. La Octava cruzó la ciudad a la carrera; solo una parte llegó arriba. La mina grande del Morro no ' +
      'estalló, los artilleros inutilizaron sus cañones y la tripulación del Manco Cápac echó a pique el monitor.\n' +
      'En el juego la jornada de la «Unión» dura unos tres minutos. Las cuadrillas y sus plazos, las cajas bajadas en lancha ' +
      'y las órdenes al monitor y a los cañones son del juego. No consta que el cargamento, destinado al ejército del sur, ' +
      'se quedara en Arica: que parte de los cartuchos sirva en junio es una licencia. El parte del jefe de estado mayor cuenta ' +
      'un muerto y ocho heridos; otro relato peruano, dos muertos y varios heridos. Hay decenas de soldados por miles, el Morro mide 18 metros en vez de unos 130 y los tres días caben en ' +
      'una partida. El reparto de la Séptima División, la puntería de los cañones, la opción de traer media división la ' +
      'noche antes, el sitio de las minas y los cartuchos contados del final son decisiones del juego. También los ' +
      'diálogos, menos la respuesta de Bolognesi.',
    didYouKnow:
      'Nadie sabe con certeza cómo murió Bolognesi. El parte peruano lo da por muerto en la defensa; el chileno Nicanor ' +
      'Molinare escribió que ya estaba herido y rendido cuando lo remataron. Tampoco hay prueba firme del salto a caballo ' +
      'de Alfonso Ugarte, que es tradición. La respuesta del «último cartucho» la recoge Vicuña Mackenna en 1881.',
    epilogue:
      'La plaza cayó el 7 de junio de 1880, antes de las ocho de la mañana. Murieron Bolognesi, More, Ugarte, Inclán, ' +
      'Zavala y Arias, y con ellos cerca de la mitad de la guarnición. Tras la voladura de los fuertes se mató a hombres ' +
      'heridos o rendidos: lo cuentan los peruanos y lo admiten relatos chilenos, que lo atribuyen a la ira por las minas. ' +
      'Roque Sáenz Peña, argentino y voluntario, quedó herido y prisionero. La guerra siguió hasta 1883.',
    sources: [
      {
        text: 'Gamio Palacio, F. (1949). El vicealmirante Villavicencio, comandante de la corbeta Unión (conferencia de homenaje).',
        url: 'https://archivohistoricodemarina.mil.pe/repo/data/DOCUMENTOS/BIBLIOTECA/LIBROS%20Y%20MISCELANEOS/MISCELANEOS/pdf/EL%20VicealmiranteVillavicencio%20comandante%20la%20Corbeta%20Uni%C3%B3n.pdf',
      },
      {
        text: 'La Torre, J. de (18 de marzo de 1880). Parte oficial sobre la defensa de la corbeta Unión en Arica.',
        url: 'https://www.grau.pe/docs/panizo/1880-03-18-defensa-de-corbeta-union.pdf',
      },
      {
        text: 'De la Torre, M. C. (1880). Parte oficial de la batalla de Arica (extractos en Correo).',
        url: 'https://diariocorreo.pe/miscelanea/batalla-de-arica-el-parte-militar-de-manuel-c-de-la-torre-tras-la-gesta-heroica-peruana-593128/',
      },
      {
        text: 'El Peruano: los telegramas de Bolognesi desde Arica',
        url: 'https://elperuano.pe/noticia/96989-conozca-el-contenido-de-los-telegramas-que-envio-francisco-bolognesi-desde-arica',
      },
      {
        text: 'Molinare, N. (1911). Asalto y toma de Arica (versión chilena).',
        url: 'https://www.laguerradelpacifico.cl/Biblioteca/Asalto%20y%20Toma%20de%20Arica%20de%20Nicanor%20Molinare.pdf',
      },
      { text: 'Sater, W. (2007). Andean Tragedy: Fighting the War of the Pacific, 1879–1884.' },
      { text: 'Vicuña Mackenna, B. (1881). Historia de la campaña de Tacna y Arica.' },
      { text: 'Wikipedia: Batalla de Arica', url: 'https://es.wikipedia.org/wiki/Batalla_de_Arica' },
    ],
  },
};

export function getEducational(missionId: string): EducationalMission | undefined {
  return EDUCATIONAL[missionId];
}
