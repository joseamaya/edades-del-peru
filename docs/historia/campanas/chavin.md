# Campaña 2 — El Oráculo de Chavín

- **Periodo**: Horizonte Temprano / Formativo (P1).
- **Fecha de la misión**: c. 950–400 a.C. (Templo Viejo, Templo Nuevo y abandono). Burger (2019) fecha
  por AMS Urabarriu 950–800, Chakinani 800–700 y Janabarriu 700–400 cal a.C., con el sitio abandonado
  hacia 400 a.C.; Rick et al. (2009) sitúan el inicio monumental antes de 1200 a.C. y el fin de la función
  ceremonial antes de 500–400 a.C. Discrepan sobre el inicio, no sobre el final. Acto III c. 700 a.C.
  (Templo Nuevo), acto IV c. 500–400 a.C.
- **Lugar**: **Chavín de Huántar**, en la confluencia del Huachecsa (Wacheqsa) con el Mosna, sobre la margen
  occidental del Mosna, Callejón de Conchucos (Áncash), 3180 msnm. Rick lee la confluencia como deliberada
  (_tinkuy_).
- **Bandos**: **Chavín** (jugador) frente a **Paracas** (costa sur; coetáneos).
- **Comandantes**: **no se conocen nombres**; Chavín era una sociedad teocrática liderada por especialistas
  religiosos. No se inventan personajes.
- **Contexto histórico**: Chavín de Huántar fue un centro ceremonial y de peregrinaje (oráculo) cuya
  influencia artística y religiosa se difundió por buena parte de los Andes centrales.
- **Objetivos históricos (adaptados al juego)**:
  1. Recibir peregrinos y ofrendas para sostener el oráculo.
  2. Construir el Templo Viejo y su cámara del Lanzón.
  3. Ampliar el centro con el Templo Nuevo y la Portada de las Falcónidas.
  4. Sostener el prestigio y cerrar el ciclo con el declive documentado, sin guerra inventada.
- **Mapa**: `andes` con heightfield autorado (`scripts/build_chavin_heightmap.py`): el Huachecsa corre de
  oeste a este al norte de la terraza y se une al Mosna, que baja de norte a sur junto al flanco este del
  templo; un vado cruza el Mosna al este de la terraza. La posición intermedia entre costa, sierra y selva
  (vía Mosna–Puchka–Marañón) explica la fauna tropical de su iconografía.
- **Desenlace documentado**: hacia 500–400 a.C. el centro dejó de funcionar como oráculo; su influencia se
  fragmentó en tradiciones regionales que dan paso al Intermedio Temprano.
- **Nota**: **no hay guerra directa documentada** Chavín–Paracas; el emparejamiento es de coetaneidad.
- **En el juego**: cuatro actos. El jugador entrega ofrendas de alimentos en el Edificio B, construye el
  Depósito y dos andenes, reúne piedra, madera y comida para el Templo Viejo y lo levanta en dos turnos de
  obra, recibe peregrinos, abre la feria, investiga el Peregrinaje al Lanzón, reúne los materiales del Templo
  Nuevo y lo amplía en dos turnos más, y despide a la comunidad con el declive documentado. El sitio usa un kit
  de arquitectura por fases (`old_temple_foundation`, `old_temple_wings`, `old_temple`,
  `new_temple_foundation`, `new_temple_body`, `new_temple`, `apogee`, `decline`) orientado como el plano
  documentado: el Templo Viejo en U abierto al este con la Plaza Circular entre sus brazos, el Templo Nuevo
  sobre el ala sur con la Portada en su muro este y la Plaza Mayor delante; mampostería de hiladas anchas y
  delgadas alternas, cornisa y cabezas clavas; viviendas de piedra alrededor y peregrinos que suben desde el
  vado del Mosna. El Lanzón del juego es una reconstrucción propia, no la malla escaneada de CyArk. La
  secuencia de las ampliaciones (alas → Edificio B; Edificio A → Portada) es una síntesis divulgativa.

## Tabla de certeza

| Elemento                               | Estado                                                                           | En el juego                                                                                                                                                                   |
| -------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Templo Viejo / Edificio B              | Documentado en planta; alturas inferidas                                         | Volumen, terrazas y acceso; la cámara del Lanzón se simplifica.                                                                                                               |
| Templo Nuevo / Edificio A / “Castillo” | Documentado; secuencia y remates inferidos                                       | Terraza monumental y fachada este; proporciones de juego.                                                                                                                     |
| Plaza Circular Hundida / atrio         | Documentado                                                                      | Pavimento, gradas y relación con el Templo Viejo.                                                                                                                             |
| Portada de las Falcónidas              | Documentado; relieves interpretativos                                            | Columnas, jambas y friso partido. Algunas síntesis describen un dintel tallado con falcónidas sobre las columnas; pendiente de verificar en Kembel (2008) antes de modelarlo. |
| Galerías, ductos y drenajes            | Documentado                                                                      | Una secuencia representativa, no las más de treinta galerías conocidas (la cifra crece con cada temporada).                                                                   |
| Lanzón                                 | Documentado; escaneo CyArk excluido                                              | Reconstrucción propia, baja en polígonos; no es la malla escaneada.                                                                                                           |
| Confluencia Huachecsa–Mosna, Conchucos | Documentado / inferido                                                           | Dos ríos, terraza, laderas y niebla de altura.                                                                                                                                |
| Peregrinación y ofrendas               | Documentado                                                                      | Objetivos de `deliver` de alimentos, `hold` y feria; las ofrendas son comida y trabajo, no plata.                                                                             |
| Bienes exóticos                        | Documentado (pututos de strombus, spondylus, obsidiana, cerámica fina)           | Texto narrado; no se modelan conchas ni obsidiana. La plata solo costea la feria como abstracción de los bienes de intercambio, no es una ofrenda.                            |
| Depósito, acopio y turnos de obra      | Abstracción jugable                                                              | El proyecto monumental (reunir piedra/madera/comida, iniciar desde la ficha y consumir lo guardado) es una síntesis jugable, no una secuencia fechada.                        |
| Secuencia exacta de construcción       | Debatida                                                                         | Fases de juego simplificadas (`old_temple_wings`, `new_temple_body`) y etiquetadas como síntesis divulgativa.                                                                 |
| Declive                                | Documentado                                                                      | Se retiran las ramadas de la feria y se apagan los fuegos; no se inventa un ritual de cierre (el sellado de Caral sí está documentado).                                       |
| Fechas absolutas                       | Inicio debatido (Rick antes de 1200; Burger ~950 a.C.); final hacia 500–400 a.C. | Ventana c. 950–400 a.C.; el aviso del juego cita ambas escuelas.                                                                                                              |

## Fuentes

- UNESCO, _Chavín (Archaeological Site)_, n.º 330: <https://whc.unesco.org/en/list/330/>.
- Ministerio de Cultura, Plan de Manejo 2020 y ficha de Patrimonio Mundial: Chavín.
- Rick, J. W. et al. (1998). «La arquitectura del complejo ceremonial de Chavín de Huántar». _Boletín de Arqueología PUCP_.
- Rick, J. W. et al. (2009). «La cronología de Chavín de Huántar y sus implicancias para el Periodo Formativo». _Boletín de Arqueología PUCP_.
- Burger, R. L. (1992). _Chavín and the Origins of Andean Civilization_. Londres: Thames & Hudson (reed. en rústica, 1995).
- Burger, R. L. (2019). «Understanding the Socioeconomic Trajectory of Chavín de Huántar: A New Radiocarbon Sequence and Its Wider Implications». _Latin American Antiquity_ 30(2): 373–392. <https://doi.org/10.1017/laq.2019.17>.
- Stanford CCRMA, Chavín de Huántar Archaeological Acoustics Project (pututos): <https://ccrma.stanford.edu/groups/chavin/pututus.html>.
- Pulgar Vidal, J. (1987). _Geografía del Perú: las ocho regiones naturales_ (región Quechua; vegetación del mapa).
- Kembel, S. R. (2001). _Architectural Sequence and Chronology at Chavín de Huántar, Perú_ (tesis doctoral).
- Wikipedia: [Cultura chavín](https://es.wikipedia.org/wiki/Cultura_chav%C3%ADn), [Horizonte Temprano](https://es.wikipedia.org/wiki/Horizonte_Temprano).
