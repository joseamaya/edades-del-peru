# Chavín de Huántar (mission 2)

Scene and mission design for `m2_chavin`. The playable site is a representative ceremonial centre,
**not** a survey and **not** a historical photograph.

## Sources

- UNESCO WHC 330, _Chavín (Archaeological Site)_: <https://whc.unesco.org/en/list/330/>.
- Ministerio de Cultura, Plan de Manejo 2020 and Patrimonio Mundial: Chavín.
- Rick, J. W. et al. (1998), «La arquitectura del complejo ceremonial de Chavín de Huántar», _Boletín de Arqueología PUCP_.
- Kembel, S. R. (2001, 2008): the architectural sequence (fifteen phases, five stages).
- Bustamante, J., Crousillat, E. and Rick, J. (2021): the canal network.
- Contreras, D. (2007): the geomorphology and river modification.
- `docs/historia/civilizaciones/chavin.md`, `docs/historia/campanas/chavin.md`, `docs/historia/arquitectura.md`, `docs/historia/mapas.md`.

## Runtime source

- Visible centre: the procedural architecture kit `scripts/blender/build_chavin_architecture_kit.py`
  (Caral method: modelled volumes, box-projected UVs, vertex tint, shared PBR detail sets), exported to
  `src/assets/architecture/chavin/` with manifests in `art-src/blender/exports/chavin/architecture/`.
- Hidden fallback: `src/assets/sites/chavin/chavin_site_lod*.glb` keeps the heritage click proxies only.
- Ground: the authored heightfield (`src/model/defs/chavinHeightmap.ts`,
  `scripts/build_chavin_heightmap.py`): the flat ceremonial terrace at 4.6 m, the Wacheqsa as a narrow
  stream carved north of the terrace into the Mosna, the Mosna past the east flank with one ford, and
  steep Conchucos slopes, left unterraced: no Formative andenes are documented at Chavín. The ceremonial core and the
  old pilgrimage path are painted as trampled earth. The `chavin_valley` palette gives the dry-season
  yellow-green of the Quechua region.
- Map: 320 m (documented exception). The 256 m transect stretches by `CHAVIN_STRETCH`; the kit pieces
  keep their size.
- Site frame: origin `(160, 160)` on the 320 m map; `ref: 'site'` resolves to the Plaza Circular.
- Collision: one source for what is drawn and what blocks (`layoutBlockers` over
  `CHAVIN_CITY_LAYOUT`). Both plazas and the stairs stay walkable.

## Plan of the centre

Compressed for the game, oriented as documented (north is up; Rick 1998, Kembel 2001). The traditional
Old/New Temple labels are not the construction sequence:

| Piece                                     | In game                                                                                                                                         |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Edificio B / first mound / Lanzón gallery | Early core; volume, access and gallery relation                                                                                                 |
| U-shaped platforms                        | Expansion stage; the atrium between the wings                                                                                                   |
| Circular Plaza                            | Late in Kembel's model, with opposed stairs and carved bands; date debated                                                                      |
| Plaza Mayor / Plaza Menor                 | Black and White stage; the square sunken plaza in front of the Portada                                                                          |
| Edificio A («Castillo»)                   | Late Building A axis; terraced massing and east facade                                                                                          |
| Portada de las Falcónidas                 | On Edificio A's east wall: white granite south half, black limestone north half (stair included), two columns, split frieze, no invented lintel |
| Masonry                                   | Alternating wide and thin courses, projecting cornice, tenoned heads, duct mouths                                                               |
| Galleries, ducts, drains                  | One representative sequence, not all the known galleries                                                                                        |
| Dwellings                                 | Fieldstone houses west and north of the temple, south-east of the Plaza Mayor and at La Banda across the Mosna                                  |
| Canal gate                                | Representative drainage trace from the Wacheqsa to the Mosna                                                                                    |

## Attested elements

| Element                             | Source status                    | In game                                                       |
| ----------------------------------- | -------------------------------- | ------------------------------------------------------------- |
| Edificio A / terraced massing       | Documented                       | Terraced massing and eastern facade                           |
| Edificio B / Lanzón gallery         | Documented                       | Volume, access and gallery relation                           |
| Circular Plaza / atrium             | Documented plan; date debated    | Circular sunken plaza and stair relation                      |
| Portada de las Falcónidas           | Documented, interpretive reliefs | Columns, jambs and split frieze; no surviving lintel invented |
| Galleries, ventilation and drainage | Documented                       | One representative sequence                                   |
| Mosna valley and highland setting   | Documented/inferred              | River, terraces, highland vegetation and mist                 |
| Lanzón                              | Documented; scan excluded        | Project-owned simplified reconstruction                       |
| Roofs and original heights          | Not preserved                    | Not reconstructed as fact                                     |

## Deliberate abstractions

- The site is a representative centre, not a 1:1 inventory of every gallery, stone or museum piece.
- The Lanzón is a low-poly interpretation with the published scale and position; it is not the scanned
  geometry.
- The `MARKET` building, «Ramadas de intercambio», represents the long-distance exchange of the late centre
  (shells, obsidian, cinnabar, pottery). No market or fair is attested, so its form is an abstraction.
- The canal gate represents a much larger hydraulic network; its trace is representative.
- The community starts from scratch: the real site grew out of an existing society over centuries.
- The stockpile and work-turn quantities are pacing abstractions, not historical figures.
- The pututu sound is synthesized.
- The `decline` phase shows the fair going out and the fires dying; it does not invent a closing
  ritual. The community remains.

## Mission flow

1. **Act I**: the community explores the terrace, builds the Depósito, finds the stone sources,
   stockpiles materials and raises the first mound and gallery (`separate_mound`).
2. **Act II**: the U-shaped platforms rise, the drainage gate opens, the gallery is cleared and
   ventilated, chacras are prepared and the terraces consolidated (`expansion`, `consolidation`).
3. **Act III**: fine stone is hauled, stonework researched, the Circular Plaza and the Portada/Plaza
   Mayor are built (`plazas`, `black_white`); the water rite closes and reopens the gate; a priest-led
   descent reaches the Lanzón; the great pilgrimage arrives.
4. **Act IV**: Edificio A is completed (`apogee`), the pututos sound, the fair space opens and goods are
   exchanged there, the centre can be toured (optional), maintenance is done (`support`) and the last
   gathering closes the cycle (`decline`).

## Implementation

- Mission data: `src/campaign/defs/missions/m2_chavin.ts`; design: `chavin-model-mission.md`.
- Site registry: `src/model/defs/sites.ts`; phases and kit layout: `src/model/defs/chavinCity.ts`.
- Heritage cards: `src/model/defs/heritage.ts`; economy cards: `src/model/defs/buildingCards.ts`.
- Tutorial: `src/campaign/defs/tutorials.ts`.
- Tests: `tests/chavin-acts.test.ts`, `tests/chavin-architecture-kit.test.ts`,
  `tests/e2e/chavin-campaign.spec.ts`, `campaign.spec.ts`, `campaign-playtest.spec.ts`, `save-campaign.spec.ts`.

## Status

The four-act construction redesign is implemented in data: community opening, phased site, drainage
gate, gallery and oracle beats, late pilgrims, pututu cue and the documented decline. The existing kit
pieces are reused; new in-engine captures and the human art review remain pending.
