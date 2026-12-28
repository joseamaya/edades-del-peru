# Caral model mission (m1 redesign)

Design proposal for rebuilding `m1_caral` as the **model mission** of the campaign series: the player
travels to the Supe valley as it was c. 3000–1800 BC, not to the ruins of today. Later missions follow the
same pattern, described as a reusable method and checklist in [`model-mission-pattern.md`](./model-mission-pattern.md).

Status: **complete model mission**. `m1_caral` plays the four acts below as one mission on a 320-unit
sea-to-terrace transect, from a narrated intro to an illustrated epilogue. Act I starts at Áspero on the
shore with nothing standing in the valley, Act II opens the valley fields, the canal and the coast–valley
exchange, Act III gathers stone, wood and food in the communal store and then raises the Pyramid Mayor in
phases from those stores (the _monumental project_ below), and Act IV brings the drought, seals the pyramid
with stone from the store and gathers the community on the beach. What was built, and what is still open, is listed in
_As built_ and _Open items_ below. The historical facts, and their certainty, live in the dossier
[`docs/historia/campanas/caral.md`](../historia/campanas/caral.md); this document only references them.

## Goals

1. **Live the period.** The landscape and the city look and behave as they did in use: a green valley with
   riparian forest and wetlands below a painted city on a desert terrace, smoke, people, fires, fairs.
2. **Teach by playing.** Each act teaches one game system and one historical idea. Pre-Inca is the
   learning campaign, so m1 is also the main tutorial.
3. **Stay close to the evidence.** Every visual or narrative element is tagged documented / inferred /
   assumed (see the dossier table). Assumptions are allowed when they are plausible and labelled; nothing is
   presented as a fact that the sources do not support.
4. **End with the documented outcome.** Abandonment is how this story ends; the mission does not let the
   player "save" Caral and does not frame the ending as a defeat.

## Gaps in the original m1

These motivated the redesign; every row is now addressed (see _As built_).

| Area            | Before the redesign                                             | Problem                                                                   |
| --------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| City            | Static GLB, fully built; the player only inspects it            | Hides the central fact: centuries of communal construction in phases      |
| Áspero          | Only named in a dialogue                                        | Half of the story (the coast) is missing                                  |
| Complementarity | Fishing and farming are independent tasks                       | Nets do not depend on valley cotton                                       |
| Victory         | `survive` 300 s                                                 | Artificial timer                                                          |
| Landscape       | Generic palms, grey gravel base, no riparian forest or wetlands | Palms are not in the botanical record; the valley reads as today's desert |
| City life       | No people, smoke, fire or music in the site                     | Reads as an archaeological site                                           |
| Speaker         | Dialogue labelled "Comandante"                                  | No rulers are known for Caral                                             |
| `didYouKnow`    | Quipu presented as one of the earliest uses                     | The 2005 find is reported as a possible quipu                             |
| Resources       | Starts with 150 silver, no mines                                | Silver has no role in Caral                                               |

## Structure: one mission, four acts

Target length 30–40 minutes. Between acts a narrated card ("Generations passed…") jumps forward in time,
the way AoE-style campaigns move between scenes. Acts are sequential objectives inside one mission, not
separate missions.

### Act I — Áspero, the fishing village (c. 3000 BC)

- Start on the coast with a few families at Áspero (river mouth, beach, wetlands, lomas to the south).
- Teaches: selection, gathering (anchoveta, mussels, clams), quincha houses, scouting.
- Tension: nets wear out and need **cotton** and **gourds**, which do not grow on the beach.
- Prelude to Caral: the Huaca de los Ídolos opens with two platforms (site phase `aspero`). The player
  gathers cane and food (`a1_huaca_acopio`) and starts, from the Huaca's card, a short work turn
  (`a1_huaca_obra`) that lays the offering and raises the third platform with its summit rooms (phase
  `terrace`). Documented: growth by superposed phases and unfired clay figurines under a floor (Feldman
  1985); which phase the rooms belong to is assumed.
- Exit objective: scout upriver until the valley is found.

### Act II — The Supe valley

- Found the first fields (cotton, gourd, beans, squash) on the valley floor and open a canal.
- Teaches: the **coast–valley exchange route**. Fish travels up, cotton and gourds travel down. Breaking
  the route starves the valley or stops the nets.
- Neighbouring settlements from the dossier (e.g. Chupacigarro, Miraya, El Molino) appear as allied,
  non-controllable villages that follow the dual left/right-bank pattern.

### Act III — Building the Sacred City (c. 2600 BC)

- The Pyramid Mayor is **built in phases** on the desert terrace, which is empty until then. Workers gather
  stone at the quarries and wood in the valley with the ordinary gathering; it counts only once it reaches
  a communal store. With the project's stone, wood and food in store, the player presses «Iniciar
  construcción» on the site's card, and each work turn uses its share of the stores (see _Monumental
  project_).
- Between phases, a **ritual burial**: burnt offerings at the sacred-fire altar, then the next phase is
  built on top. The city's paint colour changes per phase (documented as changing by period).
- Optional objectives teach religion and science: the circular plaza, the Amphitheatre (flutes and
  trumpets), the Huanca monolith.
- The communal assembly is a `hold` on the **Plaza Central** (`CARAL_PLAZA_CENTER` in `caralCity.ts`, the
  sunken plaza at the foot of the Mayor's stair), not on `ref: 'site'`: that reference resolves to the
  intro camera focus, which for m1 is the Mayor's forecourt, so the assembly marker sat on the pyramid's
  stair. The plaza's rim is solid, so the crew forms on the apron inside the hold radius. The other Act III
  holds keep the site reference because their titles say «junto a la Pirámide Mayor».
  `tests/campaign-contract.test.ts` guards the anchor, that it is no longer the site-focus point, and that
  the hold advances.
- Food surplus in the storehouse feeds the builders; an empty store pauses construction.
- During the festive calendar, temporary fair tents appear in the open plazas and pilgrims and traders
  arrive. These replace the current unattested "market stalls" reading: tents are temporary and seasonal.

### The opening

- Áspero's shore is known ground from the start (`start.explored`): the beach, the shoals and the mouth of the
  Supe. The valley and the terrace stay unexplored, because going up the river is act I's discovery.
- The opening flight waits for the title card and goes from the beach to the Ídolos and the houses
  (`openingSeat.from`). Act III's camera glides to the pyramid's empty site and any pan of the player cancels it.
- Acts II and III do not stop play: a plaque names the act and the narrator tells it. The
  crisis of act IV keeps the full-screen card, because the drought changes everything the player built.

### The living city (acts III and IV)

- `CARAL_CITY` wakes with `a2_excedente` on the shared city system (`City.ts`, `CityHomes.ts`; Moche was the
  first). The families eat from two larders, the **fish of the coast** and the **harvest of the valley**
  (`CityLarderDef`): leaving either work empties it, so the documented exchange is what feeds the city.
- A dwelling grows through three stages, each its own model: cane-and-mud room, plastered and painted rooms
  (needs the sacred-fire altar near), and a compound on a stone platform (needs cotton cloth and the store's
  stone). The families per house (1, 2, 3) are a game figure.
- An improving dwelling is **rebuilt before the player's eyes** (`HomeWorks`, `CityHomesDef.builders`): the old walls
  come down into a fill of stone and earth and the new house rises over it, in 18 s of game time. The level counts
  from the start, a load finds the house finished, at most three houses are rebuilt in view at once (any
  other just changes) and two of them show people at work (each figure is a skinned rig). Falling back a stage shows no works.
- Two workshops open with `a3_bienes`: cotton cloth, which the houses use, and beads.
- Goals: `a3_viviendas`, `a3_familias` (20 families at wellbeing 60), `a3_bienes` and `a3_conjuntos` (three
  compounds on a stone platform) before the prosperity beat.
- The drought dries the canal (`droughtDries`): the houses are given up one after another (`dryPatience`)
  while the pyramids are sealed. The victory has no «Seguir en la ciudad» (`abandoned`): the community leaves.
- Real-play pace (`campaign-playtest.spec.ts`): the bot finishes in about 26 minutes.

### Act IV — The drought (c. 1800 BC)

- Fields turn to sand, the riparian forest thins, the river fails; late-period details appear (stone
  houses, a little maize).
- The crisis comes in order before the drought: the **quake** (stones fall from the Mayor's summit), the **El Niño
  rains** (40 s, the Supe over its bank, silt at Áspero), the **sand** over the fields and the canal, then the dry
  valley. All of it is drawn from named events and `layout.hazards`, so a load restores it.
- **The choice** (100 s, never a defeat): three workers make room at Áspero (`a4_llevar`: five valley houses are given
  up, wellbeing rises, no new hands), or three share 200 food in Caral (`a4_despensa`: four neighbours join the
  sealing). Undecided, the families go by themselves and take two hands. The sealing opens after any of the three.
- Victory is the documented closure: **seal the pyramids under stone** and lead the community toward the
  coast (Vichama).
- The departure is a distinct beach marker south of the anchoveta banks (`layout.departure`): three workers
  must gather there, and fishing placement keeps a 22 m clearance around it, so the fishers already working
  the shoals do not end the act on their own.
- Epilogue: the Vichama reliefs as the memory of the crisis.

## Geography

The map (`scripts/build_caral_heightmap.py`, authored as a 256-unit transect and stretched ×1.25 to 320
units since 2026-12-09) is a compressed **west-to-east transect** of the valley. The real 23 km are not to scale; what matters is the readable sequence:

```text
sea | beach + Áspero + wetlands (totora) + lomas | lower valley (El Molino)
    | middle valley: river with riparian forest, fields, huarango terraces
    | Caral on the desert terrace (left bank), ~25 m above the valley | rocky hills and dunes
```

- River dry most of the year with groundwater and springs; seasonal flood brings fish and shrimp.
- Vegetation set: willow, giant reed (caña brava), carrizo, horsetail, huarango; totora and junco in the
  wetlands. No palms on this map. Trees use only the two kit-backed variants (huarango/algarrobo and
  sauce); the generic molle/pacay billboards are disabled in the mission overrides.
- Food nodes: the pacae shrub of the Blender vegetation kit replaces the generic red-berry bush (issue 393) and is drawn instanced by `PropKitInstances`, upright, with LOD1 beyond 30 units; the dossier also
  lists guayaba.
- Fauna (ambient): deer, rodents, birds in the riparian forest; sea birds on the coast.
- Lomas turn green in the foggy winter season.

As built: the sea and a curving beach run along the west edge; Áspero sits on a low dry rise north of the
river mouth; the Supe runs south past the city's west flank, then turns west through totora wetlands into
the sea; two gravel fords cross it; the Sacred City keeps its former layout on the desert terrace, shifted
64 m east (`CARAL_CITY_OFFSET_X`); dry foothills frame the north, east and south, with coastal lomas south
of the mouth. Ground zones (beach, marsh, floodplain, terrace desert, rock) are painted by the same script
(`CARAL_GROUND`), and trees only grow where that paint allows. The floodplain/terrace edge meanders
with a deterministic boundary shift instead of a straight line; the terrain apron outside the map
uses a few near rings and a dark haze frame so the camera never sees the old cream void.

### The 320 m map and the documented settlement (2026-12-09)

The stretch to 320 m (see `model-mission-pattern.md` §3) left room to show who lived around the
monuments. The pieces follow Shady's plan of the Sacred City (Shady 2006; ICOMOS evaluation 2009; ZAC
publications on Áspero); which house stands exactly where is a game abstraction around the documented
groups, and the new kit pieces are labelled `inferred`:

| Piece                                                        | Where                                                                                                                                                                                                                                    | Basis                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Six stone residences (`house_elite`)                         | Beside the Cantera, Menor, Galería, Huanca and Mayor complexes                                                                                                                                                                           | Elite residences next to each pyramid of the upper half                                                                                                                                                                                                |
| Residential Group A (five quincha houses)                    | North-west edge of the upper terrace                                                                                                                                                                                                     | Sector A, ~2 ha of dwellings on the terrace edge                                                                                                                                                                                                       |
| Sector X periphery (six houses, two middens)                 | Terrace rim above the fields                                                                                                                                                                                                             | Workers' dwellings between the city and the fields                                                                                                                                                                                                     |
| NN2 houses, bead workshop J                                  | Lower half, east of the Anfiteatro                                                                                                                                                                                                       | Quincha group NN2; workshop in Sector J at the east end                                                                                                                                                                                                |
| Templo de la Banqueta                                        | Lower half, west                                                                                                                                                                                                                         | Small temple with a bench (sector N)                                                                                                                                                                                                                   |
| Huanca (`huanca`, 2.5 m slab)                                | Between the Galería and Huanca pyramids                                                                                                                                                                                                  | Monolith 2.15 m tall in that position                                                                                                                                                                                                                  |
| Huaca Alta and its circular plaza                            | South-west of the Huaca de los Ídolos (due south is the player base), facing east with its plaza at its east foot                                                                                                                        | Áspero's earliest pyramid, 13 m south of the Ídolos, facing east over a sunken plaza joined to its summit by the central stair (ZAC)                                                                                                                   |
| Huaca de los Sacrificios                                     | South-east of Áspero, by the totoral, its stair to the east                                                                                                                                                                              | Cobble-built mound at the wetland edge, central stair facing east (ZAC)                                                                                                                                                                                |
| Seven Áspero houses on small mounds, five middens (`midden`) | Sector R at the north-east end; a second group south of the public buildings                                                                                                                                                             | Stone-and-quincha units on small mounds among extensive ash and shell middens (ZAC)                                                                                                                                                                    |
| Pueblo Nuevo: great pyramid, plaza, hilltop mound            | Right bank of the lower middle valley, opposite Lurihuasi: pyramid 22×12 m with a round plaza, a mound on the hill crest, eight houses, two middens, villagers (`PUEBLO_NUEVO_CREW`)                                                     | Plan Maestro vol. II: pyramid 54×100×20 m with a semicircular plaza, a mound on a modified hilltop; 16 km from the sea, facing Lurihuasi. Sizes compressed; houses and plaza shape approximate; not a playable base                                    |
| Lurihuasi: stone urban centre                                | Left bank at the foot of the northern hills, west of Caral (`LURIHUASI_LAYOUT`): four major pyramids (H1 14×10, stair to the south-east), a minor one, the low «M» platform and seven stone dwellings round an open centre on dry ground | ZAC booklet _Lurihuasi_: 38 ha, 36 stone buildings (4 major, 3 minor, 6 extended public buildings, 23 residential units) in a quebrada, façades to its centre; H1 65×46×20 m. Sizes compressed like Pueblo Nuevo; fewer pieces; unit positions assumed |
| Achupalla rosettes (`achupalla`)                             | Dry dunes and hills south and east of the terrace                                                                                                                                                                                        | Red achupallas (_Tillandsia_) on the desert hills                                                                                                                                                                                                      |

Every piece blocks its footprint (`CARAL_CITY_BLOCKERS`, `ASPERO_BLOCKERS`, `SUPE_HAMLET_BLOCKERS`; together
`CARAL_KIT_BLOCKERS`, which the resource scatter and the groves also avoid with a 2.5 m margin) and is
baked into the city's per-material meshes, so none adds draw calls. The painted field paths no longer
run under a building: when the straight path from the base is blocked, they take Áspero's village lane
north and chain from field to field (`ASPERO_LANE` in `caralValley.ts`).

## Living city

- Cooking smoke behind houses (pachamanca pits), refuse heaps outside them.
- Fire on the sacred-fire altars; flute music near the Amphitheatre during ceremonies.
- People walking between plazas and houses; pilgrims during fairs.
- Stone nodes draw the granodiorite outcrop kit, tilted to the terrain and instanced (one mesh per
  material), instead of a disc of floating primitives.
- Household dressing (hearth, drying rack, basket, gourds/mates, bench, windbreak, cotton) uses the
  prop kit: one merged mesh per shared material and LOD, LOD1 beyond 30 units, no shadow pass (the pieces
  are sub-metre). The procedural set remains the fallback when a GLB fails.
- Player-built quincha houses keep the documented white/red palette; the phase paint belongs to the
  authored city (see _Open items_ 1).
- The authored dwellings turn to **granodiorite** for the act IV drought: `house_late` and
  `house_late_elite` repeat the quincha volumes with coursed stone walls (the coursing is inferred) and the
  same cane-mat roof, and the `late` phase swaps them in without moving a house. Act III keeps the quincha.
  Evidence: `docs/media/caral-late-houses-quincha.webp` and `-stone.webp`
  (`node scripts/capture_caral_late_houses.mjs --out=docs/media/caral-late-houses`).

## Narration

No names are known, so no character is invented. The narrator is an anonymous voice of the community
(e.g. "a fisherwoman of Áspero" or "the elders of the valley") who tells the story across generations.
Dialogue speaker labels must not say "Comandante" in this mission.

## As built

- **Mission engine** (`src/campaign/Mission.ts`): objectives can start hidden and be revealed by triggers.
  Kinds used by m1: `gather` (with a `stockpile` for the works' provisioning), `hold` (optionally
  `consume`-ing food per second and a total of `materials` while it advances, `startsAt` a field card and
  `raisesPhase` while it runs), `build`, `reach`, `inspect`, `canal_open` and `research`. m1 has no
  `deliver` objective. Trigger effects: `act` (a plaque and the narrator's line, or with `pause` a chapter card
  the mission clock waits for), `site_phase`, `ritual` (a presentation-only burial beat), `environment` (`event: 'drought'`) and
  `dialogue`. A loaded save restores the latest site phase and the drought without re-applying its losses.
- **Intro and epilogue**: the intro is a cinema intro (`introStyle: 'cinema'`, see the Tarapacá pilot):
  Áspero in the morning (`cine-aspero`, push-in); a campaign map painted from the transect where the way up
  the river, the canal and the road to the terrace draw themselves from the mission's own constants
  (`ASPERO_BASE`, `CARAL_CANAL_PATH`, `CARAL_VALLEY_REACH`, `CARAL_SITE_FOCUS`), with no enemy because there
  is no documented war; the crew at the Pyramid Mayor's first platform (`cine-obra`, pan), told as what the
  community will build, with the founding from Áspero labelled a game supposition. It does not tell
  the drought or the departure. Stills: `node scripts/capture_cinema.mjs --mission=m1_caral [--only=cine-obra]`.
  The Act II–IV cards and the victory epilogue keep the `intro-*` images captured by
  `scripts/capture_caral_intro.mjs`. All are in-engine recreations recorded in `PROVENANCE.md` as game
  captures, never historical photographs. `?intro=0` and headless runs skip the intro.
- **Áspero**: the `huaca_idolos` kit piece, after the ZAC reconstruction (three superposed terraces, its stair facing east to an attached sunken circular plaza with two monoliths, and a summit of stone rooms around a ceremonial hall with a central hearth and stepped benches; `huaca_idolos_early`, two terraces and the hall only, before act I's enlargement); the town stands on sand and six fishing houses with net
  racks and gourd floats (`ASPERO_LAYOUT`), baked with the city in one `CaralCity`. Fishing grounds lie in
  the sea; a worker casts and drags a cotton net (`FishingNetFx`) and keeps fishing nearby grounds.
- **Fishing supply**: eight checked banks, all in the sea off Áspero (three authored anchors plus checked
  coastal fill), each with at least four walkable stand cells and a 280–380 reserve. The Supe runs dry most
  of the year and the dossier only records seasonal fish and shrimp, so the game places no permanent river
  grounds. The total (≈2.8k food) keeps the coast and the Act II cotton nets meaningful through acts II–IV
  without turning the shoals into an infinite source; the banks still deplete if the community over-fishes
  them, as the dossier's marine record implies.
- **Phased Pyramid Mayor**: terrace (the empty site: nothing of Caral stands or blocks, only the Mayor's card
  answers, to start the works), foundation, fill, finished and in use (`Game.setSitePhase`); the other
  monuments appear with their phase (`CARAL_HERITAGE_SINCE`) and only block and answer clicks once built.
  The finished plaster is white; the in-use phase swaps the Mayor to the documented palette
  (white, ochre, red; the exact per-building colours are inferred) via `CARAL_MAYOR_PHASE_ASSET`, checked by
  `tests/architecture-kit.test.ts`. The act IV drought adds the `late` phase: the Mayor stays finished and
  the dwellings swap to granodiorite before the sealing. Saves of m1 from before the monumental project
  (save version 31 and older) are dropped on load (`saveMigrations.ts`): their delivery objectives no longer
  exist.
- **Act III camp**: from `foundation` until `in_use` the Mayor's west apron carries two cane ramadas, three
  shicra heaps and a dressed-stone yard (`CARAL_CAMP_LAYOUT`); their footprints block pathing while they
  stand. A six-rig `SiteCrew` carries bags from the heap to the retaining wall and shrinks to three at
  `finished`; it is presentation-only (never a `Unit`, no pathfinding, no selection) and stays at ground
  level, because the dossier explicitly records scaffolding as undocumented and not modelled. The camp and
  crew are an abstraction; their evidence is `node scripts/shots_evidence.mjs --scene=caral-camp`.
- **The future city, building by building**: once the Mayor is finished, each of the five smaller complexes
  is the player's own work turn (`a3_complejo_*`): its card answers from `finished` with «🏗️ Iniciar
  construcción», the crew holds its site while the store gives up 40 stone and 20 fibre over 20 s, and the
  pyramid grows out of the ground with the timer (`ObjectiveDef.raisesBuild`, `ArchPlacement.build`,
  `ArchitectureCity.setBuilds`). It stands and blocks pathing only once built (`Game.siteBuilds`, saved
  with the match; `SiteBlocker.build`); the residence beside each complex comes with it. The order is the
  player's. The city's dwellings are no longer automatic: the player raises four houses in the periphery
  (sector X, the one part of the build keepout open to houses: `MissionSiteDef.houseZones`,
  `CARAL_HOUSE_ZONES`; `a3_viviendas`, `newOnly`), from the start of the act. The fire offering (`a3_fuego`) waits for
  every complex, the houses, the families and the workshops (`ObjectiveDef.requiresAll`); the six-complex tour only
  for the complexes. The main plaza is staked with cord and stakes until
  `fill`, and the amphitheatre plaza until `in_use`; plazas, the Templo del Anfiteatro and the Altar Redondo
  still arrive with the phase. Saves of m1 from before this change (save version 34) are dropped on load.
- **Approaches and the valley edge**: a compacted-gravel track is painted into the terrain splat from the
  Áspero base across the Supe's southern ford to the valley foot west of the Anfiteatro; it has no ribbon,
  obstacle or pathfinding entry. Small groups of algarrobos and willows line the west edge of the valley,
  clear of the city keep-out, the camp, the fields and the resource nodes. The groves reuse the existing
  vegetation kit through `TreeInstances.registerVisual`: no `ResourceNode`, no yield, no picking id and
  no obstacle. Route and grove positions are game abstractions; evidence:
  `node scripts/shots_evidence.mjs --scene=caral-camp` → `docs/media/caral-approaches.webp`.
- **Monumental project** (reusable; use «proyecto» or «obra monumental», never «maravilla»):
  1. _Provisioning_: a `gather` objective with a `stockpile` (`a3_acopio`: 240 stone, 120 wood, 150 food)
     completes when the player's stores hold every amount at once. Resources only enter the stores at a
     drop-off, so stone counts when it arrives, not when it is cut. In m1 the communal store (MILL) accepts
     food, wood and stone and the Áspero centre food and wood (`buildingDropTypes`). Three authored quarries
     (`layout.quarries`) sit east of Caral Alto's reserve, so a store built beside them keeps the haul short.
     They are drawn as large outcrops (`quarries[].scale`, visual only; saved with the node) so they read
     apart from the pebble-sized scattered stone. Act III explores the fog over them (`explore` effect),
     rings them with the provisioning objective's gold circle and a line of narration says to build a
     communal store beside them.
  2. _Start_: the first turn (`a3_obra_terreno`) is a `hold` with `awaitsCall` and `startsAt` the Mayor's
     card. The card lists «Iniciar construcción», disabled («faltan materiales en el depósito») until the
     provisioning completes; an early call is refused and never queued.
  3. _Phases_: three 20 s turns — prepare the ground (60 stone), shicra fill (120 wood, 60 stone),
     retaining walls (120 stone) — then the five complexes and the fire offering. The fill waits for the
     shicra technique (`caral_shicras`, researched at the communal store; `a3_obra_relleno.requires`). Each turn is a `hold` on the site with
     `consume: { food 1.5/s, store: MILL, materials }`: every second it takes food and its share of the
     materials from the stores; if one is short or no communal store stands, the timer pauses (it never
     resets or charges twice) and a toast names what is missing. `raisesPhase` grows the next phase's
     platform with the timer and the crew plays a build clip on site. The objective panel shows the stores
     against the needs (`Piedra en el depósito: have/need`) and each turn's materials left.
  4. Act IV's sealing (`a4_sellar`) is a fourth turn that takes 100 stone from the store.
     The fixed site, the provisioning, the start command and the per-turn consumption are game abstractions;
     the phased growth, the shicra fill and the burnt offerings between phases are documented (dossier).
- **Lurihuasi's barter** (optional, act II once the store and the cotton nets exist): Lurihuasi has a field card (`caral_lurihuasi`, clicked on its
  H1 pyramid) and act II explores the fog over it. Researching «Intercambio Interregional» lets the communal
  store train the **Comerciante** (`UnitKind.MERCHANT`, Caral only, on foot: no pack camelids are documented
  for the Late Archaic). Right-click on Lurihuasi, the merchant's «Comerciar con Lurihuasi» button or the
  card's «Enviar comerciantes» sends them on an automatic round trip (`OrderKind.BARTER`, state kept on the
  order): load 50 food at the store, barter it at Lurihuasi for 40 wood (cotton fibre, `ObjectiveDef.returns`),
  unload, repeat; with no food in store the merchant waits there. `obj_lurihuasi` is met after three barters
  and the route stays open. The ZAC booklet documents Lurihuasi's mixed economy (anchoveta, cotton, mate,
  fruit), its road network and proposes it as a collection point of surpluses; the rate, the unit and the
  number of trips are game abstractions.
- **The priest** (`UnitKind.PRIEST`, Caral only, trained at the sacred-fire altar): Shady describes a
  theocratic state coordinated with civil authorities, and the ZAC says women also took part in the rites.
  The fire offering (`a3_fuego`) and the sealing of the Pyramid Mayor (`a4_sellar`) carry
  `leadKind: PRIEST`: the hold does not advance until a priest stands in the circle with the workers, and the
  objective panel says so. The stage burial (`a3_entierro`, a 12 s hold with `unitKind: PRIEST`) sits between
  the fill and the walls, and plays the burial ritual. The dialogue after the act III store asks the player to
  raise a **sacred-fire altar** (`BuildingKind.FIRE_ALTAR`, buildable only where a mission lists it: a
  circular plastered room with a bench, a sunken hearth and the ventilation duct, with a small fire) in Caral
  Alto and train the priest there. Musicians and an officiant walk the Amphitheatre's plaza rim while the
  city is in use (`AMPHITHEATRE_CREW`, presentation only). SAVE_VERSION 37 drops m1 saves.
- **Planning and astronomy**: after the Mayor's walls the player researches `caral_planning` (the El Molino
  clay model, at the communal precinct) and only then can start the five smaller complexes
  (`a3_planificacion`; the card says which technique is missing). `caral_astronomy` is an optional research at
  the sacred-fire altar (+10% food).
- **Bead workshop**: Sector J's workshop stands in the lower half from `in_use` (`CARAL_BEAD_WORKSHOP`), with
  three artisans at work (`BEAD_WORKSHOP_CREW`). The upper half's larger stone residences beside each pyramid
  (`house_elite`) already show the documented hierarchy against the periphery's quincha houses.
- **The valley's neighbours**: Chupacigarro and Miraya stand west of Caral on the left bank
  (`CHUPACIGARRO_MOUND`, `MIRAYA_MOUND`), each a small pyramidal building with two dwellings and a minimap
  label. The riparian deer and birds, the totora and cane, the lomas' achupallas and the Supe's summer flood
  were already on the map.
- **The sacred-fire altar is an objective**: once the provisioning is complete, `a3_altar` (a `build` of
  `FIRE_ALTAR`) marks the residential sector beside Caral Alto with a ring, but an altar on any open ground
  counts (`ObjectiveDef.countAnywhere`); when it stands the controls panel says to train the priest there. The stage
  burial that needs the priest comes after the fill, so the altar has the whole terrain and fill turns.
- **Monuments rise course by course**: a running work turn draws the next model whole and cuts it with a
  horizontal clipping plane that climbs with the timer (`ArchitectureCity.setRising`); the cut's inner faces
  take the shicra fill's colour. Over a standing platform the cut starts at its top, so only the new work rises.
  Workers left on a site when its monument turns solid step out to the nearest open ground of the main region
  (`Game.releaseEmbeddedUnits`), instead of staying buried in the model.
- **The interregional fair** comes between the fire offering and the drought (`a3_feria`): two merchants of
  the communal store (Intercambio Interregional) barter with three groups, one after another and each at its own
  tent: the sierra (40 anchoveta for 120 oca), the selva (8 and 20 cotton for macaw feathers and snails) and the
  north (12 and 20 cotton for Spondylus from Ecuador). Each barter takes 8 s and the next group arrives 25 s
  later, while the dwellings are rebuilt. The goods are documented; the order, the tents and the figures are the
  game's. The consolidated city now has its own beat before the crisis, and Lurihuasi stays the
  valley's regional barter in act II.
- **The cane is cut, not given**: the mission starts with 40 cane, enough for the first dwelling, and the
  huaca's 60 come from Áspero's own brake on the Supe's near bank (`ASPERO_CANE_BRAKE`, ringed by
  `a1_huaca_acopio`). Four workers bring them in about a minute and a half. A plant's tooltip names it (caña
  brava, carrizo, totora, tree) and says what it yields. A worker costs food only here (`unitCosts`): the cane is for building. The opening catch is 150 food (about two and a half minutes for four fishers), not 300:
  act I only has to spend about 90.
- **Story and controls are apart**: the «Voz del valle», in the middle of the screen, tells why each step is
  taken and never names a click, a button or a card (`tests/tutorial.test.ts` checks it). The right-hand panel,
  «Cómo se juega» (`TutorialAdvisor.guide`), explains the controls through all of act III; steps that run
  alongside optional or long goals leave after 40–45 s so they do not hold back the next one.
- **The departure is shown**: when the sealing ends, the camera flies to Áspero's beach and explores it, and the
  advisor names Vichama, down the coast; the marker moved onto open sand with no house inside its circle.
- **Cane brakes and reed beds are fibre**: ten or so stands of caña brava and carrizo on the Supe's banks
  and totora in the wetlands at its mouth (`planCaralReedBeds`) are tree-kind nodes with their plant
  (`ResourceNode.reed`, saved with the node), 120 each, cut for the game's wood (the quincha's canes and the
  shicras' fibre). Each is a stand of six vegetation-kit clumps at life size (caña brava about 6 m, carrizo and
  totora about 3 m; `PropKitOptions.stand`), and the scenery's reeds keep clear of them; a click anywhere inside the stand picks it. The rest of the riverbank reeds stay scenery.
- **Riparian groves are wood**: the algarrobos and willows of the valley's groves (`planGrovePlacements`) are
  tree resource nodes with their species (`ResourceNode.variant`, saved with the node), 180 wood each,
  spawned on a new game headless too; a loaded save already holds them. Every tree the player sees can be
  felled. The resource reads «Madera y caña» (the quincha's posts and canes) and each tree shows its species. The garment (a
  pale tunic and a red-ochre mantle) is a game abstraction.
- **Valley economy**: chacras on painted fertile ground, the canal, the communal store and the exchange: the
  `cotton_nets` technology, researched at the communal store with valley food and wood, stands for cotton going down
  to the coast. Caral sees only its own buildings, units and technologies (`allowedBuildings`,
  `allowedUnits`, `allowedTechs`, the match-filtered tech tree); the generic irrigation tech is excluded because
  the canal gate already provides that bonus, and there is no silver.
- **Communal canal**: the gate is scenery until Act II asks for it (`lockedUntilObjective: 'a2_canal'`),
  so it cannot complete the goal the moment the goal appears. An earth acequia up the valley on the left (Caral) bank, from an intake on the Supe down the floodplain
  between the river and Caral's terrace, well away from Áspero, so it opens where Act II sends the player to explore
  (`layout.canal.path`), built as ribbons that sample the relief (no factory walls or boxes). It has low earth
  berms and a low stone plug at the intake; the water runs when the gate is open or the summer flood
  comes and dries in the act IV drought. Opening it boosts farms within 2.5 m of the trace. The trace and the
  plug are game abstractions: the sources document irrigation canals and springs but no mapped channel.
  m3 and m6 still use the legacy straight canal.
- **Communal store**: takes food and wood (`buildingDropTypes`), so wood cut near it is not carried to
  Áspero's centre; a technology in progress there (the cotton nets) shows its progress bar in the panel.
- **Work turns**: while the fill and wall turns run (`raisesPhase`), the Mayor's next platform rises with
  the timer and the workers inside the circle play the build clip; the phase is only set when it ends.
- **Sea coast**: the heightmap steps one metre under the waterline at the beach and then shelves gently (a
  shallow surf band that keeps the fishing stands walkable); the low sand takes a pale beach colour
  (`terrain.beach`) with only a narrow wet strip, and the sea draws breaking surf lines on the shelf
  (`water.surf`) over a blue-green palette.
- **Neighbours**: up to six figures (one for every 3.3 families) leave the player's dwellings for the canal, the
  nearest workshop or the nearest fire and go home again, wearing the ground where they pass
  (`Neighbours`, `WornGround`, `CityDef.streets`). Nobody is about before the city wakes, in the rain or in a
  hungry city, and half of them stay in once the canal is dry. Presentation only: they cost nothing, cannot be
  ordered, and a loaded match finds its paths already worn.
- **Crossings** (`canal.crossings`): two places where logs and trodden earth lie over the canal, invented by the game.
  People go round to them; the water stays walkable (`Pathfinder.setWaded`).
- **Living valley**: cooking smoke behind dwellings, the sacred fire on the Pyramid Mayor and a blaze for
  the Act III offering, temporary fair tents once the city is in use, two allied hamlets up the valley,
  riparian deer and birds, pelicans off Áspero, surf on the shore and a flute line for the era.
- **Leave of an act**: acts I to III end on one sentence about what they leave behind, with what it rests on in
  small (`closing` of the `act` effect). It takes the plaque under the top bar before the next act is named; play
  goes on and the narrator waits for it. Act IV already stops on its card, so act III's line opens that card.
- **Sealing**: completing `a4_sellar` moves the site to the `sealed` phase, which puts the bare-plaster
  Mayor back, buries its summit under a stone mound (`sealed_summit`), retires the fair tents
  (`ArchPlacement.until`) and stops the summit fire and the cooking smoke: the abandonment is visible
  instead of implied.
- **Farewell**: the mission won, the camera goes over Áspero, the fields, the dwellings and the sealed Mayor
  before the epilogue (`farewell` of the mission, `FarewellTour`). It frames the buildings the player really has,
  counts them and skips a stop with none; the valley goes on under it, without fog or goal rings. The victory is
  saved before it starts, and its button or Escape goes straight to the epilogue.
- **Water**: the sea keeps its level all year; only the Supe (and any inland water) follows the seasons.
  `Water` masks the visual offset with the authored coastline (`caralHeightmap.ts`), so the Pacific neither
  floods nor dries with the river, and the fishing banks (always placed in the sea) keep their rings and nets
  on the surface. `Game.waterSurfaceAt` exposes the same rule to gameplay code and tests.
- **Fords**: the two crossings are shallow gravel bars whose bed sits 0.22 m under the waterline
  (`AuthoredHeightField.fords`), so the river reads as continuous; the pathfinder wades them (`bakeTerrain`
  `wade`), while the rest of the channel stays impassable.
- **Summer flood** (`Game.startEnvironmentalEvent('wet_season')`, 30 s, fired when the canal opens): the Supe
  rises 0.45 m with the sierra rains and the floodplain greens. The lomas also take the fog-fed green of the
  wet months as a separate winter cue that the visual event tints; the text no longer presents both as one
  season. Purely visual; the paint and the river stay wet for the rest of the mission until the act IV drought overrides
  them. The depth, duration and the extent of the green are inferred staging: the dossier documents the
  El Niño floods, the dunes and the lomas as an ecological zone.
- **Drought** (`Game.startEnvironmentalEvent('drought')`, 40 s): the green turns to sand in patches (the
  documented sand advance), a warm grade bleaches the ground, the river surface drops to a thread, the haze
  turns dusty, and the yield of every standing field dries with the level (`farmYieldMultiplier`) so a field
  sown again during the drought never returns to its irrigated harvest. The riparian grove dies **standing**
  (bare trunk, no canopy) within 26 m of the Supe; the rest of the map keeps its trees, and a loaded save
  rebuilds the dry grove from the drought level instead of replaying the loss. Flood and drought are meant to
  be told apart at a glance from the normal camera.
- **Act flow**: the city enters `in_use` when the fire offering ends (fair tents, the sacred fire and the
  ochre/red Mayor; the pilgrims are narrative), and stays there through a 20 s `wait` beat
  (`a3_prosperidad`) before the drought card opens Act IV.
  Act III reveals the city with the discovery animation (`reveal` effect), so the camera does not open on
  unexplored fog. The assembly is announced once the walls lay out the plaza (listed, still awaiting the
  call), and so does the pyramid tour (`obj_complejos`), which waits until the player has raised the five smaller complexes; each card needs a unit at its own
  monument (`ObjectiveDef.inspectRadius`, 8 m from its footprint), so the tour is a walk through the city,
  not a click from the beach. The assembly is listed as an optional objective (awaiting the player's call)
  and stays pending until the card's button starts it.
- **Narration**: an anonymous narrator (`MissionDef.narrator`); no "Comandante" label, no invented names.
- **Tutorial**: ten steps (select, coast, house, valley, field, canal, storage, nets, pyramid, works) docked
  under the objectives; the canal step explains the gate and the last one the communal-store supply during
  construction. Active `reach`/`hold` goals draw a pulsing ring on the ground (`MissionRings`), so "the valley
  marker" the tutorial mentions exists in the world and not only on the minimap.

## Pacing and map scale

The sea-to-terrace transect is meant to feel wide, so the mission slows every unit's base speed (all figures here
are game seconds; at the campaign pace a real second is 1.5 of them). On the 320 m map (since 2026-12-09) `MissionDef.unitSpeedScale: 0.9` keeps the
full crossing at ≈2:28, as on Yahuar Pampa. The 256 m history: `unitSpeedScale: 0.75`, workers walk at 1.8 m/s and scouts at ≈4.1, and the
full crossing takes ≈2:22. The first pass used
0.5 (1.2 m/s, ≈3:33); in play the walks between Áspero, the valley and the city felt slow, so it was raised on
2026-11-12. The real-command playtest completes the four acts in ≈20 min of bot time at both scales (19.3 min
at 0.5, 19.8 at 0.75): the length comes from the works and the act timers, not from walking. A learning player
needs the 30–40 min the dossier targets.

The scale is per mission and stays at 1 for the rest of the campaigns until their own pacing decision;
Chavín followed on 2026-12-09 with a 320 m map and `unitSpeedScale: 0.9` when its two temple projects
replaced the lighter hand-over acts.

## Performance

The scene budgets of `docs/design/art-direction.md` §11 are checked by `yarn bench:check`
(`scripts/bench_scene.mjs`), both for the opening and, with `--stage=late`, for the end game: the city in
use, the drought and 35 workers in view over the Sacred City.

| View    | Before the worker cuts | Now          | Budget     |
| ------- | ---------------------- | ------------ | ---------- |
| Opening | 474k tris / 224 calls  | ~346k / ~164 | 375k / 230 |
| Late    | 1.57M tris / 396 calls | ~582k / ~262 | 600k / 275 |

The workers dominated the late view. `scripts/simplify_human_base.mjs` (run by `yarn models:build`)
simplifies the base bodies from ~12k to ~2.5k triangles and the long hair and tunics by half or more;
they are mostly under the garments and the difference is invisible at game camera distances. Only the
body is in the shadow pass, and the eyes are hidden. Skinned workers cannot be instanced, so each one in
view still costs about six draws; that is why the late call budget sits above the opening's. Pebbles and
gravel drop their downward faces, a third of the ground cover's triangles on a GPU (the software-rendered
bench runs without ground cover).

On 2026-12-05 a hardware re-run (`--gpu`) read the opening at 539,717 / 164: the earlier figures were software
runs, and the ground cover, which hid off-screen instances only in its vertex shader, counted all ~16k of
them (196k triangles). The cover now uploads only the 24 m chunks in the view frustum and fade ring, and
any rig more than 40 m from the camera draws a simplified index buffer over the same skinned vertices
(`src/rendering/rigLod.ts`, ~30 % of the triangles; at zoom 54 every figure in view is past it). The
opening measures 346,355 / 164 in hardware and 305,537 / 161 in software, and the cap was ratcheted to
375k.

## Open items

1. ~~The city's paint colour per phase (documented as changing by period) is not yet shown.~~ Done for
   the model: the finished Mayor wears white and the in-use phase swaps to ochre/red; the smaller pyramids
   and houses keep the documented white/red palette. The exact per-building colours are inferred.
2. ~~Seasonal flood, sand advance and green winter lomas are not simulated.~~ Done: the `wet_season` event
   raises the river and greens the valley; the lomas are a separate winter-fog cue tinted by the same event.
   The drought's dry phase is the documented sand advance.
3. ~~Late-period details of Act IV (stone houses, a little maize) are not shown.~~ Done: the little late
   maize appears from the Act IV drought (one ridge of the player's valley field sows maize instead of
   squash; the dossier records maize only for the late period, in little quantity), and the dwellings
   swap to the granodiorite kit pieces `house_late` / `house_late_elite` in the same `late` phase
   ([#436](https://github.com/joseamaya/edades-del-peru/issues/436)). The stone is documented; the plan
   and coursing are inferred, so the manifests stay `confidence: inferred` with that note and
   `reviewed: false` until the owner's art review.
4. ~~The Act III fire offering is staged at the plaza, but the burial of one phase under the next is not
   shown on its own, and an empty storehouse does not pause construction.~~ Done: the `ritual` effect
   stages the burial between phases and the `hold.consume` work turns pause when the communal store is empty.
5. ~~Human review of the new art~~ Done: the architecture kit and the intro and menu captures were
   approved on 2026-11-07; the works-camp pieces, vegetation, household props and fauna on 2026-11-14,
   when the Act III card was recaptured with the camp. With that, m1 meets every gate of the quality bar.
   The opening and menu captures were recaptured on 2026-12-11 after the city rework (#796–#802); that
   set awaits review.
6. The other campaigns follow this pattern later; m9 and m7 were reworked on 2026-11-14 to play their
   documented outcomes (the fall of Arica; Sangarará, the failed Cusco siege and the retreat), and their
   no-cheat playtests are green (#467, #469).

## Certainty labelling

Use the dossier's certainty table as the contract: documented elements can be shown as such; inferred and
assumed elements are allowed but must be labelled in the Codex (and in art provenance via the manifest's
`confidence` field) so the player can tell what is known from what is reconstructed.

## Building scale

The player's buildings take the shared `CITY_BUILDING_SCALE` ([`cityBuildingScale.ts`](../../src/campaign/defs/cityBuildingScale.ts)), as in Chavín: the seat 1.5,
the store, workshops and other civic buildings 1.22, the dwellings 1.12; fields keep their size. The opening
dwellings stand on a wider ring, a lane away from the site's own walls, and the opening groves keep off them. The
opening frame sits 3 m further south, so the larger seat stands clear of the narrator's box.
The sizes are a game choice, not excavated measurements. A saved match keeps the size its buildings were raised at.
