# Figurantes: la gente de los lugares

Los figurantes son las cuadrillas de presentación (`SiteCrew`, `src/rendering/SiteCrew.ts`): vecinos,
peregrinos, procesiones, caravanas, canteros y soldados que trabajan en una obra. Son modelos en la escena, no
unidades: no tienen dueño ni vida, no ocupan población, no entran en la selección y no reciben órdenes. Están
para que los lugares históricos se vean habitados.

Como no se controlan, no deben confundirse con las unidades del jugador. Las reglas:

1. **Se nombran.** Cada cuadrilla lleva una etiqueta (`label`): al pasar el ratón sobre una figura, el letrero
   dice quiénes son, qué hacen y «ambiente, no se controlan» (`InputController.pickCrew`). Las unidades y los
   edificios del jugador tienen prioridad sobre el letrero, y el cursor no cambia a la mano de clic.
2. **Los vecinos no visten de obrero.** El rol `villager` de los trajes andinos (`andeanCharacters.ts`,
   `workerAttire.ts`) es ropa sin teñir (los grises, pardos y crudos de la lana y el algodón) bajo una manta
   en los colores de la cultura, sin herramienta, sin carga y sin armas. Lo usan los vecinos, peregrinos,
   deudos, oficiantes, caravaneros y las mujeres de la corte. Las cuadrillas de trabajo (canteros, cargadores,
   comuneros, soldados que cavan) siguen con el traje de su oficio: son trabajadores, y el letrero los nombra.
   En Caral, Chavín, Moche y Wari los obreros también van sin teñir (`preincaDress.ts`), así que allí el manto es
   la única marca: lo llevan los vecinos y los exploradores, y ningún obrero.
3. **Son un pueblo, no un puñado.** Las cuadrillas de vecinos, peregrinos, procesiones y caravanas dibujan el
   doble de figuras de las que autoriza su plan (`TOWN_CROWD` en `WorldViewDecor.ts`); las de trabajo
   conservan su tamaño. El tope lo ponen los benches de escena.
4. **Caminan como gente.** Cada caminante tiene su carril en un camino de 3 m (1,2 m las cuadrillas de
   trabajo), que se cierra sobre la ruta cerca de sus extremos (una puerta, un acopio), y su propio paso
   (0,85–1,15 del de la cuadrilla). Ya no van en fila india al mismo ritmo.
5. **No estorban.** Sus rutas van por calles, plazas y caminos del lugar, fuera de las zonas donde el jugador
   construye o combate (en Yahuar Pampa, fuera de la línea de Carmenca).
