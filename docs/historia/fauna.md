# Fauna representada

**Estado:** Living.

La fauna de **Edades del Perú** es una selección de especies representadas en los Andes y la costa peruana. Los modelos son abstracciones visuales: no reconstruyen una especie extinta ni una raza local, y la presencia de un animal en un bioma no implica que habitara allí en todos los periodos.

## Especies y certeza

- **Llama** (Lama glama): documentada. Camélidos y caravanas en [`comercio.md`](./comercio.md); rebaños ambientales y caravana de comercio.
- **Alpaca** (Vicugna pacos): documentada como ganadería de camélidos en [`comercio.md`](./comercio.md), y con alpacas y llamas en [`civilizaciones/recuay.md`](./civilizaciones/recuay.md); rebaños ambientales de altura y el rebaño del ayllu. Su proporción exacta es una **abstracción** de juego.
- **Vicuña** (Vicugna vicugna): documentada como fibra en [`atuendos.md`](./atuendos.md) (llauto de lana de vicuña); su presencia local en cada misión es una **abstracción**.
- **Venado**: documentado en el bosque ribereño del valle de Supe (Shady, [`campanas/caral.md`](./campanas/caral.md)); **inferido** en otras costas y en la selva.
- **Cóndor**: documentado como emblema Chanca en [`arquitectura.md`](./arquitectura.md); el modelo ambiental es una **abstracción**.
- **Pelícano**: **inferido**; el corpus no lo documenta por yacimiento y el modelo es una abstracción del litoral.
- **Ave ribereña**: **inferido**; la fuente nombra «aves», no la especie.

## El venado de costa y selva

El venado está documentado para el monte ribereño del valle de Supe: Shady describe un bosque de sauce, caña brava, carrizo y cola de caballo con venados, roedores y aves (véase [`campanas/caral.md`](./campanas/caral.md)). Reutilizar ese modelo como caza genérica en otras costas y en la selva es una **inferencia de juego**: no afirma que la misma especie habitara esos biomas. El modelo ambiental de Caral usa el kit de Blender `caral_deer.glb` (cabeza y cuello articulados para pastar); el rebaño de caza usa el modelo propio de venado (`scripts/blender/build_deer.py`), con la misma inferencia de especie.

## Aves

El cóndor y el pelícano se representan como fauna ambiental de los Andes y el litoral. El cóndor y el pelícano tienen modelos propios de vuelo (planeo y aleteo); el pelícano sigue siendo una **inferencia** de especie, aunque su modelo ya no sea procedural. El ave ribereña de Caral es un modelo genérico: la fuente documenta «aves» sin nombrar la especie, así que el manifiesto la marca `inferred`.

## Captura

Los modelos propios del venado y del pelícano llevan `confidence: "inferred"` en sus manifiestos (`art-src/blender/exports/deer/deer_manifest.json`, `art-src/blender/exports/pelican/pelican_manifest.json`). El Códice muestra este dossier en **Dossiers → General → Fauna**; la captura es [`docs/media/fauna-codex.webp`](../media/fauna-codex.webp) y se reproduce con `yarn capture:codex-fauna`.

## Fuentes

- Shady Solís, R. Caral-Supe y su entorno natural y social en los orígenes de la civilización.
- Zona Arqueológica Caral (Ministerio de Cultura): <https://zonacaral.gob.pe/>.
- Véase también [`fuentes.md`](./fuentes.md), [`comercio.md`](./comercio.md), [`atuendos.md`](./atuendos.md) y [`arquitectura.md`](./arquitectura.md).
