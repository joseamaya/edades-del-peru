# Arica, its Morro and its forts (`arica_site`)

The plaza of 5–7 June 1880 for [`m9_guerra_pacifico`](./arica-model-mission.md). A labelled reconstruction, **not** a survey.

- **Relief**: `arica` in `scripts/build_geographic_heightmaps.py` → `src/model/defs/aricaHeightmap.ts`, 320 m. The Morro falls
  sheer to the sea south of the town (18 m for some 130) and runs east as one back, by a hollow and Cerro Gordo, to the two
  forts over Azapa. The low batteries follow the beach north. Places: `src/model/defs/aricaPlaza.ts`.
- **Town**: `ARICA_CITY_LAYOUT` in `src/model/defs/republicCity.ts`, drawn with the Republican kit
  ([`republic-sites.md`](./republic-sites.md)): the mole, customs house, iron San Marcos, warehouse, rows and houses. The railway is a marker; the farms of
  Azapa are `ARICA_FARMS`.
- **Works**: `src/model/defs/aricaWorks.ts`. Phases `plaza → brechas → ciudadela → norte`: the sandbags cut, the powder of the
  Ciudadela, the northern batteries blown by their gunners.
- **Cards**: `arica_battery` (the northern batteries), `arica_fuertes`, `arica_morro`.
- The older `arica_site` GLB (`src/assets/sites/arica/`) is a registry fallback and is not drawn (`hideModel`). The former 256 m
  frame survives in `src/model/defs/aricaSite.ts` for the Callao.

| Element | Source status | In game |
| --- | --- | --- |
| Morro, Cerro Gordo, Ciudadela, Este, three northern batteries | Documented, and their order | Compressed about ten times |
| Sandbag walls and ditches | Described by Molinare | Walls of sacks (`sacos`) and ditches (`foso`, drawn only); lengths, gates and trenches inferred |
| Streets and houses | Not reproduced | Plausible layout |
| La Lisera forts | Documented | Outside the map |
