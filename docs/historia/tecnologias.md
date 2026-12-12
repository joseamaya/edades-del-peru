# Tecnologías — ventana histórica

Las tecnologías (`src/model/defs/techs.ts`) se limitan por una **ventana histórica**:

- `minPeriod`: periodo más antiguo en que la tecnología es plausible (suelo).
- `maxPeriod`: periodo más reciente (inclusive); si falta, aplica desde `minPeriod` en adelante.

La comprobación vive en `techAvailable(tech, period)` y se aplica de forma central en `Building.queueTech`, en el
panel de investigación del HUD y en la IA. Una tecnología solo existe dentro de su ventana: ni antes (cronología)
ni después/otra cultura (ámbito).

## Ventanas con techo (`maxPeriod`)

| Tecnología | Ventana | Motivo |
|---|---|---|
| Telar Andino (`andean_loom`) | Horizonte Temprano → Virreinato | Tradición textil de las civilizaciones andinas (Paracas, Nazca, Wari, Inca); continuó en el Cusco y Vilcabamba coloniales. |
| Quipus y Vigías (`quipus_watchers`) | Horizonte Medio → Virreinato, Wari e Inca | Registro por quipus de tradición andina (Wari–Inca); los quipus coloniales siguieron en uso. |
| Palabra del Amauta (`amauta_words`) | Horizonte Tardío, solo Inca | El *amauta* es un sabio/maestro inca. |
| Chasquis Veloces (`swift_chasquis`) | Horizonte Tardío, solo Inca | Los *chasquis* son los correos del Estado inca; el efecto de capacidad es una abstracción logística, no una afirmación de que transportaran carga. |
| Metalurgia Moche (`moche_metallurgy`) | Intermedio Temprano, solo Moche | Metalurgia y talleres moches; el efecto de ataque es una abstracción de sus armas de metal. |
| Intercambio Interregional (`caral_trade`) | Arcaico Tardío, solo Caral | Intercambio costa-sierra-selva documentado para Caral-Supe. Requiere Redes de Algodón: el intercambio pescado-algodón entre Áspero y el valle es el primer eslabón documentado. |
| Cantería de Chavín (`chavin_stonework`) | Horizonte Temprano, solo Chavín | Corte y pulido de la piedra monumental; +15% de recolección de piedra como abstracción del trabajo documentado. El Lanzón es un espacio del templo, no una tecnología. |
| Textiles de Paracas (`paracas_textiles`) | Horizonte Temprano, solo Paracas | Textilería paracas y su intercambio; el efecto de capacidad es una abstracción. |
| Fardos Funerarios (`paracas_funeral`) | Intermedio Temprano, solo Paracas | Fardos funerarios paracas; el efecto de armadura es una abstracción. |
| Orejeras de Pashash (`recuay_gold`) | Intermedio Temprano, solo Recuay | Orfebrería y orejeras de Pashash. |
| Colonos wari (`wari_mitimaes`) | Horizonte Medio, solo Wari | Colonos en los centros provinciales (hipótesis de Schreiber 1992; «mitimaes» es el nombre de la institución inca parecida); el efecto de velocidad es una abstracción logística. |
| Monolitos de Tiahuanaco (`tiahuanaco_monoliths`) | Intermedio Temprano → Horizonte Medio, solo Tiahuanaco | Escultura lítica y monolitos tiahuanacotas, con su auge en el Horizonte Medio (m4); el efecto de armadura es una abstracción. |
| Momia Ancestral (`chanca_mummy`) | Intermedio Tardío → Horizonte Tardío, solo Chanca | Los chancas llevaban la momia de sus antepasados al combate; la guerra chanca abre el Horizonte Tardío (m5). |
| Tumi Ceremonial (`chimu_tumi`) | Intermedio Tardío → Horizonte Tardío, solo Chimú | Orfebrería y tumi chimú; la conquista inca del Chimú (c. 1470) cae en el Horizonte Tardío (m6). |
| Puerta del Sol (`tiahuanaco_gate`) | Horizonte Medio, solo Tiahuanaco | Astronomía y culto tiahuanacota; el efecto de visión es una abstracción. |
| Plazas Fortificadas (`realista_plazas`) | Virreinato → Independencia, solo Realistas | Defensa de las plazas del ejército virreinal; el efecto de armadura es una abstracción. |
| Campaña de la Sierra (`patriota_sierra`) | Independencia, solo Patriotas | Campaña de la sierra y montoneras; el efecto de velocidad es una abstracción. |
| Defensa del Puerto (`republica_puerto`) | República → Contemporáneo, solo República | Defensa portuaria y de Arica (1880); el efecto de armadura es una abstracción. |
| Escuadra Blindada (`chile_escuadra`) | República, solo Chile | Escuadra blindada chilena (Cochrane); el efecto de visión es una abstracción. |

## Suelo por cronología (`minPeriod`)

| Tecnología | Desde | Motivo |
|---|---|---|
| Canal de Regadío (`irrigation_canal`) | Arcaico Tardío | Riego y canales (Caral). |
| Arco y Boleadora (`bow_and_bolas`) | Horizonte Temprano → Horizonte Tardío | Armamento de caza/guerra prehispánico; el arco deja de ser la puerta de la línea de élite tras 1532. |
| Metalurgia de la Plata (`silver_metallurgy`) | Horizonte Temprano | Metalurgia andina de la plata. |
| Mosquetería (`musketry`) | Virreinato | Formación y fuego de mosquete; desbloquea al Mosquetero de élite. |
| Instrucción de Fusilería (`rifle_drill`) | Independencia → | Puntería y fuego de fusil; desbloquea al Tirador de Élite republicano. |
| Caballería de Choque (`shock_cavalry`) | Virreinato | El caballo llega con la conquista (1532). |
| Máquinas de Asedio (`siege_engines`), Morteros (`siege_mortars`) | Virreinato | Asedio y pólvora tras 1532. |
| Obrajes y Talleres (`workshops`) | Virreinato | Los **obrajes** son talleres textiles coloniales (no existían antes de 1532). |
| Cazadores (`hunters`) | Virreinato | Cazadores de largo alcance con pólvora. |
| Evangelización (`evangelization`) | Virreinato | Doctrinas y misiones: desbloquea al **Misionero** (conversor colonial). |
| Producción en Serie (`mass_production`) | República | Producción industrial seriada (posterior a la Independencia). |
| Defensa Antiaérea, Blindajes Pesados, Cohetería, Ingeniería Blindada, Hidroeléctricas | Contemporáneo | Tecnología del siglo XX. |

## La línea de élite (`RIFLEMAN`)

`RIFLEMAN` es un id legado que cambia de identidad por época: **Arquero** en el mundo prehispánico,
**Mosquetero** en el Virreinato y **Tirador de Élite** desde la Independencia. Su puerta tecnológica también
cambia: `bow_and_bolas` hasta el Horizonte Tardío, `musketry` en el Virreinato y `rifle_drill` desde la
Independencia. Así el jugador de 1814 o 1880 no investiga un arco prehispánico para entrenar fusileros.

## Nota de diseño (conversores)

La conversión de unidades la dan dos unidades culturalmente acotadas: el **Amauta** (`amauta_words`, inca,
Horizonte Tardío) y el **Misionero** (`evangelization`, colonial/republicano, Virreinato en adelante). Así cada
época con acceso a un conversor lo tiene con la figura histórica que le corresponde.

## Fuentes

- Rowe, J. H. (1962) y Lumbreras, L. G.: periodización andina (Horizontes e Intermedios).
- Quipu / chasqui / amauta: Garcilaso de la Vega, *Comentarios reales* (1609); Cieza de León, *Crónica del Perú*.
- Textiles prehispánicos: Tello, J. C. (1929), *Antiguo Perú*; dossier [`civilizaciones/paracas.md`](./civilizaciones/paracas.md).
- Obrajes coloniales: Wikipedia, [Obraje](https://es.wikipedia.org/wiki/Obraje); Assadourian, C. S., *El sistema de la economía colonial* (1982).
- Caballo y ganadería colonial: dossier del Virreinato en [`fuentes.md`](./fuentes.md).
- Dragones y uniformes: [`atuendos.md`](./atuendos.md) §3.
- Mosquetería y fusilería: ordenanzas de infantería europeas y americanas de los siglos XVIII–XIX; las ventanas son una abstracción jugable.
- Montoneras y campaña de la sierra: [`civilizaciones/patriotas.md`](./civilizaciones/patriotas.md) e
  [`campanas/independencia.md`](./campanas/independencia.md).
- Defensa de Arica y artillería: [`civilizaciones/republica.md`](./civilizaciones/republica.md),
  [`civilizaciones/chile.md`](./civilizaciones/chile.md) y
  [`campanas/guerra_del_pacifico.md`](./campanas/guerra_del_pacifico.md).

Véase el listado completo en [`fuentes.md`](./fuentes.md).
