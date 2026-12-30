# Visual language

Art direction for Edades del Perú. It fixes how terrain, architecture, materials,
vegetation and colour read on screen so that **a player can recognise the period,
the region and the civilization without reading the mission name**.

The current reference scene is **Tambotoco** (`m_tambotoco`): the target rules live in
[`art-direction.md`](./art-direction.md) and the pilot audit, asset inventory and backlog in
[`tambotoco-art-pilot.md`](./tambotoco-art-pilot.md). The **Caral visual pilot** below remains the
implementation precedent and the measured performance baseline; it is no longer the scene that sets the
standard.

This is an implementation-facing document: it names the code that owns each
decision and links the historical claims to [`docs/historia/`](../historia/).
Where a value is a gameplay abstraction rather than a reconstruction it is marked
as such. **No new historical claim is introduced here** — the sources live in the
dossiers.

Everything is data-driven: adding a region or a civilization means editing the
defs in `src/model/defs/`, not the generator.

## Terrain

The playable **`MapType`** (`coast | andes | altiplano | jungle`) is the coarse
family; the fine identity is the **`GeographicRegion`** (`north_coast`,
`central_coast`, `south_coast`, `andean_valley`, `high_andes`, `altiplano`,
`amazon`) resolved by `resolveMapProfile`. Each region owns a
`HistoricalMapProfile` (`src/model/defs/profiles.ts`) whose `terrain`, `climate`,
`water` and `elevation` drive `generateHeightField` (`src/sim/heightField.ts`)
and the `Terrain` shader (`src/rendering/Terrain.ts`).

| Region          | Reads as                            | Key profile signals                                              |
| --------------- | ----------------------------------- | ---------------------------------------------------------------- |
| `north_coast`   | desert coast + fertile river valley | `soil: sandy`, `aridity 0.92`, low `mtnAmp`, `wetland`           |
| `central_coast` | coastal valley (Supe)               | `soil: loam`, `aridity 0.82`, `wetland`                          |
| `south_coast`   | arid south coast + pampa            | `soil: sandy`, `aridity 0.95`, no `wetland`                      |
| `andean_valley` | inter-Andean valley                 | `soil: loam`, `mtnAmp 16`, `terraceChance 0.45`, vegetation 0.55 |
| `high_andes`    | steep high range                    | `soil: rocky`, `mtnAmp 17`, `terraceChance 0.7`, cold            |
| `altiplano`     | high plateau + lake                 | `soil: peaty`, `wetland`, lake, vegetation 0.15                  |
| `amazon`        | high jungle                         | `soil: clay`, vegetation 1.0, humid                              |

Terrain blending is data-driven: `src/model/defs/terrainPalettes.ts` owns the
material tints (`grass`, `dirt`, `sand`, `rock`, `snow`) and the macro bands
(valley, slope, loma, summit). `HistoricalMapProfile.region` selects the palette;
`SiteTerrainStyle.palette` overrides it for authored sites (Caral). The shader
mixes the band colour with the tinted PBR albedo by `textureMix`, so biomes differ
in luminance and hue rather than by a chain of tint multipliers. Buildings paint
soft dirt wear into the same splatmap; roads/paths are painted as dirt channels
(with only a translucent relief ribbon), and a low-roughness band around the
waterline reads as wet sand. A pale compacted-gravel variant (`paintTrail`) keeps
the Caral Act III approach readable over both the green valley and the ochre
terrace without adding geometry. Lighting uses the
sun plus the scene hemisphere light (`Sky`), and the region `atmosphere`
(`skyTint`, `fogDensity`, `sunWarmth`) still supplies aerial perspective — an
**abstraction** of the documented geography.

**Ground cover** (`src/model/defs/groundCover.ts` + `src/rendering/GroundCover.ts`)
adds the missing low layer: grass/herb tufts in valleys, ichu on the puna, ferns
in the humid jungle and pebbles/gravel on the arid coast. It is deterministic
from the terrain splat, moisture and slope, skips water, painted paths, building
wear, fields, roads and authored keep-outs, and is instanced per species (one
draw call each). Instances fade and cull by 24 m chunk in the vertex shader and
bend slightly with the wind; the layer is hidden at `quality: low` and on the
software-renderer fallback. Heights stay below unit torsos so selection, orders
and small units remain readable. Like the cultural landscape, it samples the
shared fog-of-war grid. The species vocabulary is an **abstraction** of the
documented geography (`docs/historia/mapas.md`), not a botanical reconstruction. Before/after captures:
[`terrain-ground-cover-before-after.webp`](../media/terrain-ground-cover-before-after.webp).

Distinguishing rule of thumb (the classic "biome" trap to avoid):

- **Coast** is not just sand: it is desert **plus** a fertile river valley,
  agriculture, irrigation/canals and wetland oases.
- **Andes** is not just mountains: it is ravines **plus** valley floors,
  terraced slopes (andenes), terraces and cut-stone settlements.
- **Altiplano** is not just grass: it is a high plateau **plus** lake, bofedales
  and adapted agriculture.

## Death and damage

Rigged units play their Death clip when present and topple over ~0.6 s (otherwise they freeze); the corpse stays
in the scene for 30 s before cleanup (no gameplay effect, no obstacle). Buildings
use three readable damage states: healthy, scorched (darker materials + black
smoke), and critical (heavier tint, fire particles, a slight lean and a small
rubble ring). The final collapse/debris burst still comes from `DeathFx`.

## Architecture

Each civilization has a `CivDef.visual.arch` (`ArchStyle`) and a resolved
`HistoricalArchitectureProfile` from `archProfileFor(civ, era)`
(`src/model/defs/architecture.ts`). The profile names the **wall**, **roof**,
**foundation**, **ornament** and **`monumentalTiers`**, and is consumed by
`ProceduralModel.ts`. **After 1532 (`era ≥ VICEROYALTY`) the era governs the
look** (colonial/republican), overriding the civilization's pre-Hispanic style.

Style bases (`STYLE_BASES`):

| `ArchStyle`         | Wall       | Roof       | Foundation | Ornament          | Civs                                                     |
| ------------------- | ---------- | ---------- | ---------- | ----------------- | -------------------------------------------------------- |
| `coastal-adobe`     | adobe      | thatch     | platform   | frieze            | Caral, Cupisnique, Moche, Nazca, Paracas, Chimú, Chincha |
| `andean-masonry`    | cut-stone  | thatch     | platform   | niches            | Chavín, Wari, Inca                                       |
| `altiplano-stone`   | megalithic | flat-stone | platform   | megalith + niches | Tiahuanaco, Collas/Lupaca                                |
| `highland-terraced` | fieldstone | thatch     | terrace    | —                 | Recuay, Chanca, Huanca                                   |
| `colonial`          | brick      | tile       | plinth     | —                 | Realistas                                                |
| `republican`        | concrete   | flat-metal | plinth     | —                 | Patriotas, República, Chile                              |

Per-civilization overrides (`CIV_ARCH`) tune the same style (e.g. Caral drops the
painted frieze; Moche raises `monumentalTiers` to 3; Inca is cut-stone +
terraced + niches + tapestry). The historical rationale and sources per civ are
in [`arquitectura.md`](../historia/arquitectura.md).

### Silhouette

Silhouette is how a building is recognised from a distance, and it comes from
structure, not colour:

- **Foundation** — `platform` (stepped huaca rise), `terrace` (agricultural
  andenes), `plinth` (colonial/republican block).
- **`monumentalTiers`** — the height of monumental compounds: Caral/Nazca mounds
  (2/1) are low and broad; Moche, Chavín, Wari, Chimú, Inca and Tiahuanaco rise
  higher (3–4).
- **Roof pitch** — Andean thatch gables vs. flat altiplano stone vs. tile/steel.
- **Ornament** — friezes (coastal adobe), trapezoidal niches (masonry), cyclopean
  corner blocks (megalithic), hanging tapestries (Inca).

### Silhouette markers per civilization

The center (and, where it fits, the fortress) carries a compact **silhouette
marker** in addition to the style profile, so two coetaneous civilizations read
differently even when they share an `ArchStyle` (e.g. Chanca vs Huanca before
this layer were both fieldstone, terraced, two-tier centres). The marker is data
in `HistoricalArchitectureProfile.silhouette` (`architecture.ts`) and is built by
`addCivSilhouette` (`ProceduralModel.ts`):

| Motif                | Civilization   | Attested form (source)                                      |
| -------------------- | -------------- | ----------------------------------------------------------- |
| `circular-plaza`     | Caral          | sunken circular plaza + upright stones (`caral.md`)         |
| `tenon-heads`        | Chavín         | cabezas clavas on the temple wall (`chavin.md`)             |
| `stone-heads`        | Cupisnique     | stone heads in the adobe facade (`cupisnique.md`)           |
| `funerary-enclosure` | Paracas        | funerary enclosure with wrapped bundles (`paracas.md`)      |
| `ramp`               | Moche, Chincha | access ramp on the huaca/complex (`moche.md`, `chincha.md`) |
| `low-mound`          | Nazca          | low broad mound (Cahuachi) (`nazca.md`)                     |
| `stelae`             | Recuay         | carved stelae (Pashash) (`recuay.md`)                       |
| `perimeter-wall`     | Wari           | walled urban compound (`wari.md`)                           |
| `sunken-court`       | Tiahuanaco     | sunken patio (`tiahuanaco.md`)                              |
| `citadel`            | Chimú          | walled citadel (Chan Chan) (`chimu.md`)                     |
| `pucara`             | Chanca         | hilltop watchtower/fortress (`chanca.md`)                   |
| `chullpa`            | Collas/Lupaca  | funerary tower (`collas_lupaca.md`)                         |
| `terraces`           | Huanca         | agricultural andenes (`huanca.md`)                          |
| `ushnu`              | Inca           | stepped ushnu platform (`inca.md`)                          |

The markers are abstractions of the documented forms (not reconstructions) and
never replace the material/ornament layer. `tests/e2e/civ-visuals.spec.ts`
checks the Chanca/Huanca center and fortress pairs; `tests/profiles.test.ts`
guards that every pre-Hispanic civ has a marker and coetaneous profiles differ.

### Emblems

Each civilization's banner carries an procedural emblem
(`CivDef.visual.emblem`) abstracting an attested motif (Inti, feline, staff god,
fret, wave, condor, tocapu, cross, sunburst, shield). Source table in
[`arquitectura.md`](../historia/arquitectura.md) §2.

## Materials

| Material                   | Kind        | Where it reads                                                                                                                  |
| -------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `adobe`                    | wall        | `andeanWall` tint `#c8a878`, `brick` texture                                                                                    |
| `fieldstone` / `cut-stone` | wall        | `andeanWall` grey `#a89e8c`, `stone` texture                                                                                    |
| `megalithic`               | wall        | `andeanWall` light `#b4aca0` + `andeanMegaliths` corner blocks                                                                  |
| `brick`                    | wall        | colonial facade (`facadeTex` → `brick`)                                                                                         |
| `concrete`                 | wall        | republican facade (`concreteWall`)                                                                                              |
| `metal`                    | wall        | republican `metal` facade                                                                                                       |
| `wood`                     | post / beam | structural posts, lintels and colonial _quincha_ (texture `wood`); **not** a `WallMaterial`, so it never appears in `arch.wall` |
| `thatch`                   | roof        | `andeanThatchRoof` (straw `#c9a94e` mixed with the civ colour)                                                                  |
| `flat-stone`               | roof        | altiplano flat roof                                                                                                             |
| `tile` / `flat-metal`      | roof        | colonial tile / republican steel                                                                                                |

Material colour is always **mixed with the civilization palette** (`mixHex`) so
walls and roofs stay recognisable per culture without becoming a flat recolour.
Texture slots are generated in `src/rendering/Textures.ts` (`MaterialTex`) and
the PBR set (CC0 terrain scans; AI-generated materials) is loaded by `src/rendering/Biomes.ts` (falling back to
the procedural material when the assets are absent — see
[`PROVENANCE.md`](../../PROVENANCE.md)). The per-style wall/roof material becomes a
generated slot via `WALL_TEX`/`ROOF_TEX` (`ProceduralModel.ts`): `adobe→wall_adobe`,
`cut-stone→wall_cutstone`, `megalithic→wall_megalith`, `fieldstone→wall_fieldstone`,
`brick→wall_brick`, `concrete→wall_concrete`; `thatch→roof_thatch`,
`flat-stone→roof_flatstone`, `tile→tile`, `flat-metal→roof_flatmetal`. The
cultural landscape (fields, roads, plaza, canals, terraces, walls, corrals) and
the resource/tree materials likewise overlay generated slots via
`applyGeneratedPbr` (`Biomes.ts`).

## Vegetation

Trees are instanced (`src/rendering/TreeInstances.ts`). The procedural canopies are the native
`algarrobo`, `molle`, `sauce` and `pacay` plus the generic `broad`, `needle` and `frond` (jungle);
a mission's Blender pack (`vegetationKit`) replaces them with modelled trees. The region profile sets
`vegetation.density` and a `variants` weight map: the desert coasts carry algarrobo (huarango) and a few
molles, the Andean valleys molle, pacay and willow, the high Andes molle and willow, and only the
Amazon keeps `frond`. No regional default uses `needle`: there are no native conifers in the Andes.
Tree chopping, fog culling and fall animation all run through the instance manager.

Foliage colour is per map and per tree. The terrain palette's `foliage` multiplier tints every canopy
(dusty olive on the desert coast, fresh green in the valleys, dark grey-green in the puna, saturated
green in the montaña), and `foliageTintFor` adds a deterministic jitter from each tree's position (lighter
or darker, yellower or bluer), so a stand reads as many trees instead of one stamp.

Ground colour has the same per-palette control: the palette `grade` (saturation and white balance)
applies to the final ground albedo after the mission's `groundTint`. The shared photo textures lean warm
and the tints compound it, which made every Andean and coastal map read the same mustard. The puna
grades to a dry ichu ochre, the north coast to warm sand, Lima's garúa coast to a greyer beige, and Arica
to brown gravel; the Ayacucho basin takes a light one. Caral, Chavín, Moche, the Cusco valley and the Amazon
keep no grade. An authored site may override its palette's grade (`SiteTerrainStyle.grade`).

The grade cannot turn turf into desert: the authored ground of Chan Chan, Lima and Miraflores was painted
mostly grass, and the shared dirt texture is a dark loam that reads green from the RTS camera. Those sites
set `dryGround`, which moves most of the painted grass (and, where asked, part of the loam) to sand,
except on the low banks near the water and in scattered irrigated plots. Arica and Tarapacá
take the `atacama` palette instead, which has no turf to dry.

**Ambient props and fauna** add life on top of the trees, also data-driven and
visual-only: `src/model/defs/props.ts` scatters cacti, totora, rock clusters and
shrubs by region suitability (aridity, moisture, slope, beach), and
`src/model/defs/wildlife.ts` places llamas, alpacas and vicuñas on the puna, condors above
the Andes and pelicans on the shore. The **llama pilot** uses the project llama
(`scripts/blender/build_llama.py`) with `Idle`, `Walk` and `Eating` clips: it walks
its deterministic orbit and stops to graze, grounded on the terrain.
The **alpaca** uses its own project model (`scripts/blender/build_alpaca.py`, 2,798 triangles, 4 flat
materials, `Idle`/`Walk`/`Eating`) on the llama rig, with short legs, a low head and a wool fringe so the
highland herds read as two species; it also grazes the Tambotoco ayllu next to the llamas.
The **vicuña** uses its own project model (`scripts/blender/build_vicuna.py`, 2,976 triangles, 4 flat
materials consolidated into one skinned mesh, `Idle`/`Walk`/`Eating`) with the same planner and grounding.
The **condor** uses its own too (`scripts/blender/build_condor.py`, 1,888 triangles, a ~3.2 m wingspan split
across two wing bones per side, `Soar`/`Flap`), as does the **pelican** (`scripts/blender/build_pelican.py`,
2,140 triangles, a ~2.45 m wingspan, long orange bill and pouch, the same two-bone wings). Both circle at the
game's flight height, hold the soar loop and beat their wings periodically. The **hunt herds** (`HuntHerd`) render the same project vicuña or the project deer
(`scripts/blender/build_deer.py`, 2,796 triangles, antlers, `Idle`/`Walk`/`Eating`) per map biome, so the hunted
animals articulate their neck and head too; the pentagonal carcasses stay the procedural template. The
procedural bodies (`src/rendering/faunaModels.ts`) built from rounded shapes with vertex-colour AO and
**articulated legs/wings** remain the fallback, so an asset-load failure falls back to that path. The fauna planners are pure functions of
`region + seed` and regenerate deterministically on load. The llama's four flat
materials are consolidated at load into one vertex-coloured skinned mesh (2,400
triangles, **2 draw calls per animal**, main + shadow); `yarn bench:check` guards
that budget. Evidence: [`llama-clips.webp`](../media/llama-clips.webp) and
[`llama-caravan.webp`](../media/llama-caravan.webp). The documented 16-animal cap is now applied correctly (the old loop
stopped at 8 when starting from an empty herd).

Fauna evidence: [`llama-clips.webp`](../media/llama-clips.webp) (idle / walk / eat),
[`llama-caravan.webp`](../media/llama-caravan.webp) (the caravan in game),
[`vicuna-herd.webp`](../media/vicuna-herd.webp) (the ambient vicuña on the puna),
[`condor-soar.webp`](../media/condor-soar.webp) (a condor over the Wari highlands) and
[`pelican-coast.webp`](../media/pelican-coast.webp) (a pelican over the north coast),
[`hunt-herd-deer.webp`](../media/hunt-herd-deer.webp) (a rigged deer herd on the coast) and
[`hunt-herd-vicuna.webp`](../media/hunt-herd-vicuna.webp) (a rigged vicuña herd in the highlands), plus
[`caral-deer-head.webp`](../media/caral-deer-head.webp) (the Caral deer kit with its articulated head) and
[`caral-bird-head.webp`](../media/caral-bird-head.webp) (the riparian bird kit over the water). The earlier procedural → rigged
pilot pairs ([`fauna-llama-before-after.webp`](../media/fauna-llama-before-after.webp),
[`fauna-llama-rts-before-after.webp`](../media/fauna-llama-rts-before-after.webp),
[`fauna-rig-perf-before-after.webp`](../media/fauna-rig-perf-before-after.webp)) used the retired CC0 alpaca
stand-in and are kept as history. The camelids, both birds and the deer are abstractions of the existing
species, not new spawn rules; the Caral ambient deer and riparian bird keep their own kits, whose `head` part
the game animates (the deer grazes, the bird looks around).

## Colour

- **Civilization palettes** live in `src/model/defs/civs.ts`
  (`primary`/`secondary`/`accent`/`concrete`) and flow into models as **vertex
  colours** (baked by `bakeVertexAO`), not as separate materials.
- **Region colour** is the terrain palette (`src/model/defs/terrainPalettes.ts`:
  material tints plus valley/slope/loma/summit bands) and `atmosphere`
  (`skyTint`, `sunWarmth`, `fogDensity`).
- **Period colour grade** (`src/model/defs/grades.ts`) is a display-referred look
  applied after tone mapping (`PERIOD_GRADES` per `HistoricalPeriod`, blended with
  the region's temperature/aridity by `resolveColorGrade`): warm dry coast, cold
  crisp highlands, muted colonial, dramatic republican desaturation. It is part of
  the cinematic set and toggles with it.
- **Textures** are Canvas-generated (`Textures.ts`) with an optional AI-generated
  PBR overlay (`Biomes.ts`).

**Rule:** colour differentiates, but it must never be the _only_ difference
between two civilizations. Two coetaneous civs must differ in **silhouette,
material and ornament** as well (guarded by
`tests/e2e/civ-visuals.spec.ts`).

## Water and atmosphere

Water (`src/rendering/Water.ts`) uses Gerstner-style waves, fresnel, sun glints,
shore/crest foam and depth-based colour, and — with the cinematic set on and
quality above `low` — screen-space **refraction** of the seabed (an extra scene
pass into a render target). Region `atmosphere` supplies the water's aerial
perspective. Time of day is per mission (`MissionDef.timeOfDay`) and may be
overridden per scenario (`MissionDef.atmosphere`). On software renderers the game
starts in a safe profile (cinematic effects off, low quality, no refraction);
`?cine=1` disables that fallback for reference captures.

## Interface

The HUD stays dark and gold, with **Andean ornaments** drawn as inline SVG (chakana
divider, stepped-fret top-bar band; no image assets). Campaign briefings and
dialogue show **procedurally drawn commander medallions** in the civilization
palette (bust silhouette + emblem + initials). They are explicitly stylized:
pre-Hispanic figures have no attested likeness, so the data marks them as
`abstraction` and the UI never presents them as portraits from life.

## Rigged models

Units can opt into a local rigged glTF/GLB (`src/model/defs/modelAssets.ts` → `src/rendering/RigInstance.ts`)
while the procedural model remains the fallback. The pipeline is intentionally **presentation-only**: the
simulation owns position/navigation and root motion is ignored. The first asset (`ual_mannequin.glb`) is a
CC0 pipeline fixture for `?rig=1`; the finished **Caral worker** (`human_base.glb`, #116) composes a CC0
Quaternius body/face and hair with project-authored cotton tunic, skirt and sash generated from the body
surface, plus UAL1/UAL2 clips. The headband, carry bundle and digging stick are runtime accessories on bones.
`docs/historia/atuendos.md` documents cotton textiles for Caral-Supe but marks specific garments as **not
documented**, so the outfit is an **abstraction/plausible** treatment, not a reconstruction; there is no metal,
footwear, horse or firearm. Post-1532 cavalry uses the `mounted_rig` asset (Quaternius' CC0 horse, ridden by the shared infantry body), except the contemporary República cavalry, which uses the `siege_rig` tank variant; the contemporary Republic motorcycle, AA piece and rocket truck use `vehicle_rig.glb` (`vehicle_*` variants);
it is a stylized, low-poly silhouette, not a breed or uniform reconstruction. Its coat/headwear palette follows
the abstractions in `atuendos.md` §6 and is resolved per civilization in `mountedCharacters.ts`. The face/hair are generic CC0, not a portrait. Human skin and hair use the shared
`HUMAN_SKIN` / `HUMAN_HAIR` palette (`src/model/defs/people.ts`, `#6b3f22` / `#2a1c12`); skin tone and facial
features are not documented, so this is a plausible Andean representation, not a portrait or a racial claim.
The same constants drive the procedural humanoids and the recoloured CC0 body texture. Historical models must follow the
period dossiers and their source/licence must be recorded in [`PROVENANCE.md`](../../PROVENANCE.md) before they
are used in a campaign. See [`docs/development.md`](../development.md) for the clip convention, the build script
and the migration steps. Only the meshes that make up the silhouette cast a shadow: the worker keeps its body
(`workerAttire`), and every other rig keeps the meshes covering most of its triangles (`limitShadowCasters`).
That keeps each unit inside the shadow budget without cutting visible geometry.
Gender is a **presentation-only** mix: `genderForId` assigns female/male 50/50 deterministically. The rigged
Caral worker and scout use male and female CC0 bodies with the same skeleton; the male worker wears the tunic +
short wrap, the female worker the tunic + long skirt. The scout uses the same commoner tunic/skirt or wrap, a
simple manta and a plain cloth headband, with no chasqui gear and no tool. Procedural humanoids use the same
gender split for shoulder/hip proportions, long/short hair and a light female skirt. The split never changes
stats or the simulation; Caral's gender division of labour and ratio are **not documented**, so this is a
plausible representation, not a historical claim.
The **Chasqui** name and runner set are reserved for the Inca. The shared GLB keeps an `inca_chasqui_f/m`
presentation variant (long runner skirt, wide belt, ochre headband, gourd canteen, no digging stick), and
`unitModelAsset` assigns it to the **Inca Scout** in the Horizonte Tardío. It is never assigned to Caral. The
Caral explorer is an **Explorador**; the Chasqui label only appears for the Inca. The scout uses `Walk_Loop`, including locomotion; `Jog_Fwd_Loop`/`Sprint_Loop` remain
reserved for a future garment designed for the higher knee.
The **Moche/Recuay infantry** in `m3_moche_recuay` now use the same shared rig with `moche_*`/`recuay_*`
variants. The Moche soldier adds the attested conical helmet, ear ornaments, backflap, belt, shield and macana;
the ranged unit carries a sling, while the worker keeps the tool/carry attachments. The tunic/skirt/wrap are
tinted from the civilization palette over the shared cotton base; the result is a rigged, historically grounded
abstraction, not a reconstruction. Evidence:
[`moche-units.webp`](../media/moche-units.webp) (worker, soldier, ranged unit and a Recuay soldier; UI hidden).

The **Chavín/Paracas infantry** in `m2_chavin` use the same system with `chavin_*`/`paracas_*` variants. Their
specific garments are **not documented** in detail, so they keep the shared cotton tunic and short wrap/skirt as
the presentation base (not a claim about a specific garment), a plain headband and a simple manta. This is a
**plausible abstraction**, not a reconstruction: the manta is the table's Formativo abstraction, and the soldier
has **no belt**, Moche helmet, backflap, ear ornaments or shield. Paracas gets a longer manta than Chavín so the
two coetaneous cultures differ in silhouette, not only colour. Paracas reuses this Formativo abstraction in both
periods; no separate Early Intermediate outfit is claimed. The soldier macana has a stone head; the sling is a
prop (a generic Andean weapon abstraction—Métraux, _Weapons_, not a culture-specific attribution) and the ranged
attack uses `OverhandThrow`. Post-1532 firearms use `Rifle_Shoot` (one recoil clip standing in for the matchlock, musket, breechloader and modern rifle), while line infantry uses `Sword_Regular_A`.
Evidence:
[`early-horizon-units.webp`](../media/early-horizon-units.webp) (Chavín worker/soldier/ranged and a Paracas
soldier; UI hidden).

The **Middle and Late Horizon infantry** extend the same rig to Wari, Tiahuanaco, Chanca, Chimú and Inca. The
shared tunic/wrap, belt, shield and stone macana stay consistent; the distinguishing pieces are source-led:
Wari's chest/back **pectoral**, Chanca **face paint** on soldiers/ranged, the gold **ear ornaments** of Chimú
and the Inca **red shoulder sash** (canesú; a simplified band, without tocapu or llawt'u). Tiahuanaco shares
the textile/diadem abstraction because its concrete garments are not documented; its documented bow is not
modeled and the ranged variant uses the shared sling prop. The era mapping resolves Chanca
and Chimú in `m5`/`m6` even though their `CivDef` period is Late Intermediate; the roster is unchanged. The
Inca scout keeps the reserved `inca_chasqui_*` set instead of the infantry role clips. Evidence:
[`middle-horizon-units.webp`](../media/middle-horizon-units.webp) (Wari worker/soldier/ranged and Tiahuanaco
soldier), [`late-horizon-units.webp`](../media/late-horizon-units.webp) (Inca worker/soldier/ranged and Chanca
soldier) and [`chimu-inca-units.webp`](../media/chimu-inca-units.webp) (Inca worker/soldier/ranged and Chimú soldier; UI hidden).

Comparable evidence (same mission `m1_caral`, 1600x900, UI hidden):
[`caral-worker-final-before-after.webp`](../media/caral-worker-final-before-after.webp) (procedural worker →
finished rig, fixed front close-up) and
[`caral-worker-final-rts-before-after.webp`](../media/caral-worker-final-rts-before-after.webp) (RTS camera).
[`caral-worker-tasks-before-after.webp`](../media/caral-worker-tasks-before-after.webp) shows the order-driven
idle, walk, gather, build and carry poses from the same mission.
[`caral-worker-attack.webp`](../media/caral-worker-attack.webp) and
[`caral-worker-attack-rts.webp`](../media/caral-worker-attack-rts.webp) show the worker's `TreeChopping_Loop`
tool strike against a building from close and RTS cameras. [`caral-scout-genders.webp`](../media/caral-scout-genders.webp) shows the
Caral Explorador in both genders and [`caral-scout-rts.webp`](../media/caral-scout-rts.webp) places it at RTS zoom;
[`caral-skin-before-after.webp`](../media/caral-skin-before-after.webp) shows the shared darker skin palette on a
procedural humanoid. [`caral-worker-genders-before-after.webp`](../media/caral-worker-genders-before-after.webp)
and [`procedural-genders-before-after.webp`](../media/procedural-genders-before-after.webp) show the before/after
gender mix for the rigged and procedural units. In the before/after images the left half is before and the right half after.

## Caral visual pilot

Issue #110 makes the Caral mission (`m1_caral`, Arcaico Tardío, `CivId.CARAL`) read as one
coherent RTS scene. The work is **visual only**: it adds no entities, obstacles, evaluations or
didactic pauses, and the simulation/plan is untouched. Two layers changed:

- **Caral-specific.** `buildCaralLandmark` was rebuilt as a broad stepped platform (plastered
  faces, stone base bands, a central stair and a summit temple with a thatch gable and a low
  parapet) beside a **sunken circular plaza** with a stone ring, a central altar and upright
  stones. `SettlementDressing` (`src/model/defs/settlementDressing.ts`,
  `src/rendering/SettlementDressing.ts`) dresses the starting base with a deterministic set of
  household props: stone hearths, fish drying racks, baskets/shicras, gourds, cotton bundles,
  benches and reed windbreaks. They ship as Blender kit pieces (`scripts/blender/build_caral_props_kit.py`)
  and are baked per base into one mesh per shared material and LOD. The planner keeps them outside the
  rendered walls and outside the settlement centre's plinth (the Caral Plaza Mayor; Chavín's centre is
  smaller, so the value is conservative), leaves no dressing prop inside the courtyard (the Mayor keeps
  its own built dais), and separates them by the sum of their radii plus 0.1 m; see
  `propClearance`/`propSeparation` in `settlementDressing.ts`. The landmark spawn now requires a
  broad, gentle footprint so the complex no longer clips through cliffs (`Game.spawnLandmark`).
- **Shared builders (affect every region).** The Andean thatch gable was fixed (it used to render
  as a crossed X) and given a deeper eave and a ridge bundle; adobe walls gained a stone base
  band, a plaster cornice, a framed door, a step and a small storage annex; settlement fields now
  carry green young-crop rows (`SettlementOverlay.cropGeometry`) and the cultural landscape
  drapes flat plazas/fields over the relief instead of floating. Trees are smaller and use a
  drier olive canopy; mine rocks use the fieldstone material instead of a coal-dark one. Stone
  nodes render as fieldstone quarries; the stable `well` kind id is kept for saves.
- **Player base.** The starting Plaza Mayor and houses use the same compound language as the
  documented residential units: low stone-footed walls, cream plaster, painted bands, patios,
  hearths and stores, with low thatch roofs over the enclosed rooms and an open central patio
  instead of a generic gabled hut. Their walls are raised to read at unit scale for RTS clarity while keeping the authored
  site's compact footprints.
  These are game-side abstractions, not new structures added to the authored site.

Historical grounding: the stepped platforms, sunken circular plazas, upright stones, thatch,
cotton, gourds and fishing come from [`docs/historia/civilizaciones/caral.md`](../historia/civilizaciones/caral.md)
and [`docs/historia/arquitectura.md`](../historia/arquitectura.md). Caral has **no pottery**, so
the set uses gourds/baskets instead; the exact prop arrangement and the plaza's altar are an
**abstraction**, not a reconstruction.

Comparable evidence (same mission `m1_caral`, seed 3000, 1600x900, UI hidden):
[`caral-scene-before-after.webp`](../media/caral-scene-before-after.webp) (close base),
[`caral-scene-rts-before-after.webp`](../media/caral-scene-rts-before-after.webp) (RTS base) and
[`caral-landmark-before-after.webp`](../media/caral-landmark-before-after.webp) (landmark close).
Each left half is before, the right half after. The dressing merges into one mesh per base and
the crop rows into one more, so the pilot adds two draw calls per settlement; the landmark stays a
single cached model. Remaining work before applying the style to other campaigns: denser regional
vegetation and a shared palette pass over the other eight dossiers. The worker's CC0 body now carries
project-authored cotton garments (a documented abstraction); the llama and vicuña are now project-authored too,
while the other fauna keep the procedural bodies.

### Culture household sets

The dressing planner carries a household set per culture (`SettlementDressingProfile`), built from the same
prop kinds, plus the shared loom and the camp supply crate and barrel. The coast keeps the fish drying rack: **Moche**, **Chimú** (canal
irrigation, caballitos de totora) and **Paracas** (desert-coast fishing, valley agriculture, textiles) mix racks,
gourds, baskets and cotton. The highlands drop the rack: **Wari** (state workshops, textiles) and the **Inca**
(qollqa, textiles) keep cotton; **Chanca** (a central-south highland confederation whose dossier documents
organisation and war, not a household economy), **Recuay** (Callejón de Huaylas camelids and agriculture) and
**Tiahuanaco** (altiplano waru-waru agriculture and camelids) use baskets, gourds, benches and windbreaks only.
`cotton` is ginned fibre on a mat, so it appears only where cotton use or weaving is documented. Each set multiplies a
material tint over the shared kit pieces — warm sand on the coast, cool grey-green or blue in the highlands,
violet-grey on the altiplano, deeper ochre for the Inca — so the same baskets read as different cultures without
a second prop kit; the tint is presentation-only, not a material claim. Caral and Chavín keep their reviewed
colour (white). The loom (`telar`) is the one prop with its own geometry: it sits in the sets whose culture
dossier documents textiles/weaving — **Paracas** (funerary textiles), **Wari** (state workshops and textiles)
and the **Inca** (the Cusco 1536 and Vilcabamba 1572 households keep the loom) — on the same four-post frame
the Tambotoco yard draws (`src/rendering/aylluKit.ts`), with a dyed panel and warp threads. The frame is a
legible abstraction: a true backstrap loom is waist-tensioned and a ground loom is staked horizontally, so the
model is a frame shorthand, not a reconstruction. It is not placed at Caral (outside the Andean loom's
Early-Horizon window), Chavín, Moche, Chimú, Chanca, Recuay or Tiahuanaco, whose dossiers do not document
household weaving (the garment motifs in `atuendos.md` are not a household-loom claim). **Nazca** has a
documented textile tradition but no authored set yet; the loom should join it when that set exists. The sets
cover Caral, Chavín, Moche, Wari, the Inca (including the Cusco 1536 and Vilcabamba 1572 households), Chimú,
Chanca, Paracas, Recuay and Tiahuanaco; this adds the loom item P2-4 listed for the shared kit (`m_tambotoco`
already drew a procedural one).

### Post-1532 camps

The same kit dresses the bases of the later campaigns, with two pieces that belong to them: a supply crate
(`crate`, corner posts, plank sides and a nailed lid) and a coopered barrel (`barrel`, bulging staves, two hoops
and the lid). `tupac_amaru.md` documents the provisioning gathered for the 1780 campaign, and `lima.md`,
`independencia.md` and `real_felipe.md` document camps; no source describes a campaign crate or barrel, so both
are **assumed** forms, and the barrel's hoops reuse the cane band tinted dark because the shared palette has no
metal. Four mixes:

- **`colonial`** — the Spanish and royalist bases (`HUESTE_INDIANA`, `REALISTAS`): a supply patio with crates and
  barrels doubled around the cookfire, warm tint.
- **`republican`** — the patriot, republican and Chilean bases (`PATRIOTAS`, `REPUBLIC`, `CHILE`): the same supply
  pieces on a colder palette.
- **`rebel`** — the 1780 rebellion: crates and barrels around the highland household pieces, because that is the
  one campaign whose dossier documents the provisioning.
- **`camp`** — an Inca army on the march (the northern war, the civil war): hearth, baskets, gourds, benches and windbreaks, no loom, no cotton and
  no supply pieces, because the dossier documents a camp on the march and not its stores.

The mission id selects the last two, so Cusco 1536 and Vilcabamba 1572 keep the Inca household: their dossiers
keep the loom and quipu technology (`cusco_1536.md`, `vilcabamba.md`). The Inca household's cotton is the fibre of the uncu
(`atuendos.md`), not a claim that cotton grew at Cusco; the ginned-cotton prop is a store, like the baskets.

This closes the colonial/republican gap P2-4 left open. Still bare: the seven pre-contact cultures without an
authored set (Cupisnique, Nazca, Chincha, Collas Lupaca, Huanca, Killke and the Ayllus). They only appear in
skirmish, except Killke and the Ayllus, which appear in `m_tambotoco`; that mission starts with no player base
and its enemy seat stays bare.
Sources:
[`moche.md`](../historia/civilizaciones/moche.md), [`wari.md`](../historia/civilizaciones/wari.md),
[`inca.md`](../historia/civilizaciones/inca.md), [`chimu.md`](../historia/civilizaciones/chimu.md),
[`chanca.md`](../historia/civilizaciones/chanca.md), [`paracas.md`](../historia/civilizaciones/paracas.md),
[`recuay.md`](../historia/civilizaciones/recuay.md),
[`tiahuanaco.md`](../historia/civilizaciones/tiahuanaco.md), [`tecnologias.md`](../historia/tecnologias.md)
(the Andean loom's historical window) and [`atuendos.md`](../historia/atuendos.md) (Andean textiles). The camps
cite [`tupac_amaru.md`](../historia/campanas/tupac_amaru.md),
[`lima.md`](../historia/campanas/lima.md), [`independencia.md`](../historia/campanas/independencia.md),
[`real_felipe.md`](../historia/campanas/real_felipe.md). The fish
rack, the loom frame, the crate and every other prop's arrangement come from the audit's remedy for P2-4 (reuse
the Caral set), not from an excavated household inventory: the mix and the frames are presentation abstractions.

Evidence: [`dressing-cultures.webp`](../media/dressing-cultures.webp) (the five bases, labelled, 1920×720) and
[`dressing-cultures-chimu-before-after.webp`](../media/dressing-cultures-chimu-before-after.webp) (Chimú with
the props hidden and shown, 1280×360), reproduced with
`yarn capture:dressing --out=docs/media/dressing-cultures` (skirmish bases per culture, seed 777, UI hidden).
The capture frames the player's seat of each culture; the AI bases of m2–m4 use the same
`dressingProfileFor` profile through `StartBaseBuilder` and are not separately captured. The loom sheet
[`dressing-loom.webp`](../media/dressing-loom.webp) (Paracas, Wari and Inca close-ups, 1920×540) is reproduced
with `yarn capture:loom --out=docs/media/dressing-loom`. The camp sheet
[`dressing-colonial.webp`](../media/dressing-colonial.webp) (Spanish patio, republican camp and the 1780 rebel
camp, 1280×720 with a legend cell) and
[`dressing-colonial-before-after.webp`](../media/dressing-colonial-before-after.webp) (the Spanish
patio with the props hidden and shown) are reproduced with
`yarn capture:colonial --out=docs/media/dressing-colonial`; the frames raise the sun to midday so the supply
pieces read, but the 1780 terrain keeps its authored dusk tint, so that tile stays darker than the other two. The earlier Moche pair
[`moche-dressing-before.webp`](../media/moche-dressing-before.webp) /
[`moche-dressing-after.webp`](../media/moche-dressing-after.webp) stays as the pilot capture.

## Chavín visual pilot

Issue #119 tests the standard on a second campaign before extending it to the rest. **`m2_chavin`** (Early
Horizon, Callejón de Conchucos, 3180 masl) is the contrast case: highland valley, carved stone and a
pilgrimage/oracle centre instead of Caral's coastal desert, plastered platforms and household economy.

- **Landmark (`chavin_temple`).** Rebuilt as a U-shaped stepped stone platform around an open court, with a
  central stair, a sunken circular plaza with upright stones and a cross-shaped drainage channel, and protruding
  tenon heads (`cabezas clavas`). The **Lanzón** is an interior monolith embedded in the Galería del Lanzón; the
  model only hints at it through a deep doorway and granite lintel, never as a free-standing court monument. The
  plaza, stone heads and interior gallery are documented in
  [`docs/historia/arquitectura.md`](../historia/arquitectura.md) and Rick et al. (1998); the exact plan,
  proportions, carving and visibility are a **plausible abstraction**, not a reconstruction.
- **Base.** Chavín uses the carved cut-stone architecture profile with flat stone roofs, plus a deterministic
  dressing set: carved stelae, stone heads, offering altars with spondylus/obsidian and dressed megalith blocks.
  These are presentation-only props (no obstacles/entities) and follow the feline iconography and long-distance
  exchange recorded in [`chavin.md`](../historia/civilizaciones/chavin.md).
- **Palette.** Grey/ochre ashlar, granite highlights, a pink spondylus accent and olive highland vegetation;
  the noon atmosphere keeps the stone readable instead of washing it out.

Comparable evidence (same `?civ=chavin&period=1&seed=777`, 1600x900, UI hidden):
[`chavin-scene-before-after.webp`](../media/chavin-scene-before-after.webp) (base close),
[`chavin-scene-rts-before-after.webp`](../media/chavin-scene-rts-before-after.webp) (base RTS),
[`chavin-landmark-close-before-after.webp`](../media/chavin-landmark-close-before-after.webp) (landmark close)
and [`chavin-landmark-before-after.webp`](../media/chavin-landmark-before-after.webp) (landmark RTS). In each
pair the left half is before, the right half after. The floating landscape planks visible at some edges are
pre-existing terrain-overlay geometry, not produced by this pilot.

### Reusable art-direction rules

- **Scale.** Capture at the real RTS camera (min zoom 28) and at 1600x900; landmarks must read at 28–32 and keep
  a 12–20 unit footprint. Props below ~0.4 units disappear at RTS zoom.
- **Silhouette first.** One civic motif per civilization (plaza, tenon heads, ramp, citadel, ushnu…), applied to
  the centre and the landmark, not only to a recolour. Verify it in a base close and a base RTS capture.
- **Materials.** Use the architecture profile (wall + roof + ornament) instead of per-building overrides. Check
  the diffuse luminance before using a texture on a large mass; very dark maps swallow the silhouette.
- **Palette.** Three or four dominant colours plus one ritual accent (textile, shell, metal). Keep the terrain
  and vegetation regional; atmosphere must not flatten the stone.
- **Detail density.** Landmark: three to five legible masses. Base: two to four props per dwelling plus one
  civic cluster. Never use a single isolated structure as the only evidence.
- **History.** Cite the dossier/source, mark uncertain forms as abstractions, and do not invent rulers, battles,
  weapons, animals or technologies.

## Scenario set-pieces

A campaign scenario may author a **source-backed set-piece** instead of relying
only on the regional scatter. The first is the Sacred City of Caral in
`m1_caral` now uses the exact Ciudades Sagradas sacred-site GLB; the older
`src/model/defs/setpieces.ts` / `src/rendering/SacredCity.ts` composition is
retained only as legacy/showcase code. The exact site preserves the Great
Pyramid, Plaza Mayor with red rings, Anfiteatro and source residential
compounds. See
[`caral-sacred-city.md`](./caral-sacred-city.md) for the source table and the
deliberate abstractions. Set-pieces never add defensive walls, invented
structures or anachronistic materials.

## Non-goals

- No sci-fi, firearms, horses, vehicles or engines before 1532
  ([`AGENTS.md`](../../AGENTS.md)).
- No invented structures, names or urban layouts: where the record is silent, the
  asset is documented as `plausible` or `abstraction`
  (`src/model/defs/landmarks.ts`).
- No new asset farms: prefer procedural variation and shared components over
  one-off models. Rigged glTF assets are shared/cached and adopted only when
  they visibly beat the procedural look; the first one is the Caral worker,
  a CC0 body with project-authored cotton garments documented as an abstraction.

## See also

- [`art-direction.md`](./art-direction.md) — the stylized-realism quality target, palette, budgets and
  quality gate, with Tambotoco as the reference scene.
- [`tambotoco-art-pilot.md`](./tambotoco-art-pilot.md) — the current pilot audit, reference scene, asset
  inventory and staged plan.
- [`caral-sacred-city.md`](./caral-sacred-city.md) — the source-backed Caral
  scenario set-piece (Upper/Lower halves, six pyramids, river valley).
- [`cultural-landscape.md`](./cultural-landscape.md) — design proposal for a
  cultural-landscape layer (roads, canals, fields, plazas).
- [`settlement-generator.md`](./settlement-generator.md) — design proposal for a
  terrain-aware settlement layout generator.
- [`prp-status.md`](./prp-status.md) — the PRP Definition of Done checklist and the
  building audit.
