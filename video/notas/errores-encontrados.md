# Errores encontrados al preparar los episodios 5–20

No se ha corregido nada en el juego: esto es una lista para revisar. Las rutas son relativas a la raíz del repo.

## Errores históricos o frases dudosas en los textos del juego

### Tahuantinsuyo
- **`src/campaign/defs/missions/m6_chimu_inca.ts:38`** (victoria): "El canal está cortado y Chan Chan capitula." Presenta el corte del canal como la causa de la rendición. El propio dossier del juego (`docs/historia/campanas/chimu_inca.md`) dice que es una tradición tardía que no mencionan ni Cieza ni Sarmiento.
  Propuesta: "Chan Chan capitula. Minchancaman es llevado al Cusco…" o "Según algunas versiones, sin riego…".
- **`m6_chimu_inca.ts:539` y `:572`**: "Junto a Chan Chan, el Tahuantinsuyo levanta su propio centro… Desde aquí se gobierna la costa norte." No hay documentado un centro inca junto a Chan Chan; el caso real es Farfán, en el valle de Jequetepeque.
  Propuesta: "En la costa norte, el Tahuantinsuyo gobernó desde centros como Farfán; el mapa lo acerca a Chan Chan."
- **`m6_chimu_inca.ts:35` y `:52`**: "Solo falta el poderoso Reino Chimú." Exagera: Quito y buena parte del norte se conquistaron después.
  Propuesta: "Al norte queda el poderoso Reino Chimú."
- **`m6_chimu_inca.ts:524`** (diálogo): "Sin riego, Chan Chan no aguantará un asedio." Es aceptable como lo que dice un personaje, pero refuerza la misma premisa no confirmada.

### Virreinato
- **`src/campaign/defs/campaigns.ts:79`**: "Dos siglos y medio después" (de 1572 a 1780). Son unos 208 años.
  Propuesta: "Dos siglos después".
- **`m_cusco_1536.ts:553` y `educational.ts:549`**: "el orejón Titu Cusi Gualpa resistió en las torres". Los cronistas (Pedro Pizarro, *Relación del sitio*) no dan el nombre; viene de la tradición posterior, igual que "Cahuide".
  Propuesta: "un orejón, al que la tradición llama Titu Cusi Gualpa o Cahuide, …".
- **`m_cusco_1536.ts:165` y `cinematics.ts:176`**: "La lucha por Sacsayhuamán decide el cerco" y "La guerra se decide en Sacsayhuamán". Exageran: el cerco siguió meses y terminó cuando el ejército se dispersó para sembrar.
  Propuesta: "fue un momento clave del cerco".
- **`m_cusco_1536.ts:405`**: "5 de mayo de 1536", mientras que `educational.ts` dice 6 de mayo. Hay que unificar las fechas.
- **`cinematics.ts:197` y `educational.ts:316,326`**: "decreta/decretó la libertad de los esclavos". El bando del 16 de noviembre de 1780 ofreció la libertad a los esclavos que se unieran a la rebelión.
  Propuesta: "ofreció la libertad a los esclavos que se unieran".
- **`m7_tupac_amaru.ts:72–74`**: el bando enemigo se llama "Realistas del Cusco". Es un término de 1810–1824; el propio juego lo evita en Vilcabamba.
  Propuesta: "Milicias del Cusco" o "Tropas leales".

### Independencia
- **`m_junta_cusco.ts:150` y `educational.ts:350`**: "cabildo constitucional de Cádiz". Era el cabildo del Cusco, elegido según la Constitución de Cádiz.
- **`m_junta_cusco.ts:60`**: la etiqueta del mapa dice "Río Lalli", pero el resto del juego dice "Llalli".
- **`m8_independencia.ts:392`**: "no se dispara un solo tiro" (Junín) se afirma como hecho, pero es tradición.
  Propuesta: "según la tradición, casi no se disparó: fue a lanza y sable".
- **`m8_independencia.ts:356`**: el Ejército Unido aparece como "peruanos y grancolombianos". Faltan los rioplatenses y chilenos (Necochea era rioplatense).
- **`m8_independencia.ts:434` y `:542`** (confianza baja, conviene verificar): ponen a Bolívar en Lima entre agosto y diciembre de 1824, pero Lima estuvo en manos realistas casi todo ese año.

### República
- **`m_brena.ts:41`**: "Cáceres marcha al norte contra Miguel Iglesias… y es derrotado en Huamachuco". Se lee como si lo hubiera derrotado Iglesias; lo derrotó la división chilena de Gorostiaga.
- **`m9_guerra_pacifico.ts:143`**: "hasta quemar el último cartucho" se presenta como hecho. El diálogo de la línea 412 y `educational.ts` sí dicen que es tradición.
- **`m9_guerra_pacifico.ts:143` y `educational.ts:609`**: "Juan de la Cruz Salvo"; el nombre completo es Juan José de la Cruz Salvo. Es un detalle menor.
- **`educational.ts:607`**: "el almirante Miguel Grau". En Angamos era capitán de navío; lo ascendieron a contralmirante después de su muerte.
- **`educational.ts:606`**: "por el salitre, el Perú y Bolivia se enfrentaron a Chile" simplifica demasiado; `docs/historia/campanas/guerra_del_pacifico.md:11` dice lo mismo.
  Propuesta: "en el contexto de la disputa salitrera y de la alianza defensiva peruano-boliviana de 1873".
- **`educational.ts:611`**: "bombardeos del 5 y el 6 de junio" no coincide con la tarjeta del acto (`m9_guerra_pacifico.ts:455`), que dice 6 de junio.
- **`docs/historia/campanas/tarapaca.md:17`**: "cuatro Krupp". El número de cañones capturados varía según la fuente.

### Pendiente de antes
- **Caral**: "crecidas de El Niño" en `m1_caral.ts:633` y `educational.ts:48`. Lo dejaste en espera.

## Fallos del juego o de las herramientas
- **Siluetas de rayos X en los videos:** las siluetas de las unidades tapadas por edificios o árboles (#777) aparecen como figuras rosadas, azules o blancas en las tomas cinematográficas (Cusco 1536, Real Felipe, montoneras de Lima). Habría que apagarlas durante la captura.
- **Uniformes iguales:** en la Independencia, patriotas y realistas visten de azul y en las batallas casi no se distinguen.
- **Canal bloqueado:** en Tambotoco y Chimú el canal no se puede abrir en la captura, porque está bloqueado hasta que se activa su objetivo (`lockedUntilObjective`).
- **IA chilena pasiva:** en la República, las unidades chilenas de la IA se quedan quietas y no atacan; solo hay choque si se ordena atacar a los peruanos.
- **Borde del mapa:** en tomas bajas se ve una franja pálida y el contorno de una cresta brillante en el borde del mapa.
- **Herramientas de captura:**
  - La vista previa solo avanza 2 pasos de simulación por frame, así que no muestra dónde estarán las unidades.
  - En formato vertical, la cámara se acerca un 28 % sola si la toma no la fija.
  - Un error de disco lleno puede pasar inadvertido.
