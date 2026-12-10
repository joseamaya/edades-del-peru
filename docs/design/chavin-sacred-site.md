# Chavín de Huántar (mission 2)

Scene and mission design for `m2_chavin`. The playable site is the project's
Chavín preview model, re-exported without the CyArk-derived Lanzón scan. It is a
representative ceremonial centre, **not** a survey and **not** a historical
photograph.

## Sources

- UNESCO WHC 330, _Chavín (Archaeological Site)_: <https://whc.unesco.org/en/list/330/>.
- Ministerio de Cultura, Plan de Manejo 2020 and Patrimonio Mundial: Chavín.
- Rick, J. W. et al. (1998), «La arquitectura del complejo ceremonial de Chavín
  de Huántar», _Boletín de Arqueología PUCP_.
- `docs/historia/civilizaciones/chavin.md`, `docs/historia/campanas/chavin.md`,
  `docs/historia/arquitectura.md`, `docs/historia/mapas.md`.

## Runtime source

- Visible centre: the procedural architecture kit `scripts/blender/build_chavin_architecture_kit.py`
  (Caral method: modelled volumes, box-projected UVs, vertex tint, shared PBR detail sets), exported to
  `src/assets/architecture/chavin/` with manifests in `art-src/blender/exports/chavin/architecture/`. It no
  longer converts the preview mesh: every piece is modelled from the documented plan.
- Hidden fallback: `src/assets/sites/chavin/chavin_site_lod*.glb` (from `art-src/blender/chavin/*_clean.blend`,
  `scripts/blender/export_chavin_site.py`) keeps the heritage click proxies only.
- Ground: the authored heightfield (`src/model/defs/chavinHeightmap.ts`, `scripts/build_chavin_heightmap.py`):
  the flat ceremonial terrace at 4.6 m, the Huachecsa as a narrow stream carved north of the terrace into the
  Mosna, the Mosna past the east flank with one ford, and steep Conchucos slopes on every side with andenes on
  the lower west and south slopes. The ceremonial core and the pilgrims' path are painted as trampled earth.
  The `chavin_valley` palette gives the dry-season yellow-green of the Quechua region.
- Map: 320 m since the Caral-quality pass. The 256 m transect (heightfield, rivers, fords) stretches by
  `CHAVIN_STRETCH`; the kit pieces keep their size.
- Site frame: origin `(160, 160)` on the 320 m map; `ref: 'site'` resolves to the Plaza Circular.
- Collision: one source for what is drawn and what blocks (`layoutBlockers` over `CHAVIN_CITY_LAYOUT`). The
  temples, the Portada, the dwellings, the camps and the fair ramadas block; both plazas and the stairs stay
  walkable (the pilgrims are hosted inside the Plaza Circular).

## Plan of the centre

Compressed for the game, oriented as documented (north is up; Rick 1998, Kembel 2001):

| Piece                           | In game                                                                                                                             |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Old Temple (U open to the east) | Edificio B at the base of the U and two wings; the stair climbs from the Plaza Circular to Edificio B.                              |
| Plaza Circular                  | Sunken, between the arms, with opposed stairs on the east–west axis and two bands of carved slabs.                                  |
| New Temple (Edificio A)         | Built over the south wing (the wing is gone from `new_temple_foundation`), facing east.                                             |
| Portada de las Falcónidas       | On the New Temple's east wall: black limestone south half, white granite north half, two columns, split frieze, no invented lintel. |
| Plaza Mayor                     | The square sunken plaza in front of the Portada.                                                                                    |
| Masonry                         | Alternating wide and thin courses, projecting cornice, tenoned heads below it, duct mouths.                                         |
| Dwellings                       | Fieldstone houses with thatch west and north of the temple, south-east of the Plaza Mayor and at La Banda across the Mosna.         |
| Camps                           | Stone yard and masons' ramada beside the Old Temple while it rises, then beside the New Temple.                                     |
| Fair                            | Four ramadas east of the Plaza Circular at the apogee.                                                                              |

Presentation-only crews (`SiteCrew`, never units): six masons hauling stone in each construction phase, and
a procession of pilgrims (valley people, a religious specialist and llamas) walking from the Mosna ford to the
Plaza Circular while the centre receives them (`old_temple`, `new_temple`, `apogee`).

## Attested elements

| Element                                  | Source status                    | In game                                                           |
| ---------------------------------------- | -------------------------------- | ----------------------------------------------------------------- |
| Edificio A / Pirámide Mayor / “Castillo” | Documented                       | Terraced massing and eastern facade.                              |
| Edificio B / Templo del Lanzón           | Documented                       | Volume, access and gallery relation.                              |
| Plaza Circular Hundida / atrio           | Documented                       | Circular sunken plaza and stair relation.                         |
| Portada de las Falcónidas                | Documented, interpretive reliefs | Columns, jambs and split frieze; no surviving lintel is invented. |
| Galleries, ventilation and drainage      | Documented                       | One representative sequence, not all 22 galleries.                |
| Mosna valley and highland setting        | Documented/inferred              | River, terraces, highland vegetation and mist.                    |
| Lanzón                                   | Documented; scan excluded        | Project-owned simplified reconstruction; not the CyArk mesh.      |
| Roofs and original heights               | Not preserved                    | Not reconstructed as fact.                                        |

## Deliberate abstractions

- The site is a representative centre, not a 1:1 inventory of every gallery,
  stone or museum piece.
- The Lanzón is a low-poly interpretation with the published scale and position;
  it is not the scanned geometry and carries no CC BY-NC-SA material.
- The `Mercado` building represents the pilgrimage fair and long-distance
  exchange. It is a gameplay abstraction, not an attested market form.
- Offerings are delivered through the Edificio B field card. A worker must be
  near the temple; the mission hands over food (100 in two loads), because the
  dossier records spondylus, obsidian and fine ceramics but no silver as an
  offering. The 100 starting silver is only the fair's trade stock.
- The stockpile and work-turn quantities (160/80/120 for the Old Temple,
  220/110/160 for the New) are pacing abstractions, not historical figures.
- The `decline` phase shows the fair going out and the fires dying; it does not
  invent a closing ritual.

## Mission flow

1. Act I starts with the Old Temple foundation, the Plaza Circular and Edificio B. The player reaches the
   site and hands over the first offerings of food at Edificio B.
2. Act II builds the Depósito and two andenes, gathers the Old Temple's stone, wood and food, starts the
   works from Edificio B and holds the site through the wings and the finished temple; then the player
   receives pilgrims in the Plaza Circular and opens the fair.
3. Act III reveals the New Temple, gathers its stockpile, starts the works from Edificio A and holds through
   Edificio A and the Portada; the pilgrimage technology and the great pilgrimage complete the apogee.
4. Act IV is the documented decline: the player tours the centre and its record; the `decline` phase removes
   the fair and stops the fires, then the epilogue.

The site advances through `old_temple_foundation → old_temple_wings → old_temple →
new_temple_foundation → new_temple_body → new_temple → apogee → decline` (`CHAVIN_PHASE_PLAN`,
`Game.setSitePhase`). Heritage cards and blockers follow the same phases.

## Implementation

- Mission data: `src/campaign/defs/missions/m2_chavin.ts`; design: `chavin-model-mission.md`.
- Site registry: `src/model/defs/sites.ts`; phases and kit layout: `src/model/defs/chavinCity.ts`.
- Architecture kit (procedural, 14 pieces): `scripts/blender/build_chavin_architecture_kit.py`, exported to
  `src/assets/architecture/chavin/`, assembled by `src/model/defs/chavinCity.ts`.
- Site loader: `src/rendering/siteModels.ts`; the source GLB stays hidden and keeps the click proxies.
- Heritage cards and the `offer` operation: `src/model/defs/heritage.ts`.
- Economy cards: `src/model/defs/buildingCards.ts`.
- Tutorial: `src/campaign/defs/tutorials.ts`.
- Intro/chapter/epilogue captures: `scripts/capture_chavin_intro.mjs` → `public/media/chavin/`.
- Tests: `tests/chavin-acts.test.ts`, `tests/chavin-architecture-kit.test.ts`,
  `tests/e2e/chavin-campaign.spec.ts`, `campaign.spec.ts`, `campaign-playtest.spec.ts`,
  `save-campaign.spec.ts`.

## Status

The site, four acts, phased kit, offering/pilgrimage/fair loop, tutorial, captures, save/load and an
automated four-act playtest with ordinary orders (#668) are implemented; the manual playtest is still pending.
The kit and its in-engine site views were reviewed and approved on 2026-11-17
([`chavin-model-mission.md`](./chavin-model-mission.md#human-art-review)); the exported manifests still read
`reviewed: false` until the approval is recorded with `yarn art:review`. The model remains a representative reconstruction and the historical limits
above stay visible in the Codex and dossier. Performance on the 320 m map (software; hardware re-run
pending): opening ~365k triangles / 200 calls, late ~389k / 303, within the 600k target.
