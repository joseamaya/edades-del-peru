# Campaña 6 — La Guerra del Norte (Chimú–Inca, c. 1460–1470)

- **Periodo**: Horizonte Tardío (P5) según la convención del juego (ver `periodizacion.md`); en el esquema de
  Rowe, c. 1470 cae aún antes del inicio del P5 (c. 1476).
- **Fecha**: c. **1460–1470**, cronología tradicional (Rowe 1948, «The Kingdom of Chimor»); probablemente
  demasiado tardía según las fechas radiocarbónicas de la expansión inca (Ogburn 2012; Marsh et al. 2017).
- **Lugar**: costa norte y centro del actual Perú: **Paramonga** (valle de Fortaleza, unos 350 km de costa al
  sur-sureste de Chan Chan; Cieza, _Señorío_, cap. LVIII, n. 219: «cerca de la costa, al sur de Guarmey»),
  **Huarmey**, valle del **Santa**, hasta **Chan Chan**, en el valle de **Moche** (Trujillo).
- **Bandos**: **Imperio incaico** (Túpac Yupanqui) vs **Reino Chimú** (Minchancaman).
- **Comandantes**:
  - Inca: **Túpac Yupanqui** (auqui/hijo de Pachacútec), con refuerzos de curacas de **Pachacámac** y
    **Runahuanac** (según Garcilaso).
  - Chimú: **Minchancaman** (Cie-quich). **Querrotumi** aparece solo en Calancha (_Corónica moralizada_,
    1638), una fuente agustina tardía; su papel en Paramonga no está verificado.
- **Contexto histórico**: el Tahuantinsuyo ya domina el Collao y la sierra hasta Cajamarca; según Garcilaso,
  también la costa central (Chincha, Pachacámac). Cieza, en cambio, pone el Huarco y Chincha bajo Túpac ya
  como Inca, es decir, después de Chimor. Minchancaman rechazó someterse.
- **Tres versiones de la campaña**:
  - **Garcilaso** (_Comentarios reales_, lib. VI): avance de sur a norte por Parmunca (Paramonga), Huallmi
    (Huarmey) y Santa. **Es la versión que sigue la misión.**
  - **Cieza** (_Señorío_, cap. LVIII): Túpac, ya Inca, baja por la costa de norte a sur desde Túmbez, gana
    una «guerra cruel» en el valle de Chimu y perdona; después manda construir la fortaleza de Parmunquilla,
    de modo que Paramonga sería obra inca. Garcilaso (VI.33) coincide en esto: el príncipe mandó levantar la
    fortaleza de Parmunca «en memoria de su victoria». La arqueología discute si fue fortaleza o templo.
  - **Sarmiento** (caps. XXXVIII y XLIV): el primer choque es de **Cápac Yupanqui**, que captura a Chimu
    Cápac, aliado de Guzmango Cápac, en **Cajamarca**; Túpac conquista después los valles de Pacasmayo y
    Chimu bajando de la sierra.
- **El canal**: algunas versiones cuentan que los incas cortaron el agua de riego de Chan Chan
  (es.wikipedia lo recoge sin citar un pasaje concreto). **No aparece en Cieza ni en Sarmiento.** Además,
  Chan Chan bebía sobre todo de **más de 140 pozos escalonados** que alcanzaban la capa freática; los canales
  (Vichansao, el intervalle La Cumbre) regaban campos. Cortar un canal amenazaba las cosechas, no el agua
  potable (Moseley y Day 1982; Ortloff, Moseley y Feldman 1982).
- **Desenlace documentado**: victoria inca; **Minchancaman** es llevado preso al Cusco (Rowe 1948, sobre la
  _Historia anónima de Trujillo_, 1604) y le sucede Chumuncaur; orfebres chimúes son trasladados al Cusco
  (Cieza, cap. LVIII). El territorio chimú queda bajo el Tahuantinsuyo. La revuelta de Querrotumi de 1475 es
  tradición de fuente tardía.
- **Mapa**: `costa` con canal y Chan Chan.
- **En el juego**: el canal arranca abierto y su compuerta solo responde cuando el dique está en pie (field
  card `chimu_canal`). Cuatro actos: I tomar **Paramonga**, en el borde sur del mapa; II llevar 150 de piedra
  a la toma del canal, levantar un dique en un turno de trabajo, cerrar la compuerta y sostener el dique
  contra la columna que sale de la ciudad; III marchar a la ciudadela y sostener la capitulación, que es una
  tregua; IV llevar 200 de plata al conjunto (los orfebres que van al Cusco), trazar y levantar un **centro
  administrativo inca** junto a la ciudad conquistada. El mapa comprime los ~400 km de costa entre Paramonga y
  el valle de Moche, y lo declara en la intro y en el acto II. El contraataque chimú sale del lado de la
  ciudad y ya no se atribuye a Querrotumi. Cerrar el agua no termina la misión. Chan Chan se representa con
  el centro enemigo, un compuesto de adobe y una ciudadela con muro perimetral de una sola entrada y
  depósitos; la geometría del canal, el dique y el centro inca son visual-only. La línea a distancia inca es
  de **honderos** (`INCA_SLINGER`); no se añaden arqueros ni mercado, y el arsenal se etiqueta «Casa de
  armas».
- **El centro inca**: tras la conquista, el Tahuantinsuyo gobernó la costa norte desde centros
  administrativos nuevos o reformados, como **Farfán** en el valle de Jequetepeque, donde un recinto de
  estilo chimú recibió arquitectura y funciones incas (Mackey 2010). El centro del juego (kallanka, ushnu y
  recinto de adobe) es una composición inferida de esos rasgos, no la reconstrucción de un sitio concreto, y
  se coloca junto a Chan Chan por compresión del mapa.
- **Pendiente**: en la realidad los canales de Chan Chan salen del río Moche, al este y sureste de la
  ciudad. En el mapa el canal queda al suroeste de Chan Chan, sobre el corredor tallado en
  `scripts/build_chimu_heightmap.py`; moverlo exige regenerar el heightmap.

## Certeza

| Afirmación                                                          | Certeza                                                                               | Base                                                       |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| La campaña inca contra Chimor                                       | Documentado por las crónicas                                                          | Cieza cap. LVIII; Sarmiento caps. XXXVIII, XLIV; Garcilaso |
| El avance de sur a norte por Paramonga, Huarmey y el Santa          | Una de tres versiones (Garcilaso)                                                     | Garcilaso, lib. VI                                         |
| El corte del canal                                                  | Tradición tardía, no confirmada en Cieza ni Sarmiento; trazado y compuerta abstraídos | es.wikipedia sin cita; Moseley y Day 1982                  |
| El canal abastecía de agua potable a la ciudad                      | Incorrecto: la ciudad bebía de pozos; los canales regaban                             | Moseley y Day 1982; Ortloff et al. 1982                    |
| La capitulación de Chan Chan y el traslado de Minchancaman al Cusco | Documentado                                                                           | Rowe 1948; Cieza cap. LVIII                                |
| Querrotumi, su papel en Paramonga y la revuelta de 1475             | Tradición, fuente tardía                                                              | Calancha 1638                                              |
| Fecha c. 1460–1470                                                  | Cronología tradicional                                                                | Rowe 1948; Ogburn 2012                                     |
| Paramonga a la distancia del mapa                                   | Abstracción (son ~400 km)                                                             | Este dossier                                               |
| El trazado exacto del canal y la compuerta                          | Abstracción jugable                                                                   | Este dossier y `docs/design/chimu-model-mission.md`        |
| Los actos, la rendición de 30 s y la toma opcional del centro       | Abstracción jugable                                                                   | Este dossier                                               |
| El dique de tierra y piedra en la toma del canal                    | Abstracción jugable: convierte el corte en una tarea; no es una estructura registrada | Este dossier                                               |
| El traslado de orfebres chimúes al Cusco                            | Documentado                                                                           | Cieza cap. LVIII                                           |
| Centros administrativos incas en la costa norte (p. ej. Farfán)     | Documentado por la arqueología                                                        | Mackey 2010                                                |
| El centro inca junto a Chan Chan, su forma y su construcción        | Inferido: composición de rasgos incas, ubicada por compresión del mapa                | Este dossier y `docs/design/chimu-model-mission.md`        |

## Fuentes

- Cieza de León, P. _El señorío de los Incas_, caps. LVIII–LIX. Trad. Markham, 1883:
  https://www.gutenberg.org/ebooks/48785
- Sarmiento de Gamboa, P. _Historia de los Incas_ (1572), caps. XXXVIII y XLIV. Trad. Markham, 1907:
  https://www.gutenberg.org/ebooks/20218
- Garcilaso de la Vega, I. _Comentarios reales_ (1609), lib. VI.
- Calancha, A. de la (1638). _Corónica moralizada del orden de San Agustín en el Perú_.
- Rowe, J. H. (1948). «The Kingdom of Chimor». _Acta Americana_ 6: 26–59.
- Mackey, C. J. (2010). «The Socioeconomic and Ideological Transformation of Farfán under Inka Rule». En
  M. Malpass y S. Alconini (eds.), _Distant Provinces in the Inka Empire_. Univ. of Iowa Press.
- Moseley, M. E. y Day, K. C. (eds.) (1982). _Chan Chan: Andean Desert City_. Univ. of New Mexico Press.
- Ortloff, C., Moseley, M. y Feldman, R. (1982). «Hydraulic Engineering Aspects of the Chimu Chicama-Moche
  Intervalley Canal». _American Antiquity_ 47(3): 572–595. https://doi.org/10.2307/280236
- UNESCO: [Chan Chan Archaeological Zone](https://whc.unesco.org/en/list/366/).
- Wikipedia: [Guerra chimú-inca](https://es.wikipedia.org/wiki/Guerra_chim%C3%BA-inca), [Cultura chimú](https://es.wikipedia.org/wiki/Cultura_chim%C3%BA).
