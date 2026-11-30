# Fauna representada

La fauna de _Edades del Perú_ es una selección de especies documentadas en los Andes y la costa peruana.
Los modelos son abstracciones visuales: no reconstruyen una especie extinta ni una raza local, y la
presencia de un animal en un bioma no implica que habitara allí en todos los periodos.

## Especies y certeza

| Especie | Ámbito documentado | Uso en el juego | Certeza |
| --- | --- | --- | --- |
| Llama (_Lama glama_) | Andes, puna y valles | Rebaños ambientales y caravana de comercio | documentado |
| Vicuña (_Vicugna vicugna_) | Puna y altiplano | Caza de altura | documentado |
| Venado | Bosque ribereño del valle de Supe (Caral) | Caza de costa y selva | documentado en Supe; **inferido** fuera de él |
| Cóndor | Andes | Fauna ambiental | documentado |
| Pelícano | Litoral | Fauna ambiental | documentado |
| Ave ribereña | Humedales del Supe | Fauna ambiental de Caral | **inferido**: la fuente nombra «aves», no la especie |

## El venado de costa y selva

El venado está documentado para el monte ribereño del valle de Supe: Shady describe un bosque de sauce,
caña brava, carrizo y cola de caballo con venados, roedores y aves (véase
[`campanas/caral.md`](./campanas/caral.md)). Reutilizar ese modelo como caza genérica en otras costas y en
la selva es una **inferencia de juego**: no afirma que la misma especie habitara esos biomas. El modelo
ambiental de Caral usa el kit de Blender `caral_deer.glb`; la caza usa la plantilla procedural de
`faunaModels.ts`.

## Aves

El cóndor y el pelícano se representan como fauna ambiental de los Andes y el litoral. El ave ribereña de
Caral es un modelo genérico: la fuente documenta «aves» sin nombrar la especie, así que el manifiesto la
marca `inferred`.

## Fuentes

- Shady Solís, R. _Caral-Supe y su entorno natural y social en los orígenes de la civilización_.
- Zona Arqueológica Caral (Ministerio de Cultura): <https://zonacaral.gob.pe/>.
- Véase también [`fuentes.md`](./fuentes.md) y [`campanas/caral.md`](./campanas/caral.md).
