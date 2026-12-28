# Development notes

Deep reference for working on Edades del Perú: subsystem details, hard-won code
traps and the debug harness. For the short orientation see [`AGENTS.md`](../AGENTS.md);
for player-facing docs see [`README.md`](../README.md); for art direction see
[`docs/design/visual-language.md`](./design/visual-language.md); for the PRP
Definition of Done and the building audit see
[`docs/design/prp-status.md`](./design/prp-status.md); for UI copy see
[`docs/design/i18n.md`](./design/i18n.md).

## Architecture

- Entry: `index.html` -> `src/main.ts` (loading shell) -> `src/boot.ts` -> `src/core/Game.ts` (facade over input/selection/world/runtime controllers wiring render, entities, AI/pathfinding/fog,
  campaign, HUD and audio).
- **Temporal model**: `Era` (0-5) is the internal **tech level** (stats/models); `HistoricalPeriod` (0-9, in
  `src/model/defs/periods.ts`) is the **historical period** of the match. Matches are **locked by period** (no
  anachronistic modernization): `settings.period` fixes `startingEra` and disables era advancement (HUD and AI).
- Data is driven by defs in `src/model/defs/{periods,eras,civs,units,buildings,techs}.ts`; models are generated
  procedurally in `src/model/ProceduralModel.ts`. A local glTF/GLB pipeline can override a unit's presentation
  (see **Rigged 3D models** below); the procedural model remains the fallback during the progressive migration.
- **PBR terrain textures (CC0 + Caral remaster)**: `src/assets/textures/terrain/{slot}_{albedo|surface}.webp`
  (base slots `grass/dirt/sand/rock/snow`; regional `puna_grass/coastal_gravel/jungle_floor`; Caral
  `caral_grass`). `_albedo` is RGB + AO alpha; `_surface` is normal.xy + roughness + height. Loaded by
  `src/rendering/Biomes.ts` via `import.meta.glob` and consumed by the terrain shader. The regional slots are
  selected by `HistoricalMapProfile.groundPbr`. Regenerate/verify with `yarn art:textures --terrain`
  (downloads 1k Poly Haven sources, verifies `scripts/terrain-textures.json` hashes, packs WebP and checks the
  budget); the shader **falls back to the procedural material** when a slot is missing (offline). Before/after
  evidence: `docs/media/terrain-textures-before-after.webp` (costa, Andes, altiplano, selva, Caral; left
  `main`, right packed textures). See `PROVENANCE.md`.
- **PBR material textures (AI-generated)**: `src/assets/textures/materials/{mat}_{diffuse|normal|roughness}.webp`
  (material/building/textile slots — `wall_*`, `roof_*`, `textile_*`, `wood`, `tile`, `ground_*`,
  `terrace_face`, `corral_brush`, `bark` — loaded by `src/model/ProceduralModel.ts`/`Biomes.ts`, see below),
  consumed by `src/rendering/Biomes.ts` via `import.meta.glob`. Generated with `scripts/gen_textures.py`
  (Cloudflare Workers AI: `@cf/black-forest-labs/flux-2-dev`, multipart inputs; credentials in
  `scripts/.cloudflare.json`, gitignored) + `scripts/post_textures.py` (tiling/normal/roughness). Prompts in
  `scripts/prompts_textures.json` (sections `materials`/`buildings`/`textiles`/`landscape`); andean textile slots
  may use public-domain museum images as FLUX.2 multi-reference inputs (`scripts/refs.json` → `scripts/_refs/`,
  gitignored; all of it is optional — the AI layer only overrides the procedural look when the webp exists).
- **Blender render assets (optional)**: campaign/educational art lives in
  `public/media/generated/{campaigns,education,tours}/` and is **not bundled** into the JS. The editable Blender
  sources live in `art-src/blender` (`.blend`/`.xcf` in Git LFS); the repo also stores the source manifest
  (`art-src/blender/caral/renders.json`), the asset table and source hashes in
  `art-src/blender/caral/README.md`. `yarn art:blender` verifies each PNG hash, converts it to budgeted WebP with
  `sharp`, writes `src/art/manifest.json` + `public/media/generated/PROVENANCE.md`, and validates the result.
  Blender 5.2.2 and GIMP 3.2.6 are driven locally through `mcp-for-blender` (port 9876, safe mode) and
  `gimp3-mcp` (port 9877); see [`design/authoring-tools.md`](design/authoring-tools.md). GIMP is for 2D
  textures, render retouching and UI art; the reproducible batch path remains `scripts/gen_textures.py` +
  `scripts/post_textures.py`.
  The manifest records scene, source render/hash, camera, confidence, licence and review status. The game shows
  only `reviewed: true` renders by default (`?art=all` previews drafts). Blender is **not** a CI dependency and the
  ingestion never calls an AI provider. See [`docs/design/blender-art.md`](design/blender-art.md).
- **Caral city GLB showcase**: `src/assets/cities/caral_city_lod0.glb` / `lod1.glb` are the game-ready
  Blender exports (18,120/6,194 tris, 10 draw calls, Y-up, ground pivot, +Z stair). `src/rendering/StaticModel.ts`
  loads static glTF without animation clips, and `?city=caral` mounts a standalone showcase with shadows,
  orbit controls, LOD0/LOD1 and `window.__cityDemo`. The full-city GLB is **not** used by a campaign
  mission. `m1_caral` instead loads the exact Ciudades Sagradas sacred-site GLB
  (`src/assets/sites/caral/caral_site_lod0.glb` and `caral_site_lod1.glb`) through `siteModels.ts`, with Draco/WebP, the game
  heightfield and invisible heritage proxies. See
  [`docs/design/caral-sacred-city.md`](design/caral-sacred-city.md).
- **Caral modular scenery**: `src/assets/scenery/caral/caral_pyramid_mayor_lod0.glb` /
  `lod1.glb` (Pyramid Mayor + Plaza Central; 6,044/2,408 tris, 7 draw calls, footprint 13.9 × 15.5),
  five Upper-Half pyramid modules (`central`, `quarry`, `lesser`, `gallery`, `huanca`; 792–924 LOD0
  tris each) and `caral_anfiteatro_lod0.glb` / `lod1.glb` (Templo Anfiteatro + Altar + Banqueta;
  3,520/1,403 tris, 7 draw calls, footprint 19.7 × 7.2). All are rebuilt by
  `scripts/blender/build_caral_scenery.py --asset=…` from `caral_rts_kit.blend`; the script excludes
  market stalls and terrain. `?scenery=caral` and `?scenery=caral-anfiteatro` mount the showcases
  (`window.__sceneryDemo`). These modular pieces are showcase-only now; `m1_caral` uses the exact
  sacred-site GLB instead. The builder strips the unsupported procedural Base Color link from
  `MAT-Sand_Desert` so the GLB exports its `baseColorFactor`. See `docs/design/blender-art.md`.
- **Caral heritage inspector**: `src/model/defs/heritage.ts` is the source of truth for the seven modular
  structures and the communal canal (sector, role, summary, confidence, sources, optional operation).
  `Game.pickHeritage` raycasts the authored site and canal, `Game.getSelectedHeritage` drives the HUD
  panel, and `Game.visitHeritage` records the optional visit; all six Upper-Half visits complete the optional
  `obj_complejos` bonus. The canal card exposes the gate operation, which raises the authored irrigation yield
  along Caral's canal trace (nearby chacras) and completes `obj_riego`. The cards are educational overlays, not construction
  mechanics. The player-owned Chacra and communal-store panels use the mission-scoped cards in
  `src/model/defs/buildingCards.ts` to state that both names are gameplay abstractions. The Plaza
  Central card exposes `startAssembly()` once `obj_complejo` is complete, which activates the hidden
  optional `obj_asamblea` hold; a worker must remain in the plaza for 20 seconds.
- **Authored preinca sites**: `m1_caral` and `m2_chavin` load their own GLB through
  `src/rendering/siteModels.ts`; `m3_moche_recuay` draws its site from the Moche architecture kit
  (`mocheCity.ts`, 1 m grid, blockers from the layout, a walked south-west approach and a canal gate)
  on a 320 m map (the 256 m composition stretches ×1.25). The site is a project-owned reconstruction; the
  pre-kit master stays in `art-src/blender/moche/` and the retired GLB is a fallback. The huacas are built
  by Depósito-fed work turns (`raisesPhase`, `Game.workCity.setRising`): the Luna's fill and its Templo
  Nuevo east of the old one, the Sol's bodies and summit, and the frieze renovation. The exchange is a
  caravan `hold` at `moche_nucleo_urbano` gated on the ceramic, textile, ceremony, metallurgy and plaza
  objectives, not a silver hand-over. Workshop and exchange plots are `reservedPlots` admitted through
  the site keepout by `reservedPlotAt` (`src/campaign/types.ts`). See
  `docs/design/moche-chimu-sites.md` and `docs/design/moche-model-mission.md`.
- **Wari network**: `m4_wari` draws its site from the Wari kit (`wariChancaCity.ts`) and uses the `network`
  objective (`ObjectiveDef.nodes`) to require a completed `Mercado` at each frontier node.
  `MissionLayout.roads` draws terrain-following, visual-only ribbons with `SettlementOverlay`
  (`Game.spawnMissionRoads`). The frontier hold is gated by the network; there is no active enemy. The
  pre-kit master stays in `art-src/blender/wari/`. See `docs/design/wari-chanca-sites.md`.
- **Mission canals**: `MissionLayout.canal` (`src/campaign/types.ts`) gives a normalized canal site and, optionally, an authored `path`; `Game.spawnCanal` builds relief-following ribbons (`src/rendering/canal.ts`) when the path exists (m1, m3, m4), or the legacy straight box for m6. `MissionPoint.ref: 'canal'` resolves the site for a `reach` objective; `canalIrrigationAt` measures the farm bonus along the trace and `Game.canPlace`/`isReserved` keep buildings and props off the channel. m1's closed communal gate raises `farmYieldAt` along the trace; m6 uses the canal as the Chan Chan surrender target. The canal has no pathfinding obstacle. A mission can add `branches` (secondary acequias with their own sluice gates, toggled from the canal card and targeted by `canal_open` objectives with `branch`) and a `capacity` in plot equivalents: once the connected farms need more water, every one shares it (`RuntimeController.canalShare`), so sowing more fields lowers all their irrigation. A `canal_open`/`canal_closed` goal with a `pos` also needs a player unit in that ring (`Mission.needsGateCrew`): `Game.canalGateState`/`branchGateState` report each gate as locked or crew-blocked, so the card disables the button (with the canal's or branch's `lockedHint`) instead of toggling silently, and the goal's ping follows its own `pos`. The main gate and each branch are saved (`canalOpen`, `canalBranches`); the demand is derived and recomputed, never saved. See `tests/canal.test.ts`, `tests/moche-water.test.ts`, `tests/e2e/campaign.spec.ts` and `tests/e2e/caral-city.spec.ts`.
- **Building/unit materials are AI-overridable**: `mat()` (`ProceduralModel.ts`) maps a `TexKind` to an
  AI-generated material via `TEX_GEN` (e.g. `adobe → wall_adobe`, `brick → wall_brick`, `roof → tile`,
  `thatch → roof_thatch`, `textile_inca → textile_inca`); the architecture profile (`archProfileFor`) picks the
  wall/roof/foundation `TexKind` (`andeanTex`/`facadeTex`/`foundationTex`) and `getAttire` picks the per-civ
  uncu textile (`CIV_TEXTILE`). Any `TexKind` absent from `TEX_GEN` (e.g. `stone`) stays procedural; every new
  `TexKind` needs a `TEX_DEFAULTS` entry and a `MaterialTex` fallback (`src/rendering/Textures.ts`).
- **Coetaneous civilizations**: `civs.ts` gives each civ `periods` and `geography`; `civsForPeriod(period)`
  filters valid rivals.
- **Civilization bonuses are real modifiers**: `CivDef.effects` (`CivEffects`) is seeded into `PlayerState.bonus`
  at match start and flows through the same paths as techs (`Game.applyPlayerBonuses`, `training`, `population`).
  `bonuses` is the player-facing text. Known simplification: effects apply globally (e.g. Moche's "infantry
  attack" is a general attack bonus), not per unit category, and a few flavor bullets with no mechanic yet
  (naval units, cheaper houses, building HP) are not modeled. Add effects for any new civ (tested in `defs.test.ts`).
- **Damage & armor (`src/game/combat.ts`)**: the attacker's `damageType` (`light`/`heavy`/`fortified`) selects the
  defender's armor — units use `lightArmor` vs `light` and `heavyArmor` vs `heavy`/`fortified`, and buildings use
  their single `armor` for every attack type — and the civilization/tech `armor` bonus then reduces the remainder
  as a fraction (`0.1` = -10%, capped at 80%). Damage never drops below 1. `computeDamage` is pure and unit-tested
  in `tests/combat.test.ts`; `Game.resolveDamage` calls it — melee passes `stats.damageType`, and projectile spawns
  carry it through `spawnProjectile` into `applyProjectileDamage`. The `Unit.armorMultiplier` field keeps its name
  and save shape but now stores `1 + reduction` (no `SAVE_VERSION` bump), so `saveTypes` is unchanged.
  **Height advantage (§7, abstraction)**: a unit attacking from higher ground deals more and uphill less — the
  pure `elevationDamageMultiplier(attackerY, targetY)` (±25% cap) is applied to the **final** damage in
  `Game.resolveDamage`, only when the attacker has a position (melee, and area projectiles use the impact
  ground position). Units only, not buildings. Class counters (`bonusVs` in `units.ts`) are another additive
  multiplier applied inside `computeDamage`; projectile spawns carry `attackerKind`/`bonusVs` so ranged damage
  uses the same table. The ±25% is a gameplay abstraction of the high-ground/visibility advantage, not a measured value.
- **Maps by geography**: `MapType = 'coast' | 'andes' | 'altiplano' | 'jungle'` (generated in `Terrain.generate`).
- **Historical world profiles (data layer)**: `src/model/defs/profiles.ts` defines `GeographicRegion` (finer than
  `MapType`) and `HistoricalMapProfile` (terrain+soil/climate+aridity/moisture/temperature/water/vegetation/
  resources/atmosphere/landmark), with `resolveMapProfile({ period, civ, mapType, region? })` and
  `resolveWorldProfile(...)` (map + architecture) and `profileForMapType`. `src/model/defs/architecture.ts`
  defines `HistoricalArchitectureProfile` (wall/roof/foundation/ornament) via `archProfileFor(civ, period)`,
  extending the existing `CivVisual`/`ArchStyle` layer (after 1532 the era governs the look, except the
  `colonial-andean` profile the Inca and valley ayllus keep; `usesAndeanArchitecture` is the single gate). `src/model/defs/landmarks.ts` holds the visual-only `LandmarkId` registry with sources
  and status (`documented`/`plausible`/`abstraction`); `landmarkForCiv(civ, period)` only applies inside the
  landmark's own period (no anachronistic landmark). The region drives the fine terrain identity; `mapType` is
  the coarse playable family (matches `regionDefaultMap(region)`). These are pure data + resolvers; the
  generator consumes them in later phases. Guarded by `tests/profiles.test.ts`.
- **Profile-driven generation (Phase 3)**: `Game.initWorld` resolves `resolveMapProfile({ period, civ, mapType })`
  once into `Game.mapProfile` and feeds it to `Terrain` (which now takes a `HistoricalMapProfile`, not a `MapType`
  string), `Water` (`profile.water.level`/`inland`), the resource spawner and the tree variants. The heightmap
  generation is pure and lives in `src/sim/heightField.ts`; `TerrainData` owns the grids while `Terrain` renders them (`generateHeightField(resolution, seed, profile)`,
  no THREE), so `tests/terrain.test.ts` pins determinism (same seed+profile → same map; different seed/profile →
  different map) without a DOM. Adding a region/profile does not touch the generator: only the data in
  `profiles.ts`. The region `atmosphere` is applied (Phase 9): `Game.applyAtmosphere` feeds `skyTint`/`fogDensity`
  to the sky, terrain and water as a distance-bounded aerial perspective and `sunWarmth` to the sun; `scene.fog`
  stays null (classic sharp look, buildings undimmed).
- **Authored heightmap encoding**: the generated `src/model/defs/*Heightmap.ts` fields store signed
  delta-varint base64 and decode through `src/model/defs/heightmapCodec.ts`; the values remain the previous
  16-bit quantized millimetres, bit for bit. Every `scripts/build_*_heightmap.py` calls
  `reencode_file` after writing, and `yarn art:heightmaps` re-runs the migration for a new file. The migration
  is idempotent and is pinned by `tests/heightmap-codec.test.ts`.
- **Mission-scoped heightfields**: a mission can override its authored site's heightfield with
  `MissionSite.heightField`; the site model, anchor and collision stay shared while the terrain geometry and its
  paint are mission-specific. Every override flattens a 15 m pad at the authored site anchor to `MissionSite.y`,
  so the shared model neither floats nor sinks, paints its own ground from that field's relief, and keeps the base
  `river` metadata where it applies (the Rímac in Lima 1821 and Miraflores). Applied to Quipaipan,
  Lima 1821, Miraflores, Callao, Tarapacá, Vilcabamba and Mantaro
  (`scripts/build_geographic_heightmaps.py`) and to Cusco 1536 on its native 320 m map
  (`scripts/build_cusco1536_heightmap.py`). `cusco_inca_site` has no field of its own: `m_cusco_1536` supplies
  one, which pays for the new data inside the `dist` budget (`m6b_guerra_civil` reuses the same model under
  `quipaipan_site`, with Quipaipan's field).
- **Site landmarks retired** (2026-11-25): the procedural `SiteLandmarks` composition and
  `MissionLayout.siteLandmarks` are gone. Every authored site draws its buildings from an architecture kit:
  Cusco, colonial, Republican (`republicCity.ts`), Independence (`independenceCity.ts`), Moche/Chimú
  (`mocheCity.ts`), Wari/Chanca/Vilcabamba (`wariChancaCity.ts`, whose domestic pieces build the
  refuge) and Tambotoco (`tambotocoCity.ts`, Killke/ayllu). `AuthoredSiteDef.hideModel` drops the bundled GLB;
  the retired GLBs stay in the registry. Guarded by `tests/site-landmarks.test.ts` and the per-kit tests.
- **Palettized ground**: the model-mission pattern wants painted ground at ~2 m per point, and a 128 x 128 RGBA
  grid is 64 KB, so per-mission grids store a 4-bit index per cell into a 16-entry palette
  (`src/model/defs/groundCodec.ts`) and decode to the RGBA weights `sampleAuthoredGround` expects. The palette
  entries stay normalized (sum 255) and the generator picks them from the field's own paint.
- **Post-processing & the cinematic look**: `src/rendering/PostFX.ts` chains Render → Bloom →
  chromatic aberration → vignette → `OutputPass` → **colour grading** → FXAA. `settings.cinematic` (default
  **on**, `src/core/Config.ts`) enables the whole set and `settings.quality` (`high|medium|low`) tunes
  bloom; both are in the Options panel. On a **software rasterizer** (SwiftShader/llvmpipe) the game starts in
  the safe _render_ profile (`cinematic` off, `quality` low, pixel ratio 1) without changing the saved player
  settings; `?cine=1` disables that fallback (and `?low=1` still wins). `src/core/QualityGovernor.ts` lowers the preset with hysteresis
  when FPS drops and restores it (never above the chosen preset), dropping the render scale only in severe
  cases; it only touches post-processing/pixel ratio, never the simulation. `settings.settingsVersion` migrates
  old stored settings (v<2) to the new cinematic-on default once, without clobbering a later explicit choice;
  `?low=1` forces the classic look.
- **Colour grading by period and biome**: `src/model/defs/grades.ts` holds `ColorGrade` and `PERIOD_GRADES`
  (one mood per `HistoricalPeriod`) plus `resolveColorGrade(period, profile)`, a **pure** blend of the period
  grade with the region's `climate.temperature`/`aridity`; `Game.initWorld` applies it to `PostFX.setColorGrade`
  and it toggles with the cinematic set. Guarded by `tests/grades.test.ts`.
- **Per-mission atmosphere**: `MissionDef.atmosphere` (optional `{ fogDensity?, skyTint?, sunWarmth? }`)
  overrides the region profile's `atmosphere` in `Game.applyAtmosphere` (e.g. the Chavín mist), independent of
  `MissionDef.timeOfDay` (the day/night hour, already per mission).
- **Death/collapse FX (visual only)**: `Unit.die()`/`Building.die()` keep the model in the scene; `Game` records
  a one-shot `deathFx` (units play a Death clip when the rig has one, otherwise freeze, and topple; buildings sink + tilt with dust/fire). Units keep
  a **corpse for 30 s** before cleanup; buildings collapse in ~1.1 s. Entities still leave `units`/`buildings`
  immediately, so AI/mission/save filters are unchanged. A building collapse also spawns **instanced debris
  chunks** (`src/rendering/Debris.ts`, fixed pool: gravity + spin + bounce). Damaged buildings use the shared
  `DAMAGE_THRESHOLDS` bands: scorched (tinted + black smoke) and critical (fire, lean, rubble).
- **Phased construction**: while `!constructionComplete`, `Building.update` grows the model out of the ground
  (`view.group.scale.y` eased by `buildRatio`); it is restored to 1 on completion. Visual only (the save already
  stores `constructionProgress`).
- **Ambient life (visual only)**: `src/model/defs/props.ts` (cacti, totora, rocks, shrubs) and
  `src/model/defs/wildlife.ts` (llama, alpaca, vicuña, condor, pelican) are **pure** planners over the region profile +
  seed. `src/rendering/Props.ts` instances the props; `src/rendering/Wildlife.ts` renders the fauna. The
  **llama, alpaca, vicuña, condor and pelican** use their project models (`llama`, `scripts/blender/build_llama.py`;
  `alpaca`, `scripts/blender/build_alpaca.py`; `vicuna`, `scripts/blender/build_vicuna.py`; `condor`,
  `scripts/blender/build_condor.py`; `pelican`, `scripts/blender/build_pelican.py`) with idle/walk/eat clips (both birds soar and flap); any asset-load failure
  keeps the cached procedural templates (`src/rendering/faunaModels.ts`) built from
  rounded/capsule shapes with **vertex-colour AO** and **articulated legs/wings** (shared geometry + one shared
  material; diagonal gait and wing flap). No entities, obstacles or save; regenerated deterministically on load,
  templates freed by `clearFaunaTemplates` in `Game.destroy`.
- **Hunt herds (presentation only)**: `ResourceNodeView` hunt nodes render a small `HuntHerd`
  (`src/rendering/HuntHerd.ts`) of walking animals instead of static boxes. The species follows the map biome:
  vicuña in `andes`/`altiplano`, deer on `coast`/`jungle` (`huntSpeciesFor` in `src/model/defs/wildlife.ts`;
  the hunt uses the project vicuña and deer with the procedural template as the instanced fallback). Its
  live/carcass state is derived from `amount / maxAmount` in `subtract` and `applySave`, so save/load and the
  resource simulation are unchanged. The herd has no entities, obstacles or collision; teardown releases the
  three rigs back to the model cache and disposes its per-herd materials.
- **Rigged 3D models (optional, glTF/GLB)**: `src/model/defs/modelAssets.ts` maps a unit kind to a registered
  asset id plus an optional presentation variant. The **shared humanoid rig** covers the Caral worker/scout, the
  Inca chasqui and Amauta, every pre-Hispanic Andean culture, the post-1532 infantry, workers and scouts, the m7
  Inca rebels (`rebelde_*`; the Inca of 1536 and 1572 keep the Andean `inca_*` rig) and the contemporary
  Republic humanoids; the **mounted cavalry** (`mounted_rig`,
  Viceroyalty/Republic `HUSSAR`/`CAVALRY`), the **siege/tank rig** (`siege_rig`, `ARTILLERY`/`MORTAR`/`TANK`) and
  the **vehicle rig** (`vehicle_rig`, contemporary `HUSSAR`/`ANTI_AIR`/`NUCLEAR` as motorcycle, AA and rocket
  truck) cover the vehicles.
  `modelAssetIdsForMatch` lists the models to preload during `boot()` for every participating civilization. Assets live in
  `src/assets/models/*.glb`, are resolved by `src/rendering/modelAssetRegistry.ts` (`import.meta.glob` with
  `?url`, hashed by Vite) and loaded by `src/rendering/ModelAssets.ts` with `GLTFLoader`. The shared
  scene/geometry/material/texture cache is cloned per entity through `SkeletonUtils.clone` in
  `src/rendering/RigInstance.ts`; **each instance owns its skeleton and `AnimationMixer`**, never its
  geometry/materials. `Unit` uses the rig only for presentation, maps
  `idle|walk|walk_carry|run|gather|build|attack` from its real order/movement state through the tested
  `rigClipStateFor` and ignores root motion, so navigation, saves,
  replay and determinism are untouched (the existing death topple still renders dead units). `acquireRig` is
  synchronous: the asset must be preloaded or the unit keeps its procedural model (with a `[models] … fallback`
  warning). Teardown runs the `Game.onDestroy` hooks (e.g. the rig demo), disposes every rig (`RigInstance.dispose`)
  and only then calls `clearModelAssets()`, which owns the glTF resources and defers disposal of any asset that
  still has a live rig. Clip names are data in `modelAssetRegistry.ts`; a new model needs a `.glb`, a
  `ModelAssetId`, a registry entry and (when it should be used) a mapping in `unitModelAsset`. The **Caral worker
  asset** (`human_base.glb`, #116) is built by `scripts/build_human_base.mjs` from pinned CC0
  body/hair/clips plus project-authored cotton tunic/skirt/sash; `src/rendering/workerAttire.ts` only adds the
  headband, digging stick and carry bundle as rigid bone attachments. The carry bundle is tinted/shown by
  `RigInstance.setCarrying` from the unit's real carry state. The eyes (`shadowSkipMeshes` in the registry) skip
  the shadow pass to stay inside the worker budget; see
  [`docs/development/performance-audit.md`](development/performance-audit.md). `?rig=1` mounts a visual demo
  with two independent instances and exposes `window.__rigDemo`; `window.__modelAssets()` is always available as
  a diagnostics snapshot.
- **HUD identity & commander portraits (UI only)**: the HUD uses inline-SVG Andean motifs (chakana divider,
  stepped-fret top-bar band) with no image assets. `src/model/defs/commanders.ts` maps campaign speakers to
  stylized portrait medallions (`src/ui/Portrait.ts`: civilization palette + emblem + presentation headwear,
  beard and uniform cues; still not likenesses). `MissionDef.commanders` shows portrait cards in the
  briefing, `MissionDef.commanderNotes` marks a briefing-only commander (e.g. Buendía as the army's chief),
  and `Mission.triggerDialogue` resolves the `Nombre:` prefix to a portrait. `status: 'abstraction'` marks
  stylistic reconstructions; `fieldCommander: true` gives a tagged modern lead a battle marker without the
  Ayar hero attire.
- **Cinema intro (UI only)**: a mission opts into a letterboxed film with `MissionDef.introStyle: 'cinema'`
  (Tarapacá was the pilot; every released mission now uses it, and `CinematicPlayer` remains for the series
  intro and the campaign prologues). Each intro has three beats: an establishing still, the campaign map and
  a still of the player's command. The stills are 1920×1080 in-engine captures,
  `node scripts/capture_cinema.mjs --mission=<id> [--only=<shot>] [--gpu]`, with the shots in
  `scripts/cinema-shots/<campaign>.mjs`; ADR 0008 budgets them at ≤ 160 KB each. `src/ui/CinemaIntro.ts` plays the
  beats: full-bleed art with a slow motion, centred subtitles drawn with `textContent`, one advance per key
  (a focused button does not also fire), Escape to the briefing, a progress bar, a focus trap and reduced
  motion. A beat with `map` is drawn from the live terrain by `src/ui/cinemaMap.ts` (parchment height ramp,
  north-west shading, contours on slopes, columns along their authored entry points, dashed reinforcements, and labels placed by `layoutMapLabels` so none leaves the sheet or covers another);
  those canvases are painted once when the film opens, so a map beat does not open on black. The intro never
  plays headless, with `?intro=0` or with `?noloop=1`, and the mission clock stays paused behind it.
  Guarded by `tests/cinema-intro.test.ts` (every released mission, one map and two 1920×1080 stills under 160 KB, view crop, readable durations, escaped labels) and the `@smoke`
  `tests/e2e/cinema-intro.spec.ts` (one advance per key, the map beat, Escape to the briefing).
- **Objectives modal**: the goals (`#ed-objectives`) live in `#ed-objectives-modal`. It opens once when a mission
  starts, after the title card and the opening flight, and on demand with F9 (`objectives` in `src/core/hotkeys.ts`)
  or a click on `#ed-obj-tracker`, the compact line that stays in the right column with the goal in hand and any
  running clock. `RuntimeController.update` holds the simulation while it is open. `?intro=0`, `?noloop=1`,
  `?goals=0` and the trailer director skip the opening one. Guarded by `tests/e2e/objectives-modal.spec.ts`.
- **HUD right column** (issues 401–402): `#ed-obj-tracker`, `#ed-tutorial` (shown to the player as «Pistas») and `#ed-help` share one
  `#ed-right-column` flex stack whose bottom is the live command-bar height (`--ed-command-bar-h`), so the
  panels can never cover each other or reach the bar. In the modal, the objectives panel hugs its content and the
  active goals size to theirs, so they are never capped at a fraction of a shrunken list (issue 421); the
  archive, not the active list, is the flex item that yields. When even the active list does not fit, it
  scrolls with a thin thumb and a faded bottom edge (`is-scrollable`), and its height ends on a row
  boundary, so it never rests on half a line. Finished goals
  fold into one `<details>` line grouped by act
  («Finalizados (N) · Acto I ✔ 2/2»), and that `<details>` is the archive's scroll container (a nested flex
  scroller does not receive a height inside `details`). `refreshObjectives` only re-renders when the visible
  state/progress changes and restores the archive's open state and `scrollTop`. Campaigns start with the shortcuts folded (`help-collapsed`,
  the «?» button opens them); the tutorial is placed by the flex flow, not by JS measuring the panel. While any
  `.ed-overlay` is open, `:has()` hides the whole column so its sticky archive summary cannot paint over the
  veil; the overlay sits at `z-index: 70`, above every in-game HUD layer (issue 415). Guarded by
  `tests/e2e/hud-layout.spec.ts` for every mission at 1280×720 and for Caral at 1600×900 and 1920×1080,
  including a late mission with the archive folded and expanded, the shortcuts open, the Act IV pause menu,
  and the victory and defeat screens at 1280×720. The Act III frame of the issue is reproducible with
  `node scripts/shots_evidence.mjs --scene=hud-objectives-act3 --out=review/evidence/hud-objectives-act3`
  (1280×720, UI kept visible); convert its `hud.png` to WebP (quality 84) for
  `docs/media/caral-objectives-act3.webp`.
- **Water refraction**: `Water` renders the scene with its mesh hidden into a `WebGLRenderTarget`
  (`Game.renderWaterRefraction`) and the shader samples the seabed, offset by the wave normal and faded by the
  viewing angle (fresnel). It costs an extra scene pass, so it only runs with the cinematic set on and the
  applied quality ≠ `low`; the region `atmosphere` still supplies the aerial perspective. That pass was the
  largest single item in a late-view frame (~9.6 ms of 36.5 on the reference iGPU, `bench_scene.mjs
--no-refraction`), so the target is re-drawn every **second** frame (`RuntimeController.refractionFrame`)
  and the shader keeps the previous reflection in between; a half-resolution, wave-distorted sample one frame
  behind is invisible, and the frame gets the pass back (backlog B13). The cadence restarts whenever the pass is
  gated off or the refraction target is resized, so the first frame back is never blank.
- **Andenes (agricultural terracing)**: `profile.terrain.terraceChance` is no longer dead data — `carveTerraces`
  (`src/sim/heightField.ts`) pulls moderate slopes toward flat shelves (gated by a coherent noise mask so
  terraces form patchy zones) and writes a `terraceMap` strength (0..~0.55). `TerrainData` exposes it via
  `getTerrace(wx, wz)` and tints terraced ground as cultivated.
- **Farm yield from the terrain (§7 geography as mechanic)**: `Game.applyTerrainFarmYield` (called from every
  farm placement path: player, AI, scripts) scales a farm's `foodAmount` by
  `farmYieldMultiplier({ terrace, moisture, canal })` (`src/model/defs/farmYield.ts`, pure/unit-tested): the
  ground under the farm — andenes, fertile moist soil, and an irrigation canal within reach (`nearbyCanal`,
  `CANAL_REACH` = 2.5 units) — raise its yield (up to ×2.44 on generated terrain). This rewards placing farms in
  a fertile valley / beside a canal, and makes the carved canals matter. Pure and deterministic (no RNG), so
  replay/save safe (`foodAmount` is already in `stateHash` and `saveTypes`). Guarded by
  `tests/farm-yield.test.ts`; the terrace/canal maps it reads are pinned by `tests/terrain.test.ts`.
- **Architecture profile in the model (Phase 4)**: `BuildContext.arch` (`Game.makeBuildContext` →
  `archProfileFor(civ, era)`) drives `ProceduralModel`'s Andean builders (`wall`/`roof`/`foundation`/
  `ornament`/`monumentalTiers`) instead of `Builder.style` booleans; new modules are `andeanTerraceBase`,
  `andeanMegaliths` and `andeanTapestries`, and the colonial/republican builders pick their facade texture via
  `facadeTex`. `archProfileFor` is keyed by `(civ, era)` — the same key the model cache and `Builder.isAndean`
  use — so a debug `?era=N` or an era advance stays coherent. The mission constructor now also copies
  `mis.period` into `settings.period` (missions declare their historical period). Verified structurally by
  `tests/e2e/civ-visuals.spec.ts` and visually with `yarn shots:civs`.
- **Landmarks (visual only)**: `Game.mapProfile.landmark` (from `landmarkForCiv(civ, period)` — period-gated and
  region-gated: see `resolveMapProfile`) drives `Game.spawnLandmark()`, which builds a cached template via
  `buildLandmarkModel` (`ProceduralModel.ts`, keyed by `landmark|civ|era`) with the landmark's own
  civilization/era. **Caral, Chavín, Moche and Wari are the exceptions**: they are not placed through `spawnLandmark`;
  `Game` loads `layout.site` through the generic `AuthoredSiteDef` registry (`src/model/defs/sites.ts`),
  applies the per-site heightfield, transform, collision, FOW/shadows and heritage proxies. The other
  landmarks remain procedural. One landmark per civilization (19 total: Caral, Chavín, Cupisnique, Paracas,
  Moche, Nazca, Recuay, Wari, Tiahuanaco, Chimú, Chincha, Chanca, Collas/Lupaca, Huanca, Inca, colonial,
  Patriotas, República, Chile); sources/status in `src/model/defs/landmarks.ts`. Placement is deterministic
  (`RNG(mapSeed*131+11)` on a 0.3–0.42·size ring, skipping water/beach/steep cells and player bases/resources)
  and adds a plain `THREE.Group` named `landmark` to the scene (no entity, no pathfinding obstacle). Freed in
  `Game.destroy()`; static GLB resources are freed with `disposeStaticGltf`, the procedural fallback with
  `disposeModel`, and procedural templates by `clearModelCaches()`. The masonry surfaces reuse the civilization's
  wall material (`andeanTex` → `WALL_TEX`, so AI-generated `wall_*` when present), not a fixed stone; Chavín
  deliberately resolves to the lighter procedural stone map so its carved masses stay readable at RTS zoom.
  Verified by `tests/e2e/landmarks.spec.ts`.
- **Cultural landscape (visual only)**: `HistoricalMapProfile.culturalLandscape`
  (`src/model/defs/landscape.ts`) names the features each region carries (canal, field, road, path, terrace,
  wall, corral, plaza — coast irrigation vs Andean terracing vs altiplano corrals). `carveCanals`
  (`src/sim/heightField.ts`) cuts shallow irrigation ditches keeping the bed above the waterline (so they
  are not pathfinding walls or flooding sources) and writes a `canalMap`; `Terrain.getCanal` exposes it.
  `planCulturalLandscape` (`src/model/defs/landscapePlan.ts`) is a **pure** planner (no THREE, unit-tested in
  `tests/landscape.test.ts`) that places the features on buildable, flat land, scaled by `settlementShape`
  (roads/paths as ordered chains); `CulturalLandscape` (`src/rendering/CulturalLandscape.ts`) builds the chained
  features — and the canals, from `Terrain.getCanalPaths()` — as continuous terrain-following ribbons
  (`src/rendering/ribbon.ts`) and merges them per feature into a few meshes (a handful of draw calls);
  `Game.spawnCulturalLandscape()` adds the `landscape` group next to the landmark. Deterministic
  from `seed + profile` and visual only (no entities, no gameplay, not saved — regenerated on load); disposed in
  `Game.destroy()`. The landscape, the settlement overlays and the landmark dim with Fog of War through
  `applyFow` (`src/rendering/FowMaterial.ts`), which samples the same `FowTexture` in their materials (issue
  #70). Verified by `tests/e2e/landscape.spec.ts`.
- **Settlement layout (starting base)**: `Game.spawnStartBase` lays out the starting dwellings with
  `planSettlementSite` (`src/model/defs/settlementPlan.ts`), a **pure** planner (no THREE, unit-tested in
  `tests/settlement.test.ts`). It keeps a compact ring around the anchor, leaned toward the terrain-facing
  azimuth (`settlementShape`: riverside → water/moisture, hilltop → height), with dwellings kept apart (so the
  base cannot seal itself off), on buildable/dry/non-steep ground and on the anchor's side of any river (so the
  base is never cut off). The same plan also places the base's **fields** (most fertile reachable ground) and the
  **roads** to them; `SettlementOverlay` (`src/rendering/SettlementOverlay.ts`) draws the roads as ribbons and the
  fields as terrain-conforming grids (both follow the relief) and merges them into two
  meshes (visual only, no economy/obstacles). Deterministic from the base seed. Guarded by
  `tests/e2e/settlement.spec.ts`, `tests/e2e/ai.spec.ts` and `tests/e2e/skirmish-winnable.spec.ts` (which spawn/
  observe robustly rather than assuming the exact legacy ring).
- `src/campaign/defs/missions/<id>.ts` defines each historical mission and `src/campaign/defs/campaign.ts` lists them in campaign order; `src/campaign/Mission.ts` evaluates
  objectives/triggers. Each mission also declares an optional `region` (`MissionDef`), fed into
  `resolveMapProfile` so a scenario carries its own geography rather than the player's (e.g. m6 = the Inca on the
  Chimú `north_coast`). Objectives may be **bonus/optional** (`ObjectiveDef.optional`): they are evaluated and
  can be completed, but never gate victory nor cause defeat when failed. A mission with
  `outcome: 'retirada'` is not defeated by losing its camp (`Mission.checkBaseLost`): the required objectives
  — the line, the leaders, the escape — decide, because the historical outcome is a withdrawal. A `hold`
  objective keeps a player unit inside a radius for `time` seconds (m8 Junín/Ayacucho); `holdTimers` are saved. A `hold`
  may also `consume` a resource per second (Caral's construction turns pause when the communal store is empty),
  and new hidden objectives declare `afterPhase`/`requires` so a save written before they existed repairs
  itself on load. A work turn can name its product (`ObjectiveDef.yields: { good }`): `Mission.craftedGoods()`
  reads it back from the completed objective, so the good needs no save field and a restored save cannot
  duplicate it. A `deliver` with `goods` (Moche's exchange basket) is a hand-over of those goods, not of a
  resource: `Mission.recordGoodsDelivery` refuses it until every good exists and completes it once, and
  `MissionDef.goodNames` labels the basket in the HUD. A repeating trigger (`repeat` + `cooldown`) can be
  capped with `maxFires`; the count is
  saved (`fireCounts`, and an old save without it counts a fired trigger as one), so a reload does not restart
  the relief columns. Trigger ids must be unique within a mission: `fired` is keyed by id, so a repeated id
  marks both triggers fired when the first one runs (m_brena's rockfall silently disabled its Act III trigger);
  `tests/campaign.test.ts` enforces it. Trigger conditions never use `state: 'activate'`: it is true for a
  pending goal, so it fires at the mission start. The `requires` repair only runs when the trigger that activates the objective is already
  in `fired`; objectives that no trigger activates (optional card actions) and triggers still to fire are
  left for the normal evaluation. `ObjectiveDef.minUnits` makes a `hold` wait for a crew (Caral's Act IV departure
  needs three workers on its own beach marker, away from the fishing banks); `legacyPhases` restores the
  authored phase for saves written before it was persisted.
  Campaign fichas in [`docs/historia/fichas_campana.md`](./historia/fichas_campana.md), validated by
  `tests/campaign-profiles.test.ts`.
- **Campaign contract**: hidden objectives are omitted from the briefing until activated; `Mission.getObjectiveProgress`
  feeds live count/time meters to the objectives panel; active objective anchors are drawn as gold pips on the
  minimap. Trigger activations can opt into the “Nuevo objetivo” toast with `announce: true`; Caral uses this for
  its staged surplus/canal/tour reveals, while other missions keep silent activations. An `inspect` objective with
  `pos` also requires a player unit at the site. An untagged `reach` objective accepts any player unit. Victory lists
  optional achievements and offers the next mission. The Caral gold-master gates live in
  [`design/campaign-quality-bar.md`](design/campaign-quality-bar.md).
- **Educational layer**: `src/campaign/defs/educational.ts` (prologue + context/«¿Sabías que…?»/sources per mission,
  derived from `docs/historia/`), `src/campaign/Tutorial.ts` (step-by-step guided tutorial, only on missions with
  `tutorial: true` and gated by `settings.showHints`) and `src/ui/Codex.ts` (codex that bundles the real
  `docs/historia/**/*.md` via `import.meta.glob(..., { query: '?raw' })`). Each mission declares `period` to
  resolve dates/coetaneous civs.
- `src/game/Economy.ts` centralizes worker assignment (used by player and AI).
- **Campaign geography and closure**: m2–m9 declare an authored `layout` (a fixed `base` plus at least one
  named `terrain.river`/`terrain.flats`, a named `canal`, or a `decor` landmark). m1 uses
  `layout.site` for the exact Caral site plus its own heightfield and keep-out; m6 keeps the Chan Chan
  canal/compound and m9 the Arica port terrace/Chilean naval station as visual-only decor. m9 plays the
  documented fall of Arica in three acts (summons, bombardment, assault) on a 256 m painted transect with
  an in-engine intro and bench scenes. m7 plays Sangarará, the failed Cusco siege and the retreat on its own
  256 m painted transect with an in-engine intro and bench scenes. Every mission now has an educational `epilogue` shown on victory;
  `tests/campaign-layout.test.ts` and the campaign E2E guard the layout data and the victory overlay. A mission
  whose documented ending is a retreat or a resistance sets `MissionDef.outcome`, which switches the result
  heading and hides the kill tally (`src/ui/HUD.ts`).
- **Phased sites and named environmental events**: a mission's `layout.site.phase` selects the opening
  construction phase; `AuthoredSiteDef.phases` (`SitePhasePlan`) orders the phases and `heritageSince` says
  when each heritage card stands. Caral (`foundation → fill → finished → in_use`) and Chavín
  (`community → separate_mound → expansion → consolidation → plazas → black_white → apogee → support →
decline`) share the generic `standsAt` rule. `{ type: 'environment', event: 'drought' }` starts a named event from
  `src/core/environment.ts`; the event state (`Game.environment`) and `Game.sitePhase` round-trip through
  saves, and old saves fall back to reconstructing them from fired triggers.
- **Chronology of units**: `UnitArchetype.minPeriod` (`src/model/defs/units.ts`) is the earliest historical
  period a unit is plausible in (default Arcaico). `tests/history.test.ts` forbids any campaign — including
  scripted waves/reinforcements — from spawning a unit before its `minPeriod` (no firearms, horses, vehicles
  or engines before 1532). Normal production is gated by `unitAvailableInPeriod` plus the tech gate from
  `requiredTechsFor(kind, period)` (e.g. `cavalry` needs `shock_cavalry`; `RIFLEMAN` needs `bow_and_bolas`
  until the Late Horizon, `musketry` in the Viceroyalty and `rifle_drill` from Independence). A legacy
  `requiresTech` is the conservative fallback only when a direct/headless queue has no match period yet.
- **Ranged identity and legacy unit IDs**: `UnitKind.MUSKETEER` and `UnitKind.RIFLEMAN` are persisted IDs; do
  not rename them without migrating saves/replays. Their visible identity comes from `eraIdentity`
  (name, description, icon, ranged weapon) and `eraModel` in `units.ts`:
  `MUSKETEER` is Hondero (sling) → Arcabucero (arquebus) → Fusilero (rifle), while `RIFLEMAN` is Arquero
  (bow) → Mosquetero (musket) → Tirador de Élite (rifle). `unitDisplayName`/`unitDisplayIcon` require the
  unit's era, and `unitRangedWeapon` feeds the chronology tests (no gunpowder before 1532). The tech gate is
  period-aware (`requiresTechByPeriod`): m7 (1780) is late Viceroyalty, opens with a few captured
  Mosquetero/RIFLEMAN troops and trains militia, not the elite line.
- **Chronology/culture of techs**: `TechDef.minPeriod` / `maxPeriod` / `civs` (`src/model/defs/techs.ts`) is
  the historical window and optional civilization restriction of a technology. `techAvailable(tech, period, civ)`
  is enforced centrally in `Building.queueTech` (like the unit guard) plus the HUD research panel and the AI, so a
  tech never appears for the wrong civilization or period (e.g. Inca _chasquis_ are Inca-only and do not leak
  into the Republic, colonial _obrajes_ not before 1532). Windows are sourced in
  [`docs/historia/tecnologias.md`](./historia/tecnologias.md).
- **Unique units and technologies (#237)**: unique units are regular `UnitKind` entries with
  `category: 'unique'`, a `baseKind` (the model/class they reuse), `civs` (only that civilization may train
  them), `source` (a path under `docs/historia/`) and optional `minPeriod`/`maxPeriod`. `unitModelAsset`/`getUnitModel` delegate to `baseKind`,
  so no new rig is needed; `unitAvailableToCiv`/`unitTrainableInPeriod` gate the production cards, AI and
  production. Unique technologies use the existing `TechDef.civs` + `source`; `techAvailable` already filters
  them. `src/model/defs/unique.ts` exposes the per-civ lists used by the HUD civ panel and the Codex.
  `tests/unique.test.ts` checks that each source path exists, plus chronology, civ windows and rig resolution; the table and
  documented gaps are in [`docs/historia/unidades-unicas.md`](./historia/unidades-unicas.md).
- **AI (`src/game/AI.ts`)**: macromanagement (workers, build plan, tech, waves) plus `defendEconomy`
  (recalls idle military when an enemy nears any AI building/worker), `microCombat` retreat of badly wounded
  units and `explore` (idle scouts patrol toward the enemy base). It only uses the same systems as the player
  (`issueOrder`, `combatStance`) — **never a hidden resource/production bonus**. Difficulty is split in two:
  `DIFFICULTY_MULT` (Config) tunes the decision cadence (`reaction`) and attack frequency (`aggression`), and
  `src/game/aiProfiles.ts` decides _strategy_ — economy/army size, attack threshold, tech eagerness
  (`techReserve`; only `easy` holds back), retreat threshold, raiding and advanced military. A profile only
  invests in non-essential buildings (institute/factory/fortress) once it has its core army (`armyBase`), so a
  bigger economy becomes military strength instead of building sprawl. **Perception is LOS-limited**: the AI only
  knows enemies its units/buildings have line of sight to (`updatePerception`), remembering enemy units for
  `MEMORY_TTL` (12 s) after losing sight and discovered buildings permanently; `findEnemyCenter`, `findAttackTarget`,
  `focusTarget` and `findThreat` only consider known entities, and `explore` sweeps toward the mirror of the AI base
  through the map centre until it finds the enemy. It is no longer omniscient. (Local combat micro still reacts to
  enemies near a unit, exactly like the player's own units.) The army is trained to an era-based
  **mix** (`ARMY_MIX`) nudged to counter the enemy's composition (`armyWeights`). `Game.addAI(playerId, difficulty?, options?)`
  attaches an AI to any player, so `yarn sim [--difficulty=…] [--p1=…] [--player=scripted]` runs **AI-vs-AI**
  headless matches (seeds, winner, peak armies); `--difficulty`/`--p1` set each seat's profile (default
  `normal`) and `--player=scripted` runs the `ScriptedPlayer` bot as player 0 (the player-side difficulty
  benchmark), so a run measures one profile against another. Campaign missions pass `AIOptions`:
  `economy: false` skips workers/build/training/research/era, `attacks: false` leaves the offensive to
  authored waves, and `aggression` overrides the menu difficulty's cadence. The mission's
  `enemy.difficulty`/`enemy.aggression` are wired here; they are not read from the menu settings. The runner
  drives fixed 1/60 steps with `?noloop=1` (no real-time warm-up), so it is **deterministic per seed** and
  usable as a regression signal. Baseline on the default seed set (`--max=1500`,
  player-0 wins / losses / undecided): `easy` 0/1/7, `normal` 4/2/2, `hard` 1/5/2, `legendary` 0/4/4. Player 0
  has a positional edge, so read each row against the `normal` mirror, not 50%. **The AI-vs-AI win-rate is not a
  usable difficulty yardstick** (seat bias + stalemate-prone + tiny decisive sample) and the profiles are not
  ordered by it — see [`ai-difficulty.md`](./ai-difficulty.md) for the full investigation, the population-cap bug
  it found (now fixed by scaling houses to the desired population), and the recommended next steps (a player-side
  benchmark, then an attack-commitment strategy). The winner typically fields 6-12 units; before the build-plan
  fix the AI often stalled at 0 wood and fielded no army.
  Between `normal`/`hard`/`legendary` the attack **threshold** is the same — they differ by army size, economy
  and the `aggression` attack cadence. Economy: `chooseResourceNode` counts farm workers as food and the build
  plan prioritizes dropsites (sawmill/mill) before pop/farms, so the AI no longer starves for wood. Until the
  **barracks** exists the plan is restricted to essentials (sawmill/mill/barracks): otherwise the AI spends every
  10 wood on a farm or house and never saves the 120 a barracks needs, so it fields no army for many minutes.
  Aggression: `launchAttack` sends the **whole** army to destroy enemy **buildings** (center first). `microCombat`
  **focus-fires** (non-siege units converge on the enemy nearest the army's centre) and **siege** units bombard
  buildings from range — only self-defending against units that come close — instead of chasing them. It also
  presses nearby buildings, raids workers (on `hard`+), and, when the enemy has **no soldiers left**, marches on
  the base so a won match doesn't stall on leftover buildings. Training is chronology-guarded (`unitMinPeriod` in
  `Building.queueUnit`, the AI candidate filter and the HUD).
- **Opening camera**: the settled frame after a briefing is the trimmed centroid of the player's living units
  (`Game.seatFocus`), set by `WorldViewDecor.frameSeat`; the site blend is skipped there. An authored
  `layout.opening` still frames the army when it stands within 20 m of it (Caral's huaca, Tambotoco's cave) and
  is the cinematic hold point of the intro flight (`siteDef.openingHeight`). Lima, Lima 1821, the Real Felipe
  and Cusco 1536 used to open with the troops in a corner under the dialogue box. Guarded by the captures and
  `tests/campaign-forces.test.ts`.
- **Campaign force contract**: `MissionDef.start.playerBase`/`enemyBase` remove the generic centre/houses per
  seat; `openingUnits` (default: the seat's base flag) gates the player's four workers + scout and
  `enemyOpeningUnits` overrides it for the enemy, so a scripted garrison can keep its town while losing the
  peasants. `MissionDef.enemy.economy: false` / `attacks: false` turn the AI into
  a scripted opponent (micro and defense only), and `wave.spawn` separates an enemy wave's entry point from
  the `pos` it attacks or holds. `reinforce` defaults to an attack-move on the player's camp; a garrison
  that must stay put needs `objective: 'position'`. Tarapacá is the reference battle: both seats are base-less, it has no
  economy, and its three columns enter from the map edges. A scripted (`attacks: false`) enemy presses any
  reachable enemy within 20 m after its authored attack-move ends (`SCRIPTED_PURSUIT` in `AI.microCombat`);
  without it the wave freezes at the edge of its firing envelope. `MissionDef.commanderRoles` overrides a
  commander's role line for one mission (Cáceres is `Perú · Tarapacá`, not only La Breña), and
  `ObjectiveDef.clearEnemies` keeps a `reach`/`hold` active while a hostile unit stands inside the radius
  (`clearRadius` widens that check).
- **Objective safety**: a `protect` goal is live from the moment its unit is on the field, even while the
  goal is still `pendiente` behind `requires`/`hidden`: killing the commander before his act opens fails it
  in the same tick (`Mission.failPendingProtect`) and the defeat card names the objective. A `hold` anchored
  on the player's own start finishes with no input, so the anchor sits on the position that must be taken
  (Arica's cuartel and last line, Túpac Amaru's stores); a timed `wait`/`survive` in a mission with no enemy
  is a beat, not a goal. `tests/campaign-contract.test.ts` enforces the anchor rule, the walkable radius and
  the wave entry point, and runs the Túpac Amaru hold without orders.
- **Dialogue speakers**: `splitSpeaker` (`src/campaign/dialogueLine.ts`) only treats a `Nombre:` prefix as a
  speaker when `commanderFor` resolves it — full name, portrait id or a short form listed in
  `SPEAKER_ALIASES`. A colon in prose stays in the line and goes to the narrator, instead of becoming the
  speaker name and being cut from the text. The narrator's own portrait is resolved too. A label that is not
  a commander (a chorus, `Señor de Moche`) must use the effect's `speaker:` field, which accepts any string
  and keeps it as the label without a portrait. Guarded by `tests/dialogue-speakers.test.ts`.
- **Combat engagement**: a defensive unit's acquisition and fire share one envelope (`src/entities/Unit.ts`):
  `nominal range × 1.15` (the same slack `updateAttack` uses to fire) plus a 4 m margin, against the old
  `range + 1` acquisition. This is what lets a defensive line answer a rifleman parked at 16 m instead of
  dying without returning fire. Acquisition is additionally widened by the **enemy's** reach, bounded by the
  same 6 m response radius (`withinEnemyReach`): a 9 m sling cannot otherwise answer an archer that opens
  fire from 11 m, even though its own envelope is correct. An aggressive idle unit keeps its `range + 1`
  pick, but `takeDamage` remembers the shooter for 6 s and any unit returns fire from a bounded response
  radius even outside its defensive leash, then walks back to its post. An `attack_move` still engages at
  `nominal range + 2` so a march reaches its destination, and a defensive anchor is set when the march
  arrives instead of at the order's start. Guarded by `tests/combat-engagement.test.ts` (rifles, slings,
  melee), `tests/tarapaca-battle.test.ts` and the Tarapacá real-order specs.
- **Zero-resource battles**: `MapOverrides.resources` with every weight at 0 now means _no nodes_.
  `WorldViewDecor.pickResourceKind` returns `null` instead of falling back to `'tree'`, and `scatter: 0`
  skips the scatter pass; before this an all-zero profile planted ~65 lush trees on Tarapacá.
- **UI/inputs in `src/core/Game.ts` and `src/ui/HUD.ts`**: left click selects / drag = box-select (rectangle
  `#ed-selbox`) · right click = order (**right button no longer pans**; panning is by screen edges, WASD/arrows,
  middle-mouse drag, or dragging the **bottom-left minimap**). Minimap: drag = move viewport, right click = order
  (`Game.commandMoveToWorld`). The minimap is **north-up** (`-z` is north, `+x` is east) and draws a fixed
  `N/E/S/O` compass (Oeste); the camera footprint is a rotated quad from `getGroundQuad()` so it stays truthful when the
  camera yaw changes. Its ground bands come from the mission's `TERRAIN_PALETTES` palette
  (`src/ui/minimapPalette.ts`), so a desert map is ochre instead of the old hard-coded green. The canvas buffer
  follows its CSS size × `devicePixelRatio` (drawing stays in the old 210-unit space through a transform), and
  `minimapSide` colours dots as own (blue square), ally (amber circle) or enemy (red-orange square) with size as
  a second channel for colour blindness. The unexplored mask is cached per `Fow.getExploredVersion()` (rebuilt at
  most once a second while exploration changes it) instead of redrawing ~11 000 cells every 0.15 s. Optional camera rotation with Z/X (`settings.rotateCamera`, off = fixed camera).
  Control groups (Ctrl/Alt+1-9 assign, 1-9 recall, Shift+1-9 add). Hover tooltip (`computeHover`) and
  **contextual cursor** (`hoverAction`). Damage icons/numbers (`src/ui/DamageNumbers.ts`), clickable alerts that
  pulse on the minimap (`pushAlert` + `alert` event), and order markers (`src/entities/OrderMarker.ts`). Named
  geography comes from `MissionLayout.labels`: `MapLabels` draws source-backed place names as ground-anchored
  billboards that fade out on zoom-out and respect the fog, and the minimap repeats them under its dots. Blocked
  player units emit one alert per order with `unitId`, `reason` (`no-route`/`stuck`/`no-dropsite`) and `order`;
  clicking it selects and focuses the unit. The HUD also deduplicates the same unit/reason for six seconds.
  The bottom **command panel** (`#ed-bottom`) is hidden unless a **unit or building is selected** (0 A.D.-style):
  building therefore starts from a selected worker (or the H/F/G/V shortcuts), not from an idle panel.
  `Esc` toggles the pause menu (an armed placement or rally point is cancelled first), and the building panel's
  «Punto de reunión» arms the next map click (right click cancels) while Shift+right click sets it directly.
- **Workers that keep working (`tests/workers-keep-working.test.ts`)**: a human player's worker remembers its trade
  (`Unit.lastJob`: a node or a chacra). When a node runs out it takes the nearest of its kind within 24 m; a
  depleted chacra is sown again for its cost (`PlayerState.autoReplant`, a card on every chacra) or swapped for a
  free one; a builder farms the field it made, works by the store it raised or goes back to its trade. Whatever
  left it with no order (a walk, a work turn, a shelter, a job that ran out), after 5 s it goes back to its trade,
  or to the scarcest resource near when that is over (`Unit.backToWork`). It stays put after a stop order, before
  its first order, while enemies are by it, by its work or on the way, and while the mission wants it there
  (`Mission.taskWait`: a turn or a hold under way; 30 s on ground where a turn could be called or a delivery paid,
  and at a place or monument a goal sends the player to). A named character (`Unit.tag`) never leaves by itself.
  A rally point on a resource sends new workers to it. The AI seats reassign their own workers and do none of this.
- **HUD feedback (`tests/e2e/hud-feedback.spec.ts`)**: `HUD.showToast` keys toasts by type + text, so a
  repeated message refreshes the same toast and shows `×N`, and the stack is capped at four (fading nodes are
  trimmed too). `InputController` ignores `e.repeat`, so holding an order key fires it once. Order buttons bind
  named actions (`orderStop`, `orderAttackMove`, the three stances, …), so their key never moves when a card is
  unlocked before them; generic cards use ten stable slots (`command1..10`) from a pool without the keys that need
  AltGr on Spanish/Latin-American layouts (`[ ] ' ; \``). A card with no binding (omitted or `hotkey: null`) shows
  no key (the heritage «Certeza» chip no longer takes a slot), while real commands keep their key when disabled,
  so keys stay stable as stock changes. Vivienda and Chacra use the same action in the card and in the global shortcut. The tutorial
  writes `{key:buildHouse}` / `{key:buildFarm}` from `settings.hotkeys` instead of literal V/G, and its
  `highlight` selectors point at `[data-tutorial]` tokens on the concrete card (the HUD re-applies the pulse after
  every command-panel rebuild). The top bar refreshes on the 0.15 s HUD tick instead of every frame, names each
  resource with its approximate per-minute income in the tooltip/`aria-label`, and turns the population counter
  amber near the cap and red at it; alerts keep their 9 s lifetime while hovered or focused. The field-card
  delivery button uses
  `SelectionController.deliveryGate` (a worker near the site and enough stock) and is disabled with the amount and
  the reason appended when it cannot run.
- **Hero model chain**: `yarn models:hero` builds the male-only base hero, runs
  `scripts/blender/bake_character_proportions.py` to bake the head/hand proportions and shoulder/waist taper,
  then `scripts/blender/sculpt_manco_capac_hero.py` to shape the body (vertex-only, so skinning and clips stay),
  then meshopt-encodes with `simplify_human_base.mjs --hero` (which keeps the longer tunic), then
  `scripts/blender/refine_manco_capac_hero_head.py` for the 6.5–7-head proportion, the nose/brow and the face
  paint, and meshopt-encodes once more. The second encode is deliberate: the head pass runs on the already
  simplified body so meshopt cannot decimate the face later. Blender is a local authoring tool, not a CI
  dependency; the GLB is committed.
- **Heroes from a reference sheet** (Túpac Amaru II in m7 so far): `HERO_SHEET=/path/to/sheet.png yarn
  models:hero-sheet <hero_id>` runs `scripts/blender/hero_sheet/build.sh` with the config
  `scripts/blender/heroes/<hero_id>.json` (`yarn models:tupac` is the Túpac alias). It reshapes and poses the
  shared hero body to the sheet, fits it to the sheet's silhouettes, adds the garments the body cannot carry,
  projects the sheet's panels into one colour atlas and exports a skinned GLB with the shared clips. The sheet
  stays outside the repo. Needs Blender plus python3 with numpy, scipy and Pillow. The method, the sheet
  spec, the tuning loop, the game wiring and the acceptance bar are in
  [`docs/art/heroes-from-sheet.md`](art/heroes-from-sheet.md). The m7 unit tagged `tupac_amaru` uses
  `TUPAC_AMARU_HERO_ASSET_ID`; its outfit is a presentation reconstruction (the 1780 rebels' dress is not documented,
  `docs/historia/atuendos.md`) and the face is a representation, not a portrait.
- **Mission camera cues**: the `camera` trigger effect accepts optional `zoom`/`seconds`; a zoomed cue calls
  `Camera.flyTo(..., holdClock=false)`, so it frames a place without stalling the mission clock. Only the
  opening flight (`playIntro`) keeps `holdClock` true. A manual pan (WASD/arrows, the edge band after its
  delay, the middle drag past 2 px) or a map move (`moveTo`: minimap, save restore, scripted focus) cancels
  a cue with `holdClock=false`; the opening flight does not. Evidence: `docs/media/camera-beat-{before,after}.webp`
  (`node scripts/capture_camera_beat.mjs --tag=after` on this branch; copy the script into an `origin/main`
  worktree and run `--tag=before` there). The RTS camera looks at sea level, so `Mission` aims a zoomed cue
  `ground / tan(pitch)` short of its subject along the camera's current yaw on an elevated site.
- **Camera panning (`src/core/Camera.ts` + `src/core/cameraMath.ts`)**: the camera orbits a ground target; its
  ground basis is `forward = (−sin yaw, −cos yaw)`, `right = (cos yaw, −sin yaw)`, and **keyboard/edge pan vectors
  are rotated by that basis** (`rotateToWorld`, a rotation by `−yaw`). The default is **north-up** (`yaw = 0`), so
  `W`/arriba = north and the main map matches the north-up minimap; Z/X rotation is optional
  (`settings.rotateCamera`). Edge scrolling is a **plateau** (full speed anywhere inside the band, zero outside) and
  every pan vector is **normalized** (a diagonal is not faster than an axis). The band is **18 px** on the left,
  right and bottom edges and **10 px** on top, where the 46–54 px bar and its controls start 8–10 px from the
  screen edge and remain guarded by the pointer-over-UI check; the HUD panels sit `--bar-gap` (18 px) from the
  edge so the band stays clear. The **wheel zooms toward the ground point under
  the cursor** (`groundOffsetAtNdc`: exact ray/plane `y=0` intersection, perspective included; anchored on the
  previous _desired_ zoom so repeated wheel events telescope), and the **middle-drag applies the ground-offset
  difference between successive cursor positions** (pitch/perspective corrected) with the target **snapped while
  dragging**, so the map follows the hand without the pan damping. Inputs otherwise move `desiredTarget`; `update`
  damps toward it (the scripted flight sets the framing directly). The zoom-out limit is **derived from map size,
  aspect and yaw** (`maxZoomForMap`/`viewHalfExtents`) to avoid an absurdly distant camera. The target (screen-center ground point)
  is clamped **0 A.D.-style** to `edgeMargin` units from the map edge (`clampFocusToMap`), **not** by the viewport
  footprint: a unit can be followed into a corner and stays near the screen center. The view may therefore show
  slightly past the map; `Terrain.buildSkirt` adds a low-detail apron (with corner caps) around the playable edge so
  the sky/clear color never shows there. Panning is suppressed while **paused** (the loop skips `camera.update`) or
  while a
  **blocking overlay** is open (`camera.setUiCaptured`); **edge scrolling is off while the pointer is over any HUD
  panel or control** (`hud.isPointerOverUi` — panel rects plus `document.elementFromPoint`, because `#ui-root` is
  `pointer-events:none`). Its trigger is the physical screen edge (0 A.D./OpenRA-style): the top bar's background at
  the very top is part of the top band, while its content below the 10 px band captures the pointer (widgets and
  the bar's hit layer) and remains guarded by the pointer-over-UI check. It starts after a **0.15 s** delay and ramps to full speed over 0.2 s (`edgeSpeedFactor`),
  and it can be turned off from Options (`settings.edgeScroll`, persisted in `peru-settings`). `F` follows the
  selected unit and **toggles off**; any manual pan (WASD/arrows, edge, middle drag) or map move (`moveTo`, which
  includes the minimap and save restore) releases the follow, and a dead unit clears it. Losing focus (`blur`/`visibilitychange`) drops held keys, the drag flag and
  the edge timer, so alt-tab cannot leave the camera drifting or the drag armed. Tuning lives in `CAMERA_CONFIG`;
  the pure math is unit-tested (`tests/camera.test.ts`), the wiring in `tests/e2e/camera.spec.ts`. The **camera
  speed** option (Baja/Normal/Alta, `settings.cameraSpeed` → `CAMERA_SPEED_SCALE`) scales the keyboard/edge speed
  only (the middle-drag is direct manipulation). Evidence: `docs/media/camera-edge-{before,after}.webp`
  (`node scripts/capture_camera_pan.mjs --tag=after` on this branch; copy the script into a worktree at
  `origin/main` and run `--tag=before` there).
- **Campaign intro (visual only)**: `Mission.start` calls `Game.playIntro()` from the briefing's onStart
  callback, which frames an overview and runs `RTSCamera.flyTo(x, z, zoom, seconds)` down to the player's army
  (`Game.seatFocus`); for the authored Caral site it settles at `CARAL_SITE_CAMERA.height` so the valley, base and
  city share the opening. Skipped with `?intro=0` (and under `?noloop=1`, since tests drive fixed steps).
  `layout.opening` is the cinematic hold point (`siteDef.openingHeight`) and still wins the settled frame when the
  army stands within 20 m of it, so m1 keeps the Huaca de los Ídolos beside Áspero; it never moves the base.
- **Site discoveries**: `layout.discoveries` names heritage sites that clear the fog in a growing radius (1.2 s)
  and announce themselves with a toast and a minimap ping (`src/game/Discoveries.ts`). `initial` sites reveal at
  mission start (visible objectives); the rest trigger on the first vision contact. They wait for the intro/card,
  never pause the match, only mark fog as **explored** (never live vision), and are skipped with the fog off. On a
  restored save, a site whose fog is already explored counts as discovered and does not replay the reveal.
- **Construction (RTS standard)**: placing a building **requires selected workers** (`Game.startPlacement` warns
  if none). Only those workers build: `commitPlacement` emits `issueOrder(BUILD, clear=true)` (the order
  **interrupts** their current task) and **keeps the selection**. Do not reintroduce auto-assignment of builders:
  with every worker gathering, none were ever free and builds stayed at 0%. The build gate is
  `Game.canBuildKind` (era per period; the **Huaca Sagrada** depends on the victory mode, not the era, so
  wonder victory is reachable in any period). `followUpAfterBuild` keeps human builders working: it delivers a
  carried load and resumes the resource in `lastGather` — which survives the `BUILD` order and is saved with the
  unit — before helping the nearest site or farming the field it just built. AI seats keep their own economy
  planning. This changed the simulation, so `REPLAY_VERSION` is 22 (issue 381); guarded by
  `tests/gather-retarget.test.ts` and `tests/e2e/campaign-playtest.spec.ts`.
- **Authored-site construction** (2026-11-25): `InputController.siteBlocksConstruction` prefers the
  mission's build keepout over the site default and rejects cells inside the site's authored blockers (with
  the site's `blockerPadding`). Lima 1535's smaller keepout reopens the plaza apron for its cabildo while the
  kit footprints stay reserved from the opening. This changes placement, so `REPLAY_VERSION` is 45; guarded by
  `tests/headless-game.test.ts` and `tests/e2e/campaign-playtest.spec.ts`.
- **Architecture-kit seating** (2026-11-25): `ArchitectureCity` seats a piece on the **lowest** ground under
  its model bounding box and sinks it 0.08 m; lifted floors use the highest ground instead. A hillside piece
  that models its own deep footing can set `seat: 'centre'` and sit at the ground under its centre (Tambotoco),
  so the uphill wall cuts into the slope and the downhill face shows the foundation. A long thin
  piece whose box reaches downhill (a 20 m wall plus a ditch) therefore sinks its wall into the crest — the
  Tarapacá parapet dropped its ditch and keeps a tight wall footprint. Keep a wall's footprint on the wall,
  not on the slope or the trench it faces.
- **Republican kit collision** (2026-11-25): Arica, Real Felipe and Tarapacá take their blockers from
  `republicCity.ts` and set `simulationCollision`, so the headless match blocks the same houses, fort walls,
  parapets and outcrops; the mission-scoped procedural landmarks are retired. This changes pathing and
  placement, so `REPLAY_VERSION` is 46; guarded by `tests/republic-architecture-kit.test.ts`,
  `tests/tarapaca-battle.test.ts` and the three mission specs.
- **Independence kit** (2026-11-25): the Ayacucho chapel/camp and Breña's sierra camp draw from
  `independenceCity.ts` (8 pieces, 8 materials) and set `simulationCollision`; the borrowed
  `independence_chapel` GLB is a fallback. The m8 camp **must keep its east-west lane open** because the
  Junín–Ayacucho march and the 10.7 m walkable corridor cross the site; the blockers come from the layout,
  not a hand-written fortress. This changes m8/Breña pathing, so `REPLAY_VERSION` is 47; guarded by
  `tests/independence-architecture-kit.test.ts`, `tests/e2e/brena.spec.ts` and the m8 playtest.
- **Vilcabamba refuge** (2026-11-25): the last `SiteLandmarks` user draws from the Wari kit's domestic
  pieces (`VILCABAMBA_REFUGE_LAYOUT`) with a wide south gate; the procedural renderer and its mission field
  are removed. This changes the refuge's pathing, so `REPLAY_VERSION` is 50; guarded by
  `tests/site-landmarks.test.ts` and `tests/e2e/vilcabamba.spec.ts`.
- **Stop-and-fight separation** (2026-11-25): `Unit.applySeparation` keeps its walking velocity force and
  adds `relaxSeparation`, a positional correction for same-side **mounted** bodies within 80 % of the pair's
  spacing (infantry keeps its shoulder-to-shoulder line; see the 2026-11-26 follow-up).
  While a unit is stopped it also cancels the closing velocity, so cavalry ordered onto the same target no
  longer stop inside each other. The correction goes through `stepAllowed`, the same walkable-cell and
  segment contract movement uses, so a unit's centre never ends in a blocked cell (the 2 m pathfinding grid
  is centre-based). A plain move/gather/build keeps only the velocity force, so a 40-unit group still
  reaches a shared destination; the positional pass runs when the unit stops or chases an attack target.
  `stepAllowed` now checks the destination cell before its tiny-step shortcut, so a stopped unit cannot
  creep across a cell boundary in millimetres. Enemy targets are exempt (melee must keep contact). This
  changes the simulation, so `REPLAY_VERSION` is 51 (the follow-up below changes it to 52);
  guarded by `tests/unit-separation.test.ts`; evidence `docs/media/cavalry-melee-before-after.webp`
  (`node scripts/capture_cavalry_melee.mjs --out=review/cavalry-after`).
- **Headless site collision** (2026-11-26): Caral and Chavín were the last authored sites whose walls
  the headless match did not see (`simulationCollision` was off). Chavín's three temple masses now opt in
  through `def.blockers`; Caral's heritage list is joined by the kit city, the camp, Áspero and the Supe
  hamlets through one `CARAL_KIT_BLOCKERS` list applied by `addSiteObstacles` in both the renderer and
  `applyHeadlessSiteCollision`.
  With the Áspero houses finally blocking the headless coast, `retargetNearbyGather` now skips a depleted
  fishing bank whose shore is unreachable (it used to walk at the wall and abandon the order), so
  `REPLAY_VERSION` is 54. Guarded by `tests/headless-game.test.ts` (Caral's kit house and Chavín's temple are
  not walkable without a renderer), the all-sites check in `tests/architecture-layout-blockers.test.ts` and
  `tests/fishing-grounds.test.ts` (the stress group uses a bank whose neighbours stay reachable).
- **Stale engagement targets** (2026-11-26): an attack-move cleared `attackingTarget` when an enemy left its
  envelope but kept `targetEntityId`, so the mounted separation read the unit as chasing for the rest of the
  advance (and the save snapshot stored the id); `updateConvert` never cleared it either, and a converted
  shooter stayed in `retaliationId`, so a Misionero answered the conversion by attacking the soldier it had
  just won. The id is now dropped as soon as the attack-move stops engaging and when either order finishes;
  `updateAttack` cancels an attack whose target is on the same side now, and `retaliationTarget` ignores a
  remembered attacker that changed sides. This changes the simulation, so `REPLAY_VERSION` is 55; guarded by
  `tests/unit-separation.test.ts`.
- **Killke/ayllu kit** (2026-11-26): Tambotoco's shrine platform, houses, qollqas and ramadas draw from
  `tambotocoCity.ts` (5 pieces, 7 materials) built by `build_killke_architecture_kit.py`; every authored hut
  in `tambotocoLayout.ts` maps to a piece and the same layout yields the blockers, so the site sets
  `simulationCollision`. A hillside piece seats at the ground under its centre (`seat: 'centre'`) instead of
  the lowest corner: the modelled footing reaches 4.2 m down, so the uphill wall cuts into the slope and the
  downhill face shows the foundation (the procedural kit cut its plinth into the slope too, with a shallower
  1.2 m burial, and floated on the steepest huts). The cave and huaca GLBs,
  the plaza and cancha paving, the terraces, the fields, the paths and the people stay in `AylluSite`
  (continuous ground, art-direction §4.2). This changes the blockers and the headless pathing, so
  `REPLAY_VERSION` is 53; guarded by `tests/killke-architecture-kit.test.ts`,
  `tests/tambotoco-layout.test.ts` and `tests/e2e/fow-zones.spec.ts`.
- **Wari/Chanca kit** (2026-11-25): the Wari complex and the Chanca pucará draw from `wariChancaCity.ts`
  (9 pieces, 8 materials) built by `build_wari_architecture_kit.py` on `scripts/blender/arch_kit.py`; both
  sites set `simulationCollision` and the old site GLBs stay in the registry, no longer drawn. The dry
  quebrada no longer cuts the Wari site pad (the field is regenerated and its identity hash updated), so the
  plaza and the temple share one 5.0 m bench. This changes m4/m5 pathing, so `REPLAY_VERSION` is 49; guarded
  by `tests/wari-architecture-kit.test.ts`, `tests/heightmap-identity.test.ts` and the m4/m5 specs.
- **Moche/Chimú kit** (2026-11-25): the Huacas del Sol y de la Luna and the Chan Chan compound draw from
  `mocheCity.ts` (9 pieces, 8 materials) built by `build_moche_architecture_kit.py` on the shared
  `arch_kit.py`; both sites set `simulationCollision` and the old site GLBs stay as fallbacks. The Moche
  layouts keep the south-west approach and the Chimú gate open, and the access ramps are part of the
  footprints so units walk around them. This changes m3/m6 pathing, so `REPLAY_VERSION` is 48; guarded by
  `tests/moche-architecture-kit.test.ts`, the m3/m6 campaign specs and `campaign-completable`.
- **Shared Blender kit module** (2026-11-25): `scripts/blender/arch_kit.py` owns the bmesh builder, the
  wall/roof/stair primitives, the box UVs, the vertex tint, the GLB export and the manifests. The Moche kit
  is its first user; the older kits keep their own builders (see the 2026-11-26 follow-up).
- **Shared Blender plumbing, builders stay** (2026-11-26): Caral, Cusco, colonial, Republican and
  Independence import `arch_kit.py`'s `parse_args`, GLB export and `stats` instead of their own copies of the
  same code, so the manifest and export path is one. Their piece builders stay local: each uses its own bmesh
  primitives, material order and tint ledges, and moving them onto `Kit` would change geometry rather than
  just plumbing. Chavín is a converter (extracts groups from a source `.blend`, one manifest per LOD), not a
  procedural kit, and stays separate. Verified by rebuilding one piece per kit with `--python-exit-code 1`
  and comparing triangles, draw calls, materials and bounds to the committed manifest: identical. The
  regenerated manifests reset their review fields, so those files were restored, not committed.
- **Authored canal traces** (issue 384): `MissionCanal.path` (normalized) becomes `Game.canalPath` in world
  units; `canalIrrigationAt` measures the farm bonus by distance to the trace, `Game.canPlace` keeps buildings
  out of the channel, `Game.isReserved` keeps props out, and `spawnCanal` builds relief-following ribbons plus a
  merged stone plug (`src/rendering/canal.ts`) instead of boxes. Missions without `path` keep the legacy
  straight box (m6). This changes Caral's irrigation and placement, so `REPLAY_VERSION` is 24; guarded by `tests/canal.test.ts`
  and `tests/e2e/caral-city.spec.ts`.
- **Act IV departure and save repair** (issue 388): `MissionLayout.departure` is the authored beach
  marker (resolved through `MissionPoint.ref: 'departure'`), and procedural fishing banks keep 22 m clear
  of it, so the fishers working the anchoveta shoals cannot end the act. `a4_partida` also sets
  `ObjectiveDef.minUnits = 3`. `Mission.applySave` only repairs a pending `requires` objective when its
  activating trigger is already in `fired`, keeping objectives that no trigger activates pending until
  the player calls them. This changes Caral's simulation, so `REPLAY_VERSION` is 25; guarded by
  `tests/caral-acts.test.ts` and `tests/e2e/caral-city.spec.ts`.
- **Caral period labels and texts** (issue 386): m1 overrides the global building names/icons through
  `MissionDef.buildingNames`/`buildingIcons` («Recinto comunal», «Depósito comunal», neutral farm icon) and
  narrows the tech tree with `allowedTechs` (the generic irrigation tech is excluded because the canal gate
  already provides it). The tech restriction changes the match, so `REPLAY_VERSION` is 26; the text guard is
  `tests/caral-texts.test.ts` and `tests/e2e/caral-city.spec.ts`.
- **Caral work turns and drought yields** (issue 389): a `hold` with `consume` keeps its timer when the crew
  steps out of the radius (only a turn without an upkeep restarts from zero), and `consume.store` names the
  building that must stand (`BuildingKind.MILL`, the communal store) or the turn waits with its own toast.
  Farm yield now carries a drought factor (`farmYieldMultiplier`), so `Game.farmYieldAt` dries with
  `environment.drought`, every standing field is rescaled when the level moves (and at full drought), and
  `replantFarm` restores the dried reserve instead of a full irrigated crop. Farm reserves and the save
  meaning changed, so `SAVE_VERSION` is 4 and `REPLAY_VERSION` is 27; guarded by `tests/caral-acts.test.ts`,
  `tests/farm-yield.test.ts` and `tests/headless-game.test.ts`.
- **Caral water and fords** (issue 391): `Water` takes the authored coastline and applies the seasonal
  offset only inland, so the sea stays at `WATER_LEVEL` while the Supe follows the flood and the drought;
  `Game.waterSurfaceAt` mirrors that rule. The Supe fords are shallow gravel bars under the waterline
  (`AuthoredHeightField.fords`), exempted from the pathfinder's water block through `bakeTerrain(..., wade)`,
  so the river is continuous and still crossable. The heightfield is regenerated with
  `scripts/build_caral_heightmap.py`; the ford cells change walkability, so `REPLAY_VERSION` is 28.
  Guarded by `tests/headless-game.test.ts` (sea/river levels, ford walkability) and
  `tests/e2e/caral-city.spec.ts` (the mask wired in the renderer, the drought vs the sea).
- **Caral terrain edges** (issue 393): the painted floodplain/terrace boundary and the height scarp
  meander together with `boundary_shift(z)`; the apron outside the map uses near rings and a dark haze
  frame instead of the flat cream plane. The changed heightfield relocates resource nodes, so
  `REPLAY_VERSION` is 30. Guarded by `tests/terrain.test.ts`, `tests/terrain-skirt.test.ts` and the Caral E2E.
- **Caral Act III approaches** (issue 433): `planCaralValley` also emits the Áspero approach and small
  valley-edge groves. `Terrain.paintTrail` paints a pale gravel channel into the splat (no ribbon, no
  obstacle, no simulation entry); the groves register through `TreeInstances.registerVisual`, which
  shares the batch but gives every tree id `-1`, so picking ignores it. Replanned after the opening
  resources and before the ground cover. Guarded by `tests/caral-valley.test.ts` and the Caral E2E.
- **Caral quarry footprint** (issue 428): a `well` node using the granodiorite kit blocks a 4.0 m
  radius (`QUARRY_OBSTACLE_RADIUS`) instead of the generic 1.1 m. The radius covers the kit's largest
  half-diagonal (3.25 m) plus the 0.71 m half-diagonal of a nav cell, so every point of a walkable cell
  stays outside the visible hull.
  The node's `navRadius` raises its gather/stand reach and `ApproachOptions.footprintRadius` lets the
  resource's own blocked footprint be crossed by the approach line; walls outside it still reject the
  stand point. The Caral opening quarry node moves from `(-18, 20)` to `(8, 20)` relative to the base so its
  footprint no longer covers the Act IV departure marker. Other maps keep 1.1 m. This changes Caral
  pathing, so `REPLAY_VERSION` is 31; guarded by `tests/quarry-obstacle.test.ts`,
  `tests/props-kit.test.ts`, `tests/world-builder.test.ts` and the Caral E2E.
- **Campaign map scale** (issues 472/474/480/482/484/486/488/490): m9 (Arica), m7 (Cusco), m3 (Moche),
  m4 (Wari), m5 (Yahuar Pampa, from 160 m), m6 (Chan Chan), m6b (Cusco–Quipaipan) and m8 (Junín–Ayacucho)
  moved to 256 m painted transects. Their old unit and camera coordinates cannot be carried over:
  `SAVE_VERSION` 5 rejects v4 m9 saves, 6 rejects v5 m7 saves, 7 rejects v6 m3 saves, 8 rejects v7 m4
  saves, 9 rejects v8 m5 saves, 10 rejects v9 m6 saves, 11 rejects v10 m6b saves and 12 rejects v11 m8
  saves; `REPLAY_VERSION` is 32 (m9), 33 (m7), 34 (m3), 35 (m4), 36 (m5), 37 (m6), 38 (m6b) and 39 (m8),
  which rejects every stored replay (the version is global), not only that mission's. Guarded by
  `tests/save-migrations.test.ts`, `tests/campaign-scale.test.ts` and the mission E2E specs.
- **Tambotoco ground paint** (E3b): the wet stream margin and the dry ford bar are baked into
  `TAMBOTOCO_GROUND` (sand/dirt/grass weights) by `scripts/build_tambotoco_heightmap.py`. The heightfield
  and walkable cells are unchanged, but `getAuthoredGround` also gates tree acceptance and resource
  selection, so four procedural resource nodes move: `REPLAY_VERSION` is 40. Guarded by
  `tests/tambotoco-layout.test.ts` (the paint is visible at the bank and ford) and
  `tests/headless-game.test.ts` (the ford stays crossable).
- **Tambotoco 320 m rebuild** (2026-12): the mission was rebuilt natively at 320 m with the cave in the
  south-west and the valley in the north-east, four acts, four cancha work turns fed from the communal
  deposit, and the water dispute after Inticancha's foundation. Its coordinates, site phases and objective
  sequence are new: `SAVE_VERSION` 42 rejects older Tambotoco saves and `REPLAY_VERSION` is 86. Guarded by
  `tests/tambotoco.test.ts`, `tambotoco-layout.test.ts`, `killke-architecture-kit.test.ts`,
  `campaign-scale.test.ts`, `save-migrations.test.ts` and the campaign E2E specs.
- **Caral late period** (issue 353): the Act IV drought is the late-period signal (`isLatePeriod` in
  `model/defs/sites.ts`; any drought level counts, because the event marks the start of the period), so it
  needs no save field of its own and a restored save rebuilds it from the environment state.
  `BuildContext.caralLate` enters the model cache key only for the valley field (one ridge of maize
  instead of squash; the maize uses the field's colours and no texture options, so it shares the merged
  material); `Game.refreshLateFields()` rebuilds the standing farms when the drought starts. The
  dwellings stay quincha: the kit wall material swapped to stone reads as rubble at that wall scale, so
  the stone late houses need their own asset (issue 436). Guarded by `tests/authored-sites.test.ts` and
  the Caral E2E.
- **Geographic-identity close-out** (2026-11-19): Vilcabamba's mission field now carries the Urubamba as a
  real channel (`AuthoredHeightField.river` + one `fords` entry at z 139, half-width 14) and paints its green
  only on the slopes, so `getAuthoredGround` gates the groves onto the walls and the floor stays open. The
  canopy above the walkable band is visual only: `MissionLayout.groves` scatters `registerVisual` trees into
  `Game.decorGroves`, which already followed Caral's LOD + fog rule and now also serves mission bands (no
  resource, obstacle or yield). Callao's bay bight reaches the fortress terrace, Quipaipan's arroyo is deeper and Tarapacá's quebrada is
  now a real dry valley with ~4.8 m banks; all of them move walkable cells and resource placement, and the
  Urubamba ford changes walkability, so `REPLAY_VERSION` is 41. `Water.setFow` shares the terrain's fog mask (unexplored rivers and bays used to
  stay visible). `MissionDef.start.units[].stance` opens a mission's garrison in `defensivo`, which keeps
  Vilcabamba's 45 s hold from unravelling when a stray enemy worker enters the aggro radius. Guarded by
  `tests/geographic-heightfields.test.ts`, the mission E2E specs and `bench_scene --assert` (the Vilcabamba
  cap is the documented `selva` exception).
- **No army, no production** (issue 596): a mission whose player has no living units and no completed
  building that can train a period-legal worker or soldier (a centre, barracks, arsenal, stable or factory;
  a market's caravan does not count) is lost even if a house or a farm still stands; the check only asks
  whether the roster is period-legal, so an unresearched tech or an empty stockpile never invents a defeat;
  the previous rule only checked for buildings, so an empty camp with one house stalled. The rule changes
  when a mission ends, so `REPLAY_VERSION` is 43 (it rejects every stored replay). Guarded by
  `tests/campaign-forces.test.ts`.
- **Withdrawal releases and the enemy economy** (2026-11-22): the release autopilot parks protected
  commanders with a valid `MissionPoint`, and a `retirada` mission now survives the loss of its camp while
  it still has units (its required objectives decide; the last unit, or a required build/network goal with
  no camp and no worker, still ends it). Vilcabamba sets `enemy.attacks: false` and its two columns shrink
  (5 soldiers + 2 cavalry + 1 arcabucero; 4 soldiers + 1 cavalry); Miraflores' line core is six and its
  assault column is six infantry + two riflemen without the siege battery. These change the simulation of
  m_vilcabamba and m_miraflores, so `REPLAY_VERSION` is 42 (it rejects every stored replay). Guarded by the
  seven missions of the (since retired) `release-playtest`, the three mission specs, `campaign-completable` and
  `tests/campaign-forces.test.ts` (the Miraflores infantry-only guard).
- **Scripted offensives** (2026-11-22): Chimú and Cusco 1536 declare `enemy.attacks: false`.
  `AI.launchAttack` sends every soldier toward a building of its choosing, so the authored counterattack,
  probe and sortie could be re-issued away from their targets and the token watch could leave its post; the
  flag leaves combat micro, defense and the 20 m scripted pursuit intact and only removes that strategic
  offensive. Moche, Yahuar Pampa and the Inca civil war are field battles that keep it (it can pull their
  watch and waves toward the player's base after the authored move), which is the pressure their current
  real-order playtests are calibrated with; they record the exception. This changes the simulation of the
  two flagged missions, so `REPLAY_VERSION` is 44 (it rejects every stored replay). Guarded by
  `tests/campaign-forces.test.ts`, their `campaign-completable` entries and the mission E2E specs.
- **Caral objective flow** (issue 390): `obj_complejos` activates on `t_a3_obra_muros` (all six monuments
  stand) and gates each visit on `ObjectiveDef.inspectRadius` (a player unit within 8 m of the card's footprint);
  `obj_asamblea` is announced with Act III (`awaitsCall`: listed but pending until the player calls it); the Act III camera reveal is a `reveal` trigger effect that plays
  the discovery animation over the Pyramid Mayor. `MissionCanal.lockedUntilObjective` keeps the gate inert
  until `a2_canal`, and `MissionRings` draws a bright ground ring under the focused goal and fainter ones under the other open goals (`Mission.ringGoals`). Guards:
  `tests/caral-acts.test.ts`, `tests/discoveries.test.ts`, `tests/mission-rings.test.ts`,
  `tests/tutorial.test.ts` and `tests/e2e/caral-city.spec.ts`. No new simulation state or command
  semantics, so the replay/save versions stay.
- **Caral living city**: `CARAL_CITY` (`m1_caral.ts`) runs on the shared city system with no raided road
  (`CityDef.guards` and `route` are optional). It adds two larders (`CityLarderDef`, fed by `harvestedBy('fishing' | 'farm')`),
  a sacred-fire need, `droughtDries` with `CityHomesDef.dryPatience`, `abandoned` (no play after victory) and
  `MissionDef.buildingCosts`. `SAVE_VERSION` 50 rejects older m1 saves. Guards: `tests/caral-city.test.ts`, `tests/caral-acts.test.ts` and the m1 bot in
  `tests/e2e/campaign-playtest.spec.ts`.
- **Chavín living city**: `CHAVIN_CITY` (`m2_chavin.ts`) adds visitors to the shared city system (`CityDef.visitors`):
  groups that come once an objective is done, wait to be fed with food and workshop goods (`serves`), leave
  resources and raise or lower the centre's renown. `CityDef.drains` makes the `water` need the open drainage gate
  while the dwellings drink from the rivers (`CityHomesDef.springs`, no `waterReach`), and `CityWorkshopDef.uses`
  lets a workshop take another one's pieces. `SiteCrew`'s `group` option walks in the same group the panel counts.
  `SAVE_VERSION` 51 rejects older m2 saves. Guards: `tests/chavin-city.test.ts`, `tests/chavin-acts.test.ts`,
  `tests/site-crew-group.test.ts` and the m2 bot in `tests/e2e/campaign-playtest.spec.ts`.
- **Wari living city**: `WARI_CITY` (`m4_wari.ts`) adds provincial centres to the shared city system
  (`CityDef.provinces`, `src/campaign/CityProvinces.ts`): a bond per centre that cools down, idle caravans that load
  at the capital for the most distant one, and `CityVisitorsDef.bond`. `city` goals accept `provinces` and `sustain`.
  `SAVE_VERSION` 52 rejects older m4 saves. Guards: `tests/wari-city.test.ts`, `tests/e2e/wari-campaign.spec.ts` and
  the m4 bot in `tests/e2e/campaign-playtest.spec.ts`.
- **City hardship** (`CityDef.hardship`, `src/campaign/CityHardship.ts`): missing food or water empties the dwellings
  one by one and can lose the mission. Only `MOCHE_CITY` declares it. Its save fields are optional, so the versions
  stay. Guard: `tests/moche-acts.test.ts`.
- **Disasters on the ground** (`MissionLayout.hazards`, `src/model/defs/hazards.ts`): flood and dune patches driven by
  the named environmental events, so a save restores them. The simulation reads `sandAt` for the fields' yield;
  `src/rendering/HazardLayer.ts` draws the same patches with a ragged shore, and `FieldWither` and `LeavingFamilies` the
  dry fields and the families that go. A new disaster needs its patch as well as its losses. `REPLAY_VERSION` 97.
  Guards: `tests/hazards.test.ts`, `tests/e2e/moche-campaign.spec.ts`.
- **Caral prosperity, sealing and the dry grove** (issue 392): the city enters `in_use` when `a3_fuego`
  completes (fair, pilgrims, sacred fire) and Act IV waits for a 20 s `wait` objective (`a3_prosperidad`),
  so the prosperous city exists before the crisis; `activatedAt` (saved with the mission) makes the beat
  resume rather than complete instantly on an older save. Completing `a4_sellar` moves the site to the new
  `sealed` phase (`CARAL_PHASE_PLAN`), which restores the bare-plaster Mayor, buries its summit under a
  stone mound (`sealed_summit`, `Game.syncSealCap`), hides the fair tents through `ArchPlacement.until`
  (`standsIn`) and stops the fire and the cooking smoke (`SiteLife.quietPhase`). The drought only dries the
  riparian grove (`ResourceNodeView.setDry`, bare trunk, no fall) instead of killing trees map-wide, and
  `RuntimeController.applySnapshot` rebuilds it from the drought level. A `wait` beat counts from
  `activatedAt`, which the mission save persists. Guards: `tests/caral-acts.test.ts`,
  `tests/architecture-kit.test.ts`, `tests/headless-game.test.ts` and `tests/e2e/caral-city.spec.ts` (the
  prosperity beat and a sealed/dry save).
- **Victory summary (issue 403)**: `HUD.showVictory` mounts the post-game stats with one column per
  player, but a mission without an active enemy (`MissionDef.enemy.active === false`) has no rival to
  compare against. Pass only player 0 to `mountMatchStats` in that case; an empty «(IA)» column read as a
  rival that did nothing and contradicted the mission card. Skirmishes and missions with an enemy keep both
  seats. Guarded by `tests/e2e/post-game-stats.spec.ts` (skirmish) and `tests/e2e/caral-city.spec.ts`
  (Caral). No simulation change, so the replay/save versions stay.
- **Victory/defeat (conquest)**: a player is defeated only when **no building of theirs remains** (`Game.hasBuildings`),
  in both skirmish (`resolveConquest` via `Game.checkVictory`) and campaign (`Mission.checkBaseLost`). Do not go back to "losing the
  civic center ends the match": a full base with army must survive the loss of its center.
- **External reference**: [VOIDSTRIKE](https://github.com/braedonsaunders/voidstrike) (MIT) is used only as
  technique inspiration (damage numbers, instancing, culling); its code is neither sold nor copied.
- Import Three addons as `three/addons/...` (not `three/examples/jsm/...`).
- Simulation primitives live in `src/sim/` and must not import `three`; `Vec3` mirrors only the vector
  operations the simulation needs. ESLint also forbids static `three` imports in `src/game/**` and in the simulation
  entities (`Unit`, `Building`, `Projectile`, `ResourceNode`). Their views live in `UnitView`/
  `ProjectileView`/`ResourceNodeView` under `src/rendering/` (building views still use `src/entities/EntityView`).
  `OrderMarker` is not covered yet.
- Persistence in `localStorage`: `peru-settings`, `peru-campaign` (versioned campaign progress, with legacy
  numeric migration) and `peru-title-intro` (first-visit title movie). Campaign-only builds also purge
  legacy `peru-save`/`peru-replay` entries on menu entry.

## Code traps (learned the hard way)

- **`EffectComposer` caches the pixel ratio it saw at construction**: `setSize` multiplies by that cached
  value, so changing `renderer.setPixelRatio()` (the governor's render-scale drop, `?low=1`) only shrank the
  canvas and the refraction target; the composer kept rendering the scene, bloom and FXAA at the startup scale.
  `PostFX.setSize(w, h, ratio)` forwards the ratio and `RuntimeController.onResize` passes it; any new resize path
  must do the same (#449). `PostFX` also sizes the chain in its constructor, so the first frame already has the
  correct bloom target and FXAA texel size; without it, FXAA stayed at its `1/1024 × 1/512` default until the
  first resize (#459). On a 2× display the difference is large: at DPR 2 in m1_caral the frame is 65.5 ms at
  native scale and 27.7 ms at scale 1, so without this the governor could not recover a weak HiDPI machine. The
  scale change reallocates the composer targets, so it happens on governor steps (a one-frame hitch in an already
  degraded state) and not per frame.
- **The shadow map is drawn once per frame, not once per `renderer.render`**: `Renderer.ts` sets
  `shadowMap.autoUpdate = false` and `RuntimeController.frameShadows()` raises `needsUpdate`, because a
  post-processed frame renders the scene twice (water refraction + composer) and three would run the shadow
  pass inside each call. Code that renders **outside** the loop must refresh the map itself or it photographs a
  stale one: the benchmarks call `runtime.frameShadows()` per sample (`bench.mjs`, `bench_scene.mjs`), and the
  evidence captures switch `renderer.shadowMap.autoUpdate = true` because they delete and spawn units before
  rendering (`shots_evidence.mjs`, `shots_reference_views.mjs`). The standalone demos (`?city=`, `?scenery=`,
  `?rig=`) build their own renderer and are unaffected. `yarn visual:check` covers the single-pass software path
  only, so the two-pass frame is guarded by the draw-call budgets (#455).
- **Particles have two layers, and blending is the look**: smoke and dust stay on the normal-blended layer;
  fire, sparks, explosions and flares go to the additive one, because a glow adds light but cannot darken.
  That cuts both ways: an _additive_ flame over a sunlit roof desaturates to a white blob, so the mission fires
  (`src/campaign/Mission.ts`) emit a normal-blended flame body (`emissive: false`) and keep only the embers
  additive. A fire emitted with `plume` is born across `spread` and climbs (a negative `gravity` beats the
  per-frame drag); without both, any `count` piles into a single round candle. `plume` is opt-in so the
  torches, hearths and burning buildings keep their sprite. Particle randomness is cosmetic (`Particles` owns
  its own RNG), so none of this touches save/replay determinism. See ADR
  [0011](./DECISIONS/0011-mission-fires.md).
- **Unit yaw is a movement angle, not a Three.js rotation**: `angleTo` returns the angle from +X, and models are
  built facing +Z. `EntityView.setFacing(yaw)` applies `facingRotation(yaw) = atan2(cos yaw, sin yaw)`; keep
  `setRotationY` for buildings/objects with a raw rotation. Turrets and the muzzle offset use the same helper
  (`angleDelta` for the local turret aim). Assigning `rotation.y = yaw` directly makes units walk sideways or
  backwards except on diagonals. Spawn yaw/animation phase come from the deterministic id (no `Math.random`), so
  saves, replays and AI-vs-AI runs stay stable.
- **Simulation time**: `Game.update` derives `t` from `stepCount * dt`, never from wall-clock time, so
  AI perception, mission timers and combat replay identically regardless of frame batching. `GameLoop` passes
  `stepCount * step` and only advances that counter when the step actually simulated, so pausing does not jump
  the clock. Sky, water, camera and resource sway keep real time so they do not lag when the accumulator drops.
  Cosmetic randomness uses `cosmeticRandom()` or the cosmetic `Game.fxRng`, and ESLint forbids `Math.random` in
  `src/game/**` and `src/entities/**`. This changed AI cadence, so `REPLAY_VERSION` is 11. Guarded by the
  1-vs-8-step hash test in `tests/e2e/replay.spec.ts`.
- **Fortifications** (`BuildingKind.WALL/GATE/TOWER`): walls and towers are normal obstacles; a gate keeps its
  cells blocked in the global grid and records an owner bit (`Pathfinder.addGate`). `pathfind`, `isWalkable`,
  `findApproachPath` and `reachableToNode` take an optional `owner`, so the owner's units cross its gate while
  enemies treat it as solid. `Game.registerObstacle` registers gates specially and `cleanupDead` removes them.
  Walls are placed by dragging a line (2 m segments, instant construction); towers fire and every garrisoned
  unit adds a projectile. Save/load restores kinds and registers the gate again; `REPLAY_VERSION` is 16.
  Guarded by `tests/pathfinding.test.ts` and `tests/e2e/fortifications.spec.ts`; `bench:check` includes a
  50-wall scenario (`fortifications`, sim p99 budget).
- **AI strategy**: build steps live in `src/model/defs/aiBuildOrders.ts` (essential economy/barracks,
  profile-gated advanced buildings, civ priority nudges). Perception also fills a coarse threat map used by
  `launchAttack`, and `trainMilitary` adds the #232 class counters against the known enemy composition. AI
  difficulty still changes reaction/aggression/army targets, never resources. Guarded by
  `tests/ai-build-orders.test.ts`; balance caveats are tracked in `docs/ai-difficulty.md`.
- **Group movement**: a normal group order computes **one** A* from the first member and every
  member follows that corridor, with only the final formation offset applied (`Unit.issueGroupMove`).
  `moveSpeedLimit` caps the whole group at its slowest member (saved with the unit and cleared by
  `clearOrders`/non-move orders). Formation presets (caja/línea/dispersa) cycle from the HUD, and
  `Pathfinder.smoothLineOfSight` removes waypoints only when the straight segment keeps the same
  no-corner-cutting rule. Shift-queued moves keep individual paths. Separation remains the local
  avoidance; the group-move benchmark (`bench:check`, 800 units) budgets A* at 4 ms/call. This changed
  movement, so `REPLAY_VERSION` is 17. Guarded by `tests/e2e/group-movement.spec.ts`.
- **Combat stances**: `pasivo` never auto-attacks; `defensivo` anchors `leashOrigin` (set on the stance, on a
  move/attack-move destination, or on stop), only acquires enemies inside both LOS and `max(range, 6)`, drops an
  out-of-leash target and walks back. An attack-move keeps its march instead of cancelling. `leashOrigin` is in
  the save; the stance change bumped `REPLAY_VERSION`. Guarded by `tests/e2e/stance.spec.ts`.
- **Opening workers**: the human player does not receive automatic GATHER orders at match start (so the opening
  units stay put and are easy to select); AI seats still run `assignInitialWorkers`. Guarded by
  `tests/e2e/units-facing.spec.ts`.
- **Unit movement safety** (`Unit.integrateSafely`): every order's direct fallback (`directStep`) only moves when
  the segment ahead is walkable; `integrateSafely` validates the step, slides along one axis when a wall blocks the
  diagonal, and if the unit starts on a blocked cell only moves toward the nearest walkable point (24 m world-space
  search). GATHER / DELIVER /
  BUILD use `directStep` (never integrate `pos` inside the order handler) and interact at
  `target.radius + 1.4–1.6`: the old fixed 2.4 range forced workers into the building footprint. This changed the
  simulation, so `REPLAY_VERSION` is 7. Guarded by `tests/e2e/movement-safety.spec.ts`.
- **Pathfinding to a blocked goal** (`Pathfinder.pathfind`): a destination inside an obstacle (your own
  building, a resource node) is not traversable. `nearestWalkable` alone is not enough — it can return an
  isolated walkable pocket and A* then fails, silently dropping move-to-building orders. `pathfind` now accepts
  any cell within `GOAL_PROXIMITY` of the original goal cell. Keep that when touching goal handling.
  A move order must still cope with an empty route from a blocked **start** cell: `Unit.updateMove` (used by
  MOVE and, on an empty path, ATTACK_MOVE) only completes within `MOVE_ARRIVAL_DIST` of the target and otherwise
  re-paths or heads straight for it, so a unit does not freeze in place while a route exists.
- **Move order to water** (issue 400): clicking the sea next to a fishing bank (or the far bank) must not leave
  the unit busy forever. `InputController.groundGoal` (click and minimap) and `Unit.resolveMoveGoal`/
  `issueGroupMove` replace a **water** destination with the nearest walkable point in the unit's reachable
  pathfinding component (`UnitContext.nearestWalkable(x, z, fromX, fromZ)`), so the marker and the order agree;
  with a valid component the search never falls back to the far bank, and an embedded unit still gets the
  whole-map escape. Do **not** clamp other blocked goals (a building, a resource): `Pathfinder.pathfind`
  already accepts any cell within `GOAL_PROXIMITY` of them, and snapping those changed AI paths. When there is
  genuinely no route, `Unit.updateMove` warns and **ends** the order after `NO_ROUTE_GIVEUP` (clearing the path)
  instead of keeping it queued, which used to hide the unit from the idle-worker button. `Unit.issueOrder`
  copies the order per unit, because the resolved goal is per component and the command (and its recorded
  replay) is shared by the whole selection. The command semantics changed, so `REPLAY_VERSION` is 29. Guarded
  by `tests/move-orders.test.ts` and `tests/e2e/move-orders.spec.ts`.
  Two related traps: `Pathfinder.rebuild()` (on obstacle removal, e.g. a razed building) restores the grid from
  a stored `terrainBlocked` mask — filling with 1 would silently turn water **or too-steep** cells back into
  walkable ground (`bakeTerrain` marks both: height below the waterline, or a slope above `MAX_WALKABLE_SLOPE = 0.5`,
  the same limit `Game.canPlace` enforces so anything buildable stays reachable; the slope formula is the shared
  `terrainSlope` in `src/util/math.ts`).
  And `Unit.updateAttack` closes in directly whenever its route is **exhausted** (`pathIdx >= path.length`), not
  only on an empty route: a building's goal cell is not walkable, so the path can stop a couple of cells short
  and a melee unit would otherwise stall out of range (worst with a tight cluster).
- **Fishing grounds and the harvest ledger** (issue 378): a fishing node sits in water, so the approach check
  must let the line of sight cross water (`ApproachOptions.allowWater`) while the stand point stays on walkable
  land; without it `reachableToNode`/`findApproachPath` reject every bank and `tryAlternativeGatherNode` can
  never run. Procedural fishing banks are placed at pathfinder cell centres and must expose
  `FISHERS_PER_GROUND` stand cells in the main component; mission layouts can pin authored banks
  (`MissionLayout.fishing`), which are validated against the same capacity rule. A
  group ordered to fish is spread over nearby banks (max `FISHERS_PER_GROUND` each) and each fisher gets a
  rotating stand cell, so eight workers do not pile on one point. Abandoned gather orders (no route or the
  movement watchdog) deliver a carried load and remember the failed bank for a short grace window. Act
  `gather` objectives can read the monotonic `Game.harvested` ledger by node kind (`ObjectiveDef.fromNode`)
  instead of the resource balance, so spending food never rewinds progress. Authored sites can name their
  carved river channel (`AuthoredHeightField.river`) and coastline (`AuthoredHeightField.coast`);
  `Terrain.isSea` keeps guaranteed fishing grounds on the marine side and `Terrain.isRiver` rejects the channel.
  Caral's banks are sea-only because the Supe is dry most of the year, so `spawnFishingNearShore` requires
  `isSea` and the layout has no river anchors (issue 382). This changed the simulation, so
  `REPLAY_VERSION` is 23. Guarded by `tests/fishing-grounds.test.ts`, `tests/gather-retarget.test.ts`,
  `tests/pathfinding.test.ts` and `tests/e2e/campaign-playtest.spec.ts`.
- **Spawn points must share a walkable component**: `Game.spawnPointAround` tries several angles/radii
  around a building and keeps only cells in the main component (or the rally point's component), falling back
  to `nearestWalkablePoint(..., cols, component)` over the whole map. Initial units (`mainComponentSpot`),
  trained units and scripted reinforcements all use this rule so a unit is never born in a pocket sealed by
  houses, trees or props. `Pathfinder.mainComponent()` caches the largest component per grid revision. This
  changed spawn positions, so `REPLAY_VERSION` is 10. Guarded by `tests/e2e/spawn-component.spec.ts`.
- **Model geometries and textures are shared/cached** (`sharedGeo`, `bakedGeoCache`, `texCloneCache` in
  `ProceduralModel.ts`). `disposeModel()` only frees materials; **do not** dispose geometries/textures by hand nor
  reuse them by mutating `repeat`. To clear everything use `clearModelCaches()`. The separate glTF asset cache
  is the exception: `clearModelAssets()` is its explicit owner and disposes its geometry/material/textures, but
  only after every rig released them.
- **`UnitContext` is a single shared instance** created in the constructor (`Game.unitContext`). Do not rebuild it
  per entity/frame.
- **The unit spatial hash is rebuilt once per frame** (`Game.rebuildSpatial`). If you move units after that point,
  `unitsNear`/`enemiesNear` can be stale.
- **Campaign pace.** `CAMPAIGN_PACE` (1.5) runs 1.5 game seconds per real second at the player's 1× in every
  mission; skirmishes stay at 1. It only changes how many fixed steps a frame owes, so authored seconds, replays and
  the bots' simulated minutes keep their meaning, and dialogue stays on screen in real time.
- **Game speed is applied only in `GameLoop`** (fixed step). Do not multiply `dt` by `speed` again in `Game.update`.
- `ResourceNode.subtract()` is idempotent and depleted nodes are removed; do not decrement `amount` by hand.
- **Ground picking**: `Game.screenToWorld` must refine against the heightfield (`Terrain.getHeight`) by fixed-point
  iteration (starting from the `y=0` plane); using only the plane makes the order marker and the placement ghost
  appear **offset** on elevated terrain (error grows with slope).
- **The water plane must align with the terrain**: the terrain occupies `0..size` (not centered on the origin), so
  `Water.mesh.position` goes at `(size/2, waterLevel, size/2)`; the shader discards water over land (`discard`
  using the heightmap). Do not change this without checking map flooding.
- **Default camera `zoom ≈ 34`** (not 62): at 62 units are tiny and impossible to select.
- **Classic look by default**: no atmospheric fog (`scene.fog = null`, except under natural light: art-direction §4.4), no AO/bloom/vignette -> sharp and
  saturated (classic RTS style). `settings.cinematic` (toggle in Options) re-enables the set via
  `PostFX.setCinematic`. Tone `NeutralToneMapping` + `exposure 1.0`. Do not re-enable fog or raise exposure
  without checking that buildings are not washed out.
- **The terrain receives directional shadows** (`Terrain.ts`, B11, E1): the custom `ShaderMaterial` declares
  `lights: true` and samples `directionalShadowMap[0]` with the same PCF settings as the rest of the scene.
  Its uniform object must include `THREE.UniformsLib.lights`; without those placeholders three tries to wire
  light uniforms that do not exist and the render throws. The old hand-written `terrain_shadow_hook` was
  removed on 2026-11-16; the terrain now uses the real shadow map. Flat earth/rock/wood pieces do not cast, so
  the low-sun shadow pass stays within budget. Evidence: `review/art-pilot-*` and
  `node scripts/bench_scene.mjs --mission=m_tambotoco --assert`.
- **The terrain material weights are a CPU splatmap** (`src/rendering/terrainSplat.ts`): a deterministic
  512² RGBA texture (grass, dirt, sand, rock) built once per match from `TerrainData`; snow stays procedural by
  height. `Terrain` uploads it as a `DataTexture`. Keep the generation pure and seed-stable; #304 paints
  building/path wear into this map (`Terrain.paintWear` / `paintPath`; buildings no longer carry a rectangular
  `groundPad`). The shader combines it with the packed surface height (`_surface.a`), two
  non-integer texture scales and a low-frequency macro mask, and switches the rock albedo/normal to triplanar
  above `slope ≈ 0.45`. Terrain albedo carries AO in its alpha; `_surface` packs normal.xy + roughness + height.
  Terrain textures use `RepeatWrapping` (materials keep `MirroredRepeatWrapping`); do not reintroduce mirrored
  terrain sampling or the kaleidoscope tiling returns. A dark, low-roughness `shore` band around `waterLevel`
  reads as wet sand; keep it tied to the heightfield, not a separate mesh. Before/after evidence:
  `docs/media/terrain-ground-objects-before-after.webp` (left `main`, right this pass).
- **Terrain palettes are data** (`src/model/defs/terrainPalettes.ts`): material tints plus valley/slope/loma/
  summit bands. `HistoricalMapProfile.region` selects the palette and `SiteTerrainStyle.palette` overrides it
  (Caral). The shader mixes one band colour with the tinted albedo by `textureMix`; do not reintroduce the old
  aridity/vegetation/temperature multiplier chain. Terrain lighting shares the scene hemisphere light
  (`Terrain.setHemisphere`, fed by `Sky.getHemi`) plus the shader's sun term and procedural cloud shadow
  (not the shadow map: see the dead-hook note below). Before/after evidence:
  `docs/media/terrain-palettes-before-after.webp` (left `main`, right this palette pass).
- **Terrain faces must point up**: in `Terrain.buildMesh` the indices go `(a,c,b)` and `(b,c,d)` (not `(a,b,c)`).
  Inverting the winding makes faces point down: backface culling hides the terrain and the sky dome appears as if
  it were the ground. Verify with a vertical `Raycaster` that hits the terrain.
- **Fog of war is integrated into the terrain shader** (`Terrain.setFow` + `FowTexture.texture`), not as a separate mesh:
  that keeps it glued to the relief. `Fow` keeps the pure grid; `FowTexture` owns the GPU texture.
- **Construction opacity** (`Building.setConstructionOpacity`): when fading you must store the materials that were
  opaque and restore them to `transparent=false, opacity=1` when done. A guard like
  `if (mat.transparent === false)` makes the restore a no-op and leaves **all** buildings semi-transparent
  forever. Do not touch windows/glass/glow (already transparent by design).
- **Contextual cursor** (`Game.hoverAction` + `HUD.setCursor`): the icon is an emoji drawn in a div (`#ed-cursor`)
  that **hides the native cursor**. Do not return `'➡️'` for move (it always points the same way); return `null`
  and let the destination marker (`OrderMarkers`) indicate the point. Hover resolves **once per frame**:
  `onMouseMove` schedules `Game.flushHover` (rAF) which calls `pickScene` once and feeds both the tooltip and the
  icon (do not re-pick inside `computeHover`/`hoverAction`).
- **Picking is one proxy per entity** (`EntityView.pickProxy`): an invisible box the size of the model, tagged
  `userData.owner` (the `EntityView` owner argument is required). `Game.pickEntity` raycasts the flat proxy list
  non-recursively and resolves the entity in O(1); it does **not** walk the real meshes (~80 per unit). The proxy
  is built in the model's local frame, so anything that swaps a view (`RenderSync.rebuildBuilding`, `Game.modernizeUnits`)
  must pass the entity as the owner so the new proxy is re-tagged and not offset.
- **Models are built once, cloned per instance** (`buildModel`): a template is cached by
  `type|scale|barrel|era|civ` (plus `|late` for the late valley field only); `bakeVertexAO` bakes each part's **colour × AO into vertex colours** and
  `mergeStaticParts` merges each container's static parts **by material** (pivots stay separate so animation
  works); the instance is a `clone()` with **per-instance materials**. `mat()` keys only on the PBR params/texture
  (colour is in the vertex colours), so parts that differ only by colour share one material and merge; box UV
  repeat is baked into the geometry. Model materials are `vertexColors: true`, so every mesh must carry a `color`
  attribute (`bakeVertexAO` writes it) — a mesh without one renders black. Because geometry is shared, anything that mutates a model material per
  instance (construction fade, placement ghost tint, carry colour) is safe **only** because materials are cloned
  per instance — do not switch to shared materials without copy-on-write, and skip invisible meshes (e.g. the
  shared `pickMaterial` on `EntityView.pickProxy`) when traversing a view to tint/fade. The placement ghost
  turns vertex colours back off (`buildModelForGhost`) so its tint stays a flat silhouette.
- **Save/load** (`src/game/SaveGame.ts` + `saveTypes.ts`): a versioned JSON snapshot in
  `localStorage['peru-save']`. `Game.saveMatch()` writes it (pause menu → **Guardar partida**); `?load=1` boots a
  `Game` in load mode (the `snapshot` constructor arg skips the default spawns and applies it; the main menu shows
  **Continuar partida** when a save exists). `toSave()/applySave()` live on
  `Unit`/`Building`/`ResourceNode` (and `Mission`/`Tutorial`), so a new world-affecting field must be added there
  **and** to `saveTypes.ts`; ids are preserved with `EntityView.reserveIds`, the RNG with `RNG.getState/setState`,
  and the fog grid with `Fow.serialize/restore`. In load mode the mission briefing is skipped and its state
  (objectives/triggers/timer) is restored. Bump `SAVE_VERSION` on a breaking shape change (adding optional
  fields is fine). The AI is rebuilt fresh and projectiles are not saved.
- **Determinism & replays** (`src/game/replay.ts`): the simulation is deterministic — map/AI/spawns use the seeded
  `RNG`, the loop runs fixed 60 Hz steps, and `Math.random` is only used for cosmetics. A replay records the
  match **settings** (seed, civs, period, difficulty, victory mode) plus the player's **commands** stamped with
  the simulation step; `ReplayPlayer` feeds them back at the same steps, so re-running the seed reproduces the
  match (`Game.stateHash()` proves it). All player intent funnels through `Game.executeCommand(cmd)` — the single
  apply+record seam; route new player actions through it or they won't be captured (live input is ignored during
  playback). Skirmish matches are recorded automatically; the replay is saved to `localStorage['peru-replay']` on
  match end (or when leaving a match) and played with `?replay=1` (main menu → **Ver última repetición**). Bump
  `REPLAY_VERSION` when the command schema or the simulation changes in a breaking way.
- **Trees by instancing** (`src/rendering/TreeInstances.ts`): `InstancedMesh` of trunk + canopies per variant;
  picking is by `instanceId` (`TreeInstances.raycast` -> `pickResource`), visibility by `ResourceNode.setVisibleEx`
  (fog+LOD) and falling on chop by `startFall`. If you add a tree without registering it in the manager, it will
  not render.
- `Game.destroy()` + `clearModelCaches()` + `clearResourceCaches()` + `clearTextureCache()` release a match; call
  `destroy()` if you recreate the game without reloading the page.

## Rigged models (glTF/GLB)

Local `*.glb` files live in `src/assets/models/`. The registry (`src/rendering/modelAssetRegistry.ts`) maps an
asset id to its bundled URL, scale, yaw offset and **clip names**; the game states are
`idle | walk | walk_carry | run | gather | build | attack | eat` (`RIG_CLIP_STATES` in
`src/model/defs/modelAssets.ts`; `eat` and the fauna-only `flap` are used by fauna). A rig registers every state
its asset or variant maps. Only `idle` is mandatory; a missing state falls back to `idle`, except `run`, which
falls back to `walk` so a rig without a gallop keeps its locomotion. A requested
attack with no action logs a `[rig]` warning instead of failing silently. Death uses the rig's `Death` clip when
present (`RigInstance.playDeath`) and the shared topple/corpse FX; rigs without one freeze their current pose.

Audit of the path this pipeline mirrors: procedural templates are cached by `type|scale|barrel|civ|era`
(plus a `|late` suffix on the late-period farm),
`instantiateTemplate` clones them with per-instance materials, buildings modernize by swapping the whole model,
units animate named pivots, `disposeModel` frees only materials and `clearModelCaches` owns shared geometry.
The glTF path keeps the same split: a shared asset cache plus a per-instance skeleton/mixer clone. The Caral
worker reuses `Walk_Loop` for locomotion (playback rate follows the unit velocity), `Walk_Carry_Loop` while
delivering a load, `Farm_Harvest` for gathering, `Push_Loop` for building and `TreeChopping_Loop` for a tool
strike; `Idle_Loop` is the fallback. Post-1532 line infantry attacks with `Sword_Regular_A` (stock/bayonet),
ranged roles fire `Rifle_Shoot` (the project clip with recoil), and Andean slingers keep `OverhandThrow`. The asset has no construction clip, so `Push_Loop` is an explicit
pushing/placing abstraction rather than a literal masonry animation. The base asset's `Sword_Attack` is not
used because the worker is pre-metal; the attack uses the worker's own digging stick (a tool swing) instead. The
per-instance accessories (headband, carry bundle, digging stick) are the deliberate exception to the shared-cache rule: they
carry the variant's tint and bone attachments and are disposed with the rig. The digging stick hides while
carrying and during build work, so it never crosses the body or a placed load. The body, face, hair, tunic, skirt
and sash are shared GLB geometry/materials. The tunic and skirt are shells derived from the body with a 3–4 cm
normal offset, so `workerAttire.ts` paints the body under their posed boxes in the garment's colour
(`bodyPaint.ts`); the body is a textured draw of its own, which is why the paint survives `consolidateRig`.
Campaign heroes are the deliberate exception, and they have two draw paths. Manco is built as the dedicated
`manco_capac_hero` asset and draws the named `attire_tunic_*`/`attire_wrap_*` meshes; Túpac Amaru II (m7) has its
own `tupac_amaru_hero` asset with the outfit baked in; the other seven use the
shared worker rig, where `consolidateRig` folds those garments into one `rig:consolidated` merge and leaves the
sources on the reference layer. `heroCloth.ts` dresses both: it clones the shared tunic/skirt material and dyes it
with the commander accent (`heroClothTone`: the accent's hue, saturated and darkened into cloth range), and
re-projects the drawn geometry's UVs so the weave tiles the cloth instead of a flat atlas patch. The clones are
disposed with the view; the shared rig geometry is untouched. The body paint follows the accent through
`setClothColors`, since it was applied before `dressHero` retinted the garment. The hero is confined to the eight
Ayar (`CommanderDef.hero`); field commanders keep their uniforms. The order-driven poses are captured by
`node scripts/shots_evidence.mjs --scene=caral-worker-tasks --out=review/evidence/caral-worker-tasks`.

The mounted rig (asset id `mounted_rig`) is Quaternius' CC0 horse (`mounted_rig.glb`, built by
`scripts/build_mounted_rig.mjs` from `art-src/quaternius/horse.glb`) with five clips (`Idle`, `Walk` trot,
`Gallop`, `Attack_Headbutt` charge, `Death`). It maps `HUSSAR`/`CAVALRY` in the Viceroyalty and Republic eras: the
late-colonial rebel and the four post-colonial civilizations. Its back sits at ~1.6 m against the 1.86 m
infantry; the walk clip is a working trot and `run` switches to the gallop above the rig's `runSpeedThreshold`
(or immediately for an `attack`/`attack_move` charge). Per-asset `walkReferenceSpeed`/`runReferenceSpeed` and
the `RUN_CLIP_RATE_MAX` ceiling keep the cadence matched to the unit velocity. `src/rendering/mountedAttire.ts`
tints the coat and points per side from `src/model/defs/mountedCharacters.ts`, adds the saddle, and seats the
shared infantry body in its side's soldier uniform on the `Torso2` bone (`docs/art/character-visual-pilot.md`
§13–15); without the worker asset the horse goes riderless. There is no mounted mapping before 1532, and
`modelAssetIdsForMatch` preloads the asset for the affected periods. The SHA-256 values are in `PROVENANCE.md`. Measure it
with `yarn bench --scenario=mounted --units=4,12,24 --assert`; `yarn bench:check` includes the mounted, siege,
tank and vehicles scenarios. The mount loads as one mesh per material (eight draws, plus its shadow) and no
variant dresser touched it, so `dressMounted` consolidates it onto the horse's own skeleton — after the coat
tints and before the saddle, because the merged material borrows the first part's roughness/metalness; the
rider is a separate rig and stays out of that pass. That takes the unit from 16 to **9 draws** (one merged
horse, the saddle and the rider, plus the shadow pass), and the merged mesh casts the whole horse, so the
shadow reads ~15.3k triangles per unit against the unchanged 15.5k budget (14.7k with the single-material
body shadow).

The siege rig (`siege_rig.glb`, #241b) is the project-authored companion for `ARTILLERY`, `MORTAR` and
`TANK`: a 33-bone rig with hidden cannon/mortar/crew/tank groups, four clips and per-culture palette variants
(`src/rendering/siegeAttire.ts`). Cannon/mortar show the two crew figures and one weapon; the tank shows only
the vehicle. It maps post-1532 artillery and mortars for the four post-colonial civs plus the m7 late-colonial rebel
cannon/mortar, and the contemporary tank (also used by contemporary cavalry) for República. No siege weapon is mapped before 1532. The source is
`art-src/blender/scenes/siege_rig.blend` (Git LFS); the meshopt GLB and SHA-256 are recorded in
`PROVENANCE.md`.

The vehicle rig (`vehicle_rig.glb`, #327) covers the contemporary Republic `HUSSAR` (motorcycle), `ANTI_AIR`
(twin-gun piece) and `NUCLEAR` (six-tube rocket truck): a 41-bone rig with three hidden vehicle groups, four
clips and the modern Republic palette (`src/rendering/vehicleAttire.ts`). Only one vehicle group is visible per
instance, and no vehicle is mapped outside the Contemporary era. The source is
`art-src/blender/scenes/vehicle_rig.blend` (Git LFS); the meshopt GLB and SHA-256 are recorded in
`PROVENANCE.md`. Measure it with `yarn bench --scenario=vehicles --units=4,12,24 --assert`.

The same GLB backs the Caral **worker and scout in both genders** (`caral_worker_f/m`, `caral_scout_f/m`;
`unitModelAsset` maps `WORKER`/`SCOUT + CARAL + FORMATIVE`). It also backs the Moche/Recuay infantry in
`EARLY_INTERMEDIATE` (`moche_*`/`recuay_*`) and Chavín/Paracas in `EARLY_HORIZON` (`chavin_*`/`paracas_*`;
Paracas is also preloaded in `EARLY_INTERMEDIATE`). Chavín/Paracas retain the shared tunic and short wrap/skirt
as a presentation base, add a simple manta (longer for Paracas, so the two coetaneous cultures differ in
silhouette) and a headband, and omit the belt and Moche warrior gear; the sling is a prop whose attack uses
`OverhandThrow`. Paracas reuses this Formativo abstraction in both periods; no separate Early Intermediate outfit
is claimed. Wari, Tiahuanaco, Chanca, Chimú and Inca use the same rig in the Middle/Late Horizon: Wari adds a
pectoral, Chanca face paint on soldiers/ranged, Chimú gold ear ornaments and the Inca a red shoulder sash.
Tiahuanaco shares the diadem abstraction because its concrete garments are not documented; its bow is not
modeled and the ranged variant uses the shared sling. The Inca canesú is a simplified band (no tocapu/llawt'u)
and Chimú masks/tumi are not modeled. The
era mapping resolves Chanca and Chimú in m5/m6 even though their `CivDef` period is Late Intermediate; the
Inca scout remains the reserved chasqui variant. The female and male bodies share one 65-bone skeleton and the
clips; each instance hides the unused body/hair/outfit set. Workers use the tunic + skirt/sash
(female) or tunic + short wrap/sash (male). The Caral scout uses the same commoner tunic/skirt or wrap plus a
simple manta and plain headband, with no chasqui belt, gourd, long runner skirt or digging stick. The
`inca_chasqui_*` outfit is assigned to `SCOUT + INCA + TAHUANTINSUYO` (and preloaded for Horizonte Tardío);
it is not assigned to Caral. Scout `RIG_VARIANT_CLIPS` use `Walk_Loop` for locomotion, `Punch_Jab` for attack,
and disable gather/build. Worker attacks use
`TreeChopping_Loop`. `Jog_Fwd_Loop` and `Sprint_Loop` are exported for a future runner garment (the current
skirt clips with the high knee) but are not mapped. Human skin/hair use the shared `HUMAN_SKIN`/`HUMAN_HAIR`
constants (`src/model/defs/people.ts`); the
build script recolours both CC0 body textures while preserving the eyes, mouth and shading. Skin tone is not
documented: it is a plausible Andean representation, not a portrait.

Gender is **presentation-only**. `genderForId(id)` assigns female/male 50/50 deterministically; `Unit.gender`
selects the rigged variant or is added to the procedural `ModelSpec`. `buildModel` includes gender in its cache
key; `addHumanoid` uses it for shoulder/hip proportions, long/short hair and a light skirt for female
procedural units. It never changes stats, movement, saves or the simulation. Caral's gender division of labour
and ratio are not documented, so this is a plausible representation, not a historical claim.

The worker GLB is generated by `scripts/build_human_base.mjs`: it fetches the pinned CC0 sources, verifies
their SHA-256, rebinds both bodies/hair sets onto one 65-bone skeleton, generates the cotton garments from each
body surface and exports the clips. `Rifle_Shoot` is project-authored by
`scripts/blender/build_rifle_clip.py` (the CC0 `Pistol_Shoot` pose plus a recoil impulse) and the build verifies
its hash too. Rebuild with `yarn models:build`; record any new hash in [`PROVENANCE.md`](../PROVENANCE.md). The registry's `shadowSkipMeshes` and the shared `bodyOnlyShadows` rule
(in `rigAttire.ts`, applied by the worker, post-colonial and modern attire) keep every rig's detail meshes out
of the shadow pass (both `castShadow` and `receiveShadow`, so a later shadow-mode change cannot add them back);
`limitShadowCasters` applies the same silhouette rule to every other rig. This is what keeps the worker under
40k tris in the benchmark. Its traversal deliberately does not filter by layer, so the layer-31 sources
`consolidateRig` leaves for inspection count toward the coverage denominator although the shadow camera
(layer 0) never draws them: the 60 % is not 60 % of what casts. Dropping them is not a free cleanup — measured
with `node scripts/bench.mjs --scenario=mounted|siege --units=12` on `e8558218`, filtering by
`mesh.layers.isEnabled(0)` while keeping the rule takes the mounted horse's own shadow away (9.0 → 8.0 draws,
15,313 → 13,131 triangles); filtering plus one caster per skeleton and 60 % of the remaining casters instead
raises mounted to 10.0 draws / 15,393 triangles and the siege scenario to 19.0 / 7,116 from 13.0 / 6,066
(artillery 14, mortar 12). Only change the rule with before/after captures of the worker, cavalry, siege and
fauna rigs plus `yarn bench:check`. Recorded as ADR 0010. Measure with
`yarn bench --scenario=rigs --units=4,12,24,48 --runs=2 --steps=600 --assert`.

To add a model:

1. Put the `.glb` in `src/assets/models/` and record its source/licence/SHA-256 in `PROVENANCE.md`.
2. Add its id to `ModelAssetId` (`src/model/defs/modelAssets.ts`) and an entry to `MODEL_ASSET_DEFS`.
3. Return that id (and optional variant) from `unitModelAsset(kind, era, civ)` for the units it should replace.
   Until then the unit keeps the procedural model; the Caral worker is the reference mapping.
4. Add the id to `modelAssetIdsForMatch(period, civs)` if it must be preloaded before entities are created.
   Pass every participating civilization (the Caral worker is preloaded for Arcaico matches with Caral).
5. For fauna, return the id from `wildlifeModelChoice(species)` and list it in `wildlifeModelAssetIds(region)`;
   the llama pilot is the reference.

The loader must be synchronous at entity construction: `acquireRig()` only returns an already-loaded asset;
`boot()` preloads the list and failures keep the procedural fallback. Clips must be **in-place** (root motion
is ignored). Each instance owns its skeleton and `AnimationMixer`; base geometry/materials/textures stay shared,
while the Caral accessories own their small per-instance attachments. `Game.destroy` runs `onDestroy` hooks first,
then disposes units (and their rigs), and only then calls `clearModelAssets()`. That function defers disposal while
an asset still has live rigs, so shared resources are never freed under an entity that still uses them. `?rig=1` is
the visual harness for the pipeline. Post-1532 humanoid classes (soldier, ranged, missionary) use the same
rig with colonial/republican coat/hat/weapon variants; mounted cavalry uses `mounted_rig`, siege/tank use
`siege_rig`, while the Andean Amauta stays procedural until a dedicated asset exists.

Next iteration for the worker: a dedicated construction clip (the current build state uses `Push_Loop`), a
dedicated death clip and, if needed, a worker attack clip. The mesh/outfit pilot is closed in #116; future
historical changes must update the period dossier, the build script and `PROVENANCE.md` together.

## Rigged fauna (llama pilot)

**Inventory and selection (unchanged):** `wildlife.ts` has llama, vicuña, condor and pelican. Per-region weights
(`REGION_WEIGHTS`) and suitability gates decide the mix: llama above 2 m, vicuña above 4 m, condor above 5 m and
pelican only near water/beach; region counts are 12 (altiplano/high Andes), 10 (valley/coast) and 4 (Amazon),
with a hard `MAX_ANIMALS = 16` cap. The region comes from `resolveMapProfile` (period + civ + map type + optional
mission region); the **period does not add/remove fauna** — ambient life is a visual, period-agnostic layer. The
llama is documented from the Andean camelid herding dossiers (`docs/historia/civilizaciones/collas_lupaca.md`,
`recuay.md`); no new species or spawn rule is added.

`wildlifeModelChoice('llama')`, `('vicuna')`, `('condor')` and `('pelican')` return the project assets;
`wildlifeModelAssetIds(region)` derives the preload list from that same mapping and the region weights during
`boot()` (main resolves the region with the same `resolveMapProfile` arguments as `Game`). `Wildlife.spawn` asks
for a rig through `acquireRig`; if it is unavailable it builds the procedural animal exactly as before. The
llama, vicuña, condor, pelican and the hunt deer are project-authored models, not new species. The hunt herds
choose their model from the map type (`huntModelChoice`) and are preloaded at boot; the instanced template
remains the fallback and the carcasses stay procedural.

The **caravan** reuses the same llama with a presentation-only `caravan` variant
(`src/rendering/caravanAttire.ts`): a cargo pack, side sacks and ropes attached to the `Back` bone, so the trade
unit is no longer a bare animal. The ambient llama keeps the bare variant. Hunt herds select their species from
the map type (`huntSpeciesFor`): vicuña in the highlands, deer on the coast and jungle. A live hunt animal uses
the project vicuña or deer (`huntModelChoice`, preloaded from the map type at boot) on the same small orbit, with
a grazing pause and the idle/walk/eat clips. Past `HUNT_RIG_RANGE` (60 m from the camera) the herd drops to its
two instanced meshes, and the rigs do not cast shadows: a map like `m_lima` carries 14 hunt nodes, and their 42 skinned
animals plus the shadow pass would add ~100k triangles to a frame capped at 800k. The instanced template
remains the fallback, the pentagonal carcasses are still procedural, and the Caral ambient deer keeps
`caral_deer.glb`, whose kit now also carries a `head` part the game nods down to graze (the riparian bird's kit
turns its head).

The rig plays `walk` while it advances its deterministic orbit and stops to play `eat` on a deterministic
sinusoidal cycle per animal; walk playback follows the orbit speed. The root sits at `Terrain.getHeight`, the model
is grounded at its bind-pose feet with a 2 cm clearance, and both rig and procedural animals now face their actual
travel direction (the orbit tangent is `(-sin, cos)`, so the yaw is `-angle`).
The llama is the project-authored camelid of the existing llama species, not a new species. Rigged fauna uses
the same shared cache/clone/refcount rules as the worker; a hunt herd clones one rig per animal and releases
them on `dispose`.

A rigged **flier** is not grounded: the root circles at the template's `flyHeight` with the shared vertical bob,
plays `idle` (the condor's `Soar` loop) and switches to `flap` every few seconds; flying rigs skip the shadow pass,
as the procedural fliers already did.

Measured cost on the altiplano map at the **configured 12 animals** (direct render, shadows included): the
project llama consolidates to one mesh and **2 draw calls / 2,398 triangles per animal** (main + shadow); the
procedural set it replaced added **+60 draw calls / +17,200 triangles** for the whole mixed set. `Wildlife.update`
cost measured in-browser: **0.058 ms/step** (software renderer), well below the 16.6 ms budget. The cap remains
16; `tests/e2e/fauna.spec.ts`
covers spawn, clip states, terrain grounding, facing, procedural fallback and teardown, while
`tests/e2e/ambient.spec.ts` still verifies the procedural limbs. Evidence:
`docs/media/llama-clips.webp`, `docs/media/llama-caravan.webp` and `docs/media/llama-herd.webp` (project llama),
plus `docs/media/vicuna-herd.webp` (project vicuña), `docs/media/condor-soar.webp` (project condor) and
`docs/media/pelican-coast.webp` (project pelican), `docs/media/hunt-herd-deer.webp` (rigged coast hunt herd),
`docs/media/hunt-herd-vicuna.webp` (rigged highland hunt herd), `docs/media/caral-deer-head.webp` and
`docs/media/caral-bird-head.webp` (the Caral kits with their articulated heads); the older `fauna-llama-*` pairs
used the retired CC0 alpaca stand-in.

The project condor is one skinned mesh, **1 draw call / 1,888 triangles** (no shadow pass), the pelican another,
**1 draw call / 2,140 triangles**, and the deer a third, **1 draw call / 2,796 triangles**; a hunt node draws
its three rigged animals plus the instanced carcasses. Next iteration for fauna: evaluate per-species
LOD/update throttling at the 16-animal cap.

## Debugging / automation

- `Game` delegates input to `InputController`, selection/UI helpers to `SelectionController`, world/mission decoration to `WorldViewDecor`, opening spawns to `StartBaseBuilder`, and the simulation/render loop + save/combat plumbing to `RuntimeController`; opening spawns go through `StartBaseBuilder`.
- `src/main.ts` exposes `window.game` (and `window.THREE`) for the console and scripts.
- The app shows the **main menu by default**; enter the match directly with `?play=1` or any debug param.
  `resetGame()` reloads with `?play=1&mission=…` and clears `menu`/`load`/`replay`.
- URL params: `?play=1`, `?menu=0/1`, `?load=1`, `?replay=1`, `?seed=`, `?fog=0`, `?low=1`, `?speed=`, `?era=N`,
  `?period=N`, `?mission=ID`, `?rig=1` (mount two independent rigged-model instances for the GLB pipeline),
  `?lod=0/1` (site LOD; LOD1 by default, Caral falls back to LOD1 because its LOD0 is authoring-only), `?noloop=1` (do not auto-start the loop; tests drive fixed steps from step 0), `?cardhold=1` (keep the mission title card until clicked),
  `?fps=1` (show the debug FPS overlay, hidden by default), `?rings=all` (draw every active objective ring at full strength, overlaps included; by default only the focused goal's is bright), `?civ=ID` (force the player civilization; with
  `?period=N` it drives the geography), `?map=TYPE` (force the map type), `?intro=0` (skip the campaign
  camera flyover; `?noloop=1` skips it too) and `?cine=1` (disables the software-renderer fallback; `?low=1` wins).
- Shared `scripts/lib.mjs` (`launchChromium`, `withViteServer`, `readPng`, `classify`, `waitForHighlandKits`). Scripts
  launch Vite on a free port and Chromium with SwiftShader; they use `CHROME_PATH` or `chromium.executablePath()`.
  Run captures with `?low=1`.
- `review/` holds generated PNG/JSON (gitignored); do not edit them by hand.
- **Gameplay recordings**: `yarn record --mission=<id> --mode=clip|full` records the running game to
  `review/<mission>-<mode>.mp4` with a JSON timeline and a contact sheet. `clip` tours the opening;
  `full` plays the mission with real move/gather/build orders and no cheats, so a loss is recorded as a
  loss. It needs ffmpeg and uses the software renderer (`low=1`); expect roughly real time.
- **Release media**: `yarn shots:media` writes the curated stills to `docs/media/`; `yarn gif --gpu` stages
  Caral's works and the Chanca assault and writes `docs/media/gameplay.gif` (needs `ffmpeg`). `yarn package:itch` zips the **contents**
  of `dist/` into `review/edades-del-peru-itch.zip` (root `index.html`, relative asset paths) for `butler push`.
  It refuses a build made with an absolute `VITE_BASE`; rebuild with the default `./` first.
- **Visual regression** (`scripts/visual.mjs` + `scripts/scenes.mjs`): `yarn shots:periods` captures the 21
  representative scenes (the nine periods named in the PRP and the remaining civilization families: close-up of
  the player base; and four geographic regions: wide view) into `review/periods/` for human review.
  `yarn visual:update` writes a compact colour
  signature per scene to `tests/visual/baseline.json`; `yarn visual:check` re-captures and fails when a scene's
  mean per-channel difference exceeds `--threshold` (default 12) or any grid cell exceeds `--cell-threshold`
  (default 35). A scene that fails to boot is never written to (or accepted as) the baseline. The signature
  (`scripts/visual_lib.mjs`, unit-tested in `tests/visual.test.ts`) is a 4×4 mean-colour grid — robust to
  cosmetic randomness (tree positions, wind) but sensitive to a scene whose identity changes. Run
  `visual:update` after an intentional change; the harness is local (same machine/browser) and not wired to CI.
  Pass `--only=caral,contemporary` to capture just those scenes for a quick check (~30 s instead of minutes);
  a partial `visual:update --only=…` **merges** into the baseline (it does not drop the other scenes).

## Verification tiers

Match the cost of verification to the change (the full gate is in `AGENTS.md`):

- **Every change** — `yarn verify:fast` (~10 s): `typecheck && lint && format:check && test && build`.
- **Runtime / gameplay / recipe change** — targeted e2e specs (`yarn test:e2e tests/e2e/<area>.spec.ts`) and
  `yarn sim` (AI regression); `yarn test:e2e:smoke` for the fast `@smoke` subset, or `yarn test:e2e:fast`
  (excludes the heavy AI/campaign-completable/campaign-playtest/Caral scenario-visual/settlement/save specs).
- **Before merge** — **do not run the full suite locally**: CI owns it. `yarn visual:update` **only if the
  change is visual** (otherwise `yarn visual:check`); `yarn bench` if it is performance-sensitive.
- **Visible change** — `yarn evidence` lists the captures the diff needs (HUD, rendering, models, campaign,
  art provenance) as a PR-ready block; attach the PNG to the PR, because `review/` is gitignored. Audio has
  no screenshot: name the HUD state that triggers it and what to listen for.
- **CI** — the **fast** E2E project on `main` runs in **six shards** (~8–15 min), three of them for its longest specs, and the PR `@smoke` subset
  **sharded 2×**. The heavy specs (`ai`, `campaign-completable`, `campaign-playtest`, `caral-city`, `caral-scene`,
  `caral-worker`, `chavin-campaign`, `moche-campaign`, `wari-campaign`, `settlement`, `save`) run **nightly**
  (`test:e2e:slow`), in **six shards** by test, three of them for the playtests. A nightly failure opens or comments one `[nightly]` issue with the
  run, the failing specs and the shards that did not finish; the issue closes automatically on the next green run. The campaign playtests stay in the nightly
  for now; revisit moving `campaign-completable` to `main` once the nightly has been stable for a week.
- **E2E parallelism**: 2 workers locally (`PW_WORKERS=n` overrides) and **1 per CI shard** — the software-WebGL
  runners are CPU-bound and two workers starve them; sharding (6× full, 2× smoke) provides the parallelism.
  If a change only touches one area, run that spec instead of the suite.

## Performance benchmarks

`yarn bench [--units=50,100,200,400,800] [--scenario=soldiers|mixed|mixed-ai|mounted|siege|tank|vehicles|rigs|fauna|mixed-rigs]
[--animals=4,8,12,16] [--seed=777] [--steps=600] [--runs=3] [--profile=1] [--gc=1] [--fog=1]
[--assert] [--out=review/bench.json]` boots a match in Chromium (SwiftShader) and, per scale, measures
spawn/destroy time, simulation step time (`Game.update`), heap, A* per call, target acquisition
(`enemiesNear`) and hover-picking (`pickAt`). With `--profile=1` it installs `scripts/perf-probes.mjs`, which
adds per-step section timings (units, AI, pathfinding, rigs, FOW, HUD, particles, spatial, ...) and exact
counters without changing game behaviour. `soldiers` is the original scenario; `mixed` builds a deterministic
economy+combat scenario (workers, gather orders, soldiers, opposing attack orders, barracks); `mixed-ai` also
keeps both AIs active. `rigs` spawns N Caral workers from a clean population, `fauna` spawns N rigged llamas
(capped at 16) and `mixed-rigs` combines workers, soldiers and 8 llamas. The rig scenarios isolate the animated
groups' draw calls/triangles by rendering them visible vs hidden (shadow pass included). With the loop running and
`window.__directRender` on (bypasses post-processing so `renderer.info` is meaningful) it records FPS, frame
time (avg/p50/p95/p99), long tasks and real scene draw calls/triangles, and it isolates the cultural
landscape's draw calls (the layer rendered visible vs hidden). It **fails** (`exit ≠ 0`) when they exceed
`2 × CulturalLandscape.featureBudget` (one merged mesh per drawable feature, with room for
a main and a shadow draw; see [`docs/design/cultural-landscape.md`](design/cultural-landscape.md)). It writes
the JSON to `--out` (`review/bench.json` by default) and prints a table.

**Hardware GPU and per-pass breakdown.** `--gpu` (or `GPU=1`) drops `--use-gl=swiftshader` and launches with
ANGLE's Vulkan backend (`--gl=angle-metal` on macOS, `--gl=auto` to let Chromium choose); when the page still
renders in software the run **fails**, so a measurement can never claim hardware while using SwiftShader
(`--assert` is not required for that check, on purpose: `bench:check` must keep working on SwiftShader). The
renderer string, `software` flag and `cinematic` state are recorded in the JSON and printed. `--postfx=1`
measures the shipped frame (bloom, grading and the water refraction pass on, quality pinned high, `?cine=1`
forced) instead of `window.__directRender`; `--framing=overview|mid|close` sets the camera and `--viewport=WxH`
the canvas (default 1280x800).

Two opt-in instruments, both off by default because `bench:check` runs many rows: `--passes=1` wraps the render
entry points for 40 frames and records the median CPU submit time and draw calls per pass — `main`, `shadow`,
`refraction`, the post-processing quads and `other` (JS/GL overhead) — computed per frame, so the buckets add up
to the frame; and `--scale-sweep=1` samples the frame rate at 1×/0.75×/0.5× pixel ratio, which is the CPU-vs-GPU
discriminator: if the frame time follows the pixels the workload is GPU-bound, if it barely moves it is
submit/CPU-bound. `setPixelRatioOverride` reaches the renderer, the post-processing targets and the water
refraction target, so the sweep is valid with `--postfx` too (#458). The `QualityGovernor` is pinned
during the sample so an automatic downgrade cannot describe a different scene than the one requested.

`yarn bench:gpu` is the shorthand for the shipped frame on the host GPU
(`--gpu --assert --postfx=1 --framing=mid --viewport=1920x1080 --passes=1 --scale-sweep=1`).

`yarn sim [--seeds=777,...] [--max=1200] [--civ=chanca] [--period=4] [--metrics=1] [--sample=5] [--out=review/ai-bench.json]` is the
deterministic AI-vs-AI runner. With `--metrics=1` it records first soldier/first attack/first barracks,
workers/military/buildings created, gathered resources, losses, pathfinding requests/failures, AI percentiles
and a sampled timeline (idle/blocked workers, stuck units, army, resources) without changing behaviour.

`yarn qa:checklist [--mission=<id>]` generates the human playtest checklist from the mission defs (objectives,
optionals, fires, prepared strikes, withdrawals) into `review/qa-checklist.md`; it is the manual tier described in
[`design/human-playtest.md`](design/human-playtest.md). It fails when a mission has no required objective or is
listed twice.

`node scripts/bench_scene.mjs --mission=<id> --gpu --frames` measures **the frame the player actually sees** in a
mission (loop running, post-processing on, `QualityGovernor` pinned, 2 s of rAF samples) at the pinned framing,
next to the structural draw-call/triangle counts; `--direct` removes post-processing and water refraction and
`--no-refraction` removes only the water pass, which is how the per-pass cost is attributed
([`performance-audit.md`](development/performance-audit.md) §"Campaña en GPU real"). `--attribute` adds a
per-group split of the same scene (units, unit shadows, landmark, terrain) by hiding one group at a time, and
`--shot=<file>` saves the measured frame as a PNG for the PR evidence.

`yarn bench:check` runs the rig/fauna/mixed budgets with `--assert`: it fails when a worker, animal or vehicle exceeds
its structural draw-call/triangle budget, when a rigged entity silently falls back to the procedural model, or
when the mixed scenario's simulation p95 exceeds one frame (16.6 ms). It also asserts the ground-cover instance
cap (16000) and chunk count. The budgets are machine-independent;
FPS is not asserted because SwiftShader is not representative of a GPU, so FPS numbers only mean something with
`--gpu` on a machine that is otherwise idle (the JSON records the host `loadavg`).

The full audit with 50/100/200/400/800 results, 20 AI seeds and the prioritized issue list is in
[`docs/development/performance-audit.md`](development/performance-audit.md). It records the baseline and the
follow-up after #121 (component reachability cache, stuck-order give-up and the corrected `blockedWorkers`
metric), plus the #118 rig/fauna budget (the llama's four materials consolidate to one mesh and 2 draw calls per animal). Reference run from
the audit environment (i7-13700, `CHROME_PATH` SwiftShader, `?low=1`, seed 777):

| units | spawn ms | sim ms/step | heap Δ/loop MB | A* ms/call | target µs/call | pick ms/call | frame ms (avg/p95) | draw calls | triangles | heap MB |
| ----- | -------- | ----------- | -------------- | ---------- | -------------- | ------------ | ------------------ | ---------- | --------- | ------- |
| 100   | 38       | 0.6         | ~6             | 0.11       | 1.3            | 0.05         | ~611/908           | ~3.9k      | 2.8M      | 53      |
| 300   | 69       | 0.8         | ~12            | 0.10       | 0.8            | 0.12         | ~906/1314          | ~10.8k     | 7.4M      | 70      |
| 500   | 99       | 1.0         | ~8             | 0.09       | 1.0            | 0.16         | ~937/1654          | ~17.3k     | 11.7M     | 91      |
| 1000  | 190      | 1.7         | ~20            | 0.09       | 1.0            | 0.27         | ~1488/2557         | ~34k       | 22.8M     | 115     |

Reading (historical `soldiers` scenario): the **mean simulation, pathfinding, target acquisition and picking are
cheap** (≈0.6–1.7 ms/step up to 1000 units). The 2026 audit's `mixed` scenario shows the caveat: the **mean** is
still low (3.9 ms/step at 800 with probes), but the **p99** reaches 15–18 ms because of rare A* searches. The
AI economy could deadlock on unreachable resources before #121; #121 reduced the search storm and stuck orders
but did not close PATH-1 (no per-frame budget/queue yet). See
[`docs/development/performance-audit.md`](development/performance-audit.md) for the current percentiles and the
20-seed AI results. A* in the table is a random-map sample, not a scaling result; hover-picking is ~0.3 ms/call at
1000 after moving to one pick proxy per entity and a single resolve per frame. Draw calls at 1000 fell from the
original **~81k baseline to ~34k** (‑58%; the previous merge step was ~56k, so this step is ‑39%), by merging each
model's static parts by material and baking part colours into vertex colours. ~34 per unit remains (the shadow
pass roughly doubles them, and units still have no instancing) — reaching ~15-20 needs **instancing** (or
collapsing per-part PBR params), which is not done. Frame time is dominated by the software renderer, so use draw
calls as the actionable signal. Those are 2026-10-20 SwiftShader numbers on the audited commit; the on-GPU run of
2026-11-13 (`--gpu`, the same `mixed` scenario) measures **8–10 draw calls per unit** at 100–500 units and
**17 with post-processing**, so read the ~34/unit figure as history, not as today's rate
([`performance-audit.md`](development/performance-audit.md) §"Render en GPU real").

Post-processing is **off** in these runs (`?low=1`). The cinematic set (default on) adds bloom/grading (and contact shade under natural light) and,
when quality ≠ `low`, one extra full-scene pass for water refraction — the `QualityGovernor` drops to `low`
(disabling refraction) when the frame rate stays below its threshold, so measure on a real GPU before drawing
conclusions from the SwiftShader numbers above.

## GitHub Pages

The game is published as a project site at
<https://joseamaya.github.io/edades-del-peru/> (the itch upload is deferred).
`vite.config.ts` accepts `VITE_BASE` and defaults to `./`, so the itch.io zip keeps
relative paths. For the GitHub Pages project site, build with:

```bash
VITE_BASE=/edades-del-peru/ yarn build
VITE_BASE=/edades-del-peru/ yarn preview --port 4174
```

Open `http://localhost:4174/edades-del-peru/?mission=m1_caral&seed=777&fog=0&low=1&noloop=1`
and confirm that `draco_wasm_wrapper.js`, `draco_decoder.wasm`, GLB files,
`media/` and `mods/` return 200. Assets under `public/` must resolve through
`src/util/publicAsset.ts`; do not hardcode `/draco/` or other root paths.
`public/draco/` ships only the WebAssembly decoder (`draco_wasm_wrapper.js` + `draco_decoder.wasm`):
the pure-JavaScript fallback `draco_decoder.js` (0.7 MB) was dropped because every supported browser
has WebAssembly, and Three's `DRACOLoader` only fetches it without WebAssembly. Three's module also
embeds its own decoder URLs, so Vite emitted a second copy under `dist/assets/draco_*`; the
`prune-bundled-draco` plugin in `vite.config.ts` drops those assets (1.25 MB) while the game keeps
calling `setDecoderPath(DRACO_DECODER_PATH)`. The plugin aborts if `public/draco/draco_decoder.wasm`
or the `setDecoderPath` call disappears.
The manual `GitHub Pages build (manual)` workflow produces a downloadable `dist`
artifact with the project base and checks the Draco files; it does not deploy.
The `Deploy GitHub Pages` workflow is the explicit release path. Pages is now
enabled and the live site is <https://joseamaya.github.io/edades-del-peru/>. The
artifact and live URL were smoke-tested on 2026-10-30; see
[`docs/design/release-candidate.md`](./design/release-candidate.md).
The SEO surface (canonical URL, metadata, sitemap, robots, OG image and the
static content page) is documented in [`design/seo.md`](./design/seo.md); keep
every canonical reference in sync with the deployment.

## Anonymous play statistics

`src/game/playStats.ts` reports each campaign match of the published site to Supabase: on start, once a minute, on
the ending and when the page goes away. It reads the game from outside the simulation, so it never affects saves,
replays or the state hash. Each match is one row, identified by a random id per browser.

- **Setup:** run `supabase/play-stats.sql` in the project's SQL editor, then set the repository variables
  `STATS_URL` (`https://<project>.supabase.co`) and `STATS_KEY` (the **publishable** key, never the secret one).
  Only `Deploy GitHub Pages` passes them to the build; any other build reports nothing and hides the option.
- **Access:** the public key can only call `record_play`. The table and the reports live in the `stats` schema,
  which the API does not expose: read them in the dashboard (`select * from stats.by_mission`, `stats.stuck_at`,
  `stats.by_day`, `stats.by_source`).
- **Not counted:** debug URLs, automated browsers, replays, and players who opted out in Opciones or through their
  browser's do-not-track signal. Reports can be forged by anyone who reads the page source, so treat them as trends.
- **Links:** tag shared links with `?ref=tiktok` or `?ref=instagram` to tell them apart in `stats.by_source`.
- A field added to `PlayReport` needs its column in the SQL file and its line in the privacy note of
  `public/acerca/index.html`.

## Colonial site conversion (2026-11-25)

The colonial sites (`colonial_site`, `lima_site`, `miraflores_site`, `cusco_junta_site`) now draw the
colonial Blender kit and hide the old `colonial_church` GLB. Three traps:

- **Phase.** `ArchitectureCity` keeps its own phase; `Game.setSitePhase` must forward it to every kit city,
  or the city stays in its first phase (the traza) after the mission advances.
- **Headless.** `spawnAuthoredSite` is renderer-only, so a site that opts into `simulationCollision` is also
  blocked in headless matches through `applyHeadlessSiteCollision`; the other sites keep their
  renderer-only blockers until they are converted.
- **Life.** `ColonialLife` receives `drawHouses = false`; the kit owns the buildings, and the overlay keeps
  the founding traza, the stalls and the people.
