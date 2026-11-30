# Fauna representada

La fauna de **Edades del Perú** es una selección de especies documentadas en los Andes y la costa peruana. Los modelos son abstracciones visuales: no reconstruyen una especie extinta ni una raza local, y la presencia de un animal en un bioma no implica que habitara allí en todos los periodos.

## Especies y certeza

- **Llama** (Lama glama): documentado. Andes, puna y valles; rebaños ambientales y caravana de comercio.
- **Vicuña** (Vicugna vicugna): documentado. Puna y altiplano; caza de altura.
- **Venado**: documentado en el bosque ribereño del valle de Supe (Caral); **inferido** en otras costas y en la selva.
- **Cóndor**: documentado. Andes; fauna ambiental.
- **Pelícano**: documentado. Litoral; fauna ambiental.
- **Ave ribereña**: **inferido**. La fuente nombra «aves», no la especie.

## El venado de costa y selva

El venado está documentado para el monte ribereño del valle de Supe: Shady describe un bosque de sauce, caña brava, carrizo y cola de caballo con venados, roedores y aves (véase [`campanas/caral.md`](./campanas/caral.md)). Reutilizar ese modelo como caza genérica en otras costas y en la selva es una **inferencia de juego**: no afirma que la misma especie habitara esos biomas. El modelo ambiental de Caral usa el kit de Blender `caral_deer.glb`; la caza usa la plantilla procedural de `faunaModels.ts`.

## Aves

El cóndor y el pelícano se representan como fauna ambiental de los Andes y el litoral. El ave ribereña de Caral es un modelo genérico: la fuente documenta «aves» sin nombrar la especie, así que el manifiesto la marca `inferred`.

## Fuentes

- Shady Solís, R. Caral-Supe y su entorno natural y social en los orígenes de la civilización.
- Zona Arqueológica Caral (Ministerio de Cultura): <https://zonacaral.gob.pe/>.
- Véase también [`fuentes.md`](./fuentes.md) y [`campanas/caral.md`](./campanas/caral.md).
