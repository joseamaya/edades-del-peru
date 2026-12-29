# The model-mission pattern

How to rebuild a campaign mission to the standard of **Caral (`m1_caral`)**, the model mission of La Senda
del Sol. Caral's own design and status live in [`caral-model-mission.md`](./caral-model-mission.md); this
document turns what was built there into a repeatable method for the other missions (Chavín, Moche–Recuay,
Wari, the Inca, Viceroyalty and Republic missions).

The gates a finished mission must pass are in [`campaign-quality-bar.md`](./campaign-quality-bar.md); the
pedagogical rules are in [`campaign-experiences.md`](./campaign-experiences.md). This guide is the "how";
those two are the "what" and the "why".

## 1. Principles

1. **Live the period, not the ruins.** The map shows the place as it was in use at the mission's date:
   inhabited, painted, farmed. A ruin is never the setting of a mission set while the site was alive.
2. **One historical problem, one mechanic.** Each mission has a mechanic that belongs to its problem
   (Caral: valley cotton becomes the coast's nets, and the drought ends the city). Avoid
   `gather + build + survive` under a new name.
3. **The documented outcome is the ending.** If the history ends in abandonment, conquest or defeat, the
   mission ends there too, framed as history rather than as the player's failure. Missions whose documented
   ending is a retreat or a resistance set `MissionDef.outcome`; the result screen then reads
   `RETIRADA CUMPLIDA` / `RESISTENCIA CUMPLIDA` and omits the kill tally.
4. **History is not invented.** Every name, date, building and event comes from `docs/historia/`. Where the
   sources are silent, use an assumption that is labelled (dossier certainty table, art manifest
   `confidence`). With no known rulers, the narrator is an anonymous voice of the community.
5. **Chronology guards.** No firearms, horses, vehicles or engines before 1532 and no sci-fi in any era
   (`docs/historia/atuendos.md`).

## 2. Mission structure: one mission, several acts

Target length 30–40 minutes; it is a target, not a gate. A mission that cannot reach it without padding
records its measured path and the exception in its design document. Acts are sequential objectives inside one
`MissionDef` (`src/campaign/defs/missions/<id>.ts`), not separate missions.

- **Acts**: each act teaches one game system and one historical idea. Its objectives start
  `hidden: true` (except Act I's) and are revealed by triggers when the previous act completes
  (`requires`, `objective` effects). The briefing filters hidden objectives so later acts stay a discovery.
- **Chapter cards**: an `act` trigger effect opens a card (kicker, title, text, `image`) between acts; the
  mission clock and the tutorial wait until the player closes it. Acts II–IV open with one; Act I does not, since
  the briefing has just set the scene, and a card a few seconds later repeated it. Anything only Act I's card
  told (a date, a fact, a hint) belongs in the briefing or the opening dialogue (`tests/campaign.test.ts`).
- **Optional objectives**: `optional: true` goals for exploration and depth (Caral: visit the Huaca de los
  Ídolos, tour the six pyramid complexes, call an assembly). They never gate victory and are summarised in
  the epilogue.
- **Objective kinds** (`ObjectiveKind` in `src/campaign/types.ts`): `deliver` with a `heritageId` (hand
  materials over at a monument's field card; offerings and trades use it), `hold`, `reach`, `inspect`,
  `canal_open`/`canal_closed`, `research`, `supply` (a caravan arrival unloads goods into a centre) and the
  classic `build`/`gather`/`survive`. A `hold` may also
  `consume` a resource per second and a total of `materials` while it advances, so an empty store pauses
  construction instead of resetting it. A workshop turn (Moche's ceramic, textile and metal batches) is a
  `hold` with `awaitsCall` and `workAt`: its button and progress live in the workshop's own panel and it
  advances while the finished workshop stands, with no crew ring on the ground. Prefer ones that need the
  mission's mechanic.
- **Monumental project** (Caral's Act III; reuse it for any phased monument): a `gather` with a `stockpile`
  collects the materials in the stores by ordinary gathering (they count at the drop-off); a first `hold`
  with `awaitsCall` and `startsAt` puts «Iniciar construcción» on the monument's card, enabled only once the
  stockpile is complete; then one `hold` per phase with `consume.materials` and `raisesPhase` grows the
  monument while the crew works. Call it a «proyecto» or «obra monumental», never a «maravilla». The site
  starts empty (a phase before the first platform) so nothing of the city stands before the economy exists.
- **Narration**: `MissionDef.narrator` names the speaker of every `dialogue` effect. Never "Comandante"
  for a society with no known rulers.

Caral's acts, as a reference: I Áspero, the fishing village → II the Supe valley (fields, canal, communal store,
cotton nets) → III building the Pyramid Mayor in phases → IV the drought, the sealing and the departure.

## 3. The map: a geographic transect

- **Scale**: a model mission uses a **256 m** map and painted ground sampled every **2 m**
  (`GROUND_SIZE = 128` over 256 m). A worker must cross it in **120–160 s**; the 256 m missions use
  `MissionDef.unitSpeedScale: 0.75` (1.8 m/s, ≈2:22): the transect still reads as travel, but walking no
  longer drags (the 0.5 of the first pass, 3:33, felt slow in play). The 320 m exceptions use 0.9 and keep
  the crossing at ≈2:28. Any exception is documented here, and `tests/campaign-scale.test.ts` enforces the
  numbers for the missions listed as model missions.
- **Who walks faster** (`src/game/campaignSpeed.ts`, every mission): people on foot move 15 % above
  `unitSpeedScale`, at a brisk walk (`briskWalk.ts`), so the real crossing is ≈2:04 on 256 m and ≈2:09 on 320 m of
  game time; the ≈2:22 and ≈2:28 quoted in each mission's document are the plain scale, which a loaded worker, a
  mount, a gun and a llama train keep. A scout tops out at 6 m per real second.
- **Exception: the 320 m maps (Yahuar Pampa, then Caral, Chavín, Moche, Wari, Tambotoco, Cusco 1536, Vilcabamba and La Guerra Civil).** A playtest of the 20 missions found the 256 m
  maps were not short of room: every mission leaves 52–79 % of its walkable ground more than 40 m from any objective,
  and the farthest objective is already a 50–105 s march. Yahuar Pampa, a pitched battle on a plain whose
  points span almost the whole width, was the first trial at 320 m: the field and every position authored on
  256 m stretch by 1.25 (`YAHUAR_STRETCH`, `yahuarPoint`), while buildings, units and the kit offsets
  round each anchor keep their size, and `unitSpeedScale: 0.9` keeps the crossing at ≈2:28. Its painted
  ground stays at 128 samples (one every ~2.5 m). Caral followed on 2026-12-09 with the same recipe
  (`CARAL_STRETCH`, `caralPoint`, `caralCityPoint`; the river, coast and fords stretch in `sites.ts`, the
  heightmap keeps its 257 samples over 320 m), and used the extra room for the documented residential
  sectors, Áspero's other huacas and Pueblo Nuevo rather than for longer walks. Chavín uses the same
  recipe (`CHAVIN_STRETCH`, `chavinPoint`, `chavinLength`) and `unitSpeedScale: 0.9`; its 2026-12 redesign
  rebuilds the mission from the community up (Kembel's five-stage sequence compressed into four acts,
  with the drainage canal and the late plazas). Wari followed on 2026-12-12 with the same recipe
  (`WARI_STRETCH`, `wariPoint`, `wariLength`), using the room for Conchopata, the capital's sectors and the
  Cerro Baúl enclave instead of longer walks. Tambotoco is the first 320 m map **authored natively at
  320** (`scripts/build_tambotoco_heightmap.py`, 161 samples over 320 m): its geography was rebuilt from
  the south-west origin to the north-east valley, so there was no 256 m transect worth preserving. Cusco 1536
  followed on 2026-12, also natively at 320 (`scripts/build_cusco1536_heightmap.py`): the shared Cusco
  composition keeps its absolute 256 m anchor, so the extra land is new geography around the city. Vilcabamba followed on 2026-12-14, also
  natively at 320 (`scripts/build_geographic_heightmaps.py`, 321 samples over 320 m): its historical core
  keeps its absolute positions and the extra land grows the expedition's approach and the retreat
  corridor, so there was no 256 m transect worth stretching. La Guerra Civil followed on 2026-12-21, also
  natively at 320 (`scripts/build_quipaipan_heightmap.py`, 321 samples): it moves the shared Cusco
  composition to the map's north-east (`QUIPAIPAN_CUSCO`) and lays out Sarmiento's road, river, ford, bridge,
  ravine and plain, with water as the only barrier between them. Extend the stretch recipe to other missions
  only after playing it. La Guerra del Norte is the only 400 m map (`scripts/build_chimu_heightmap.py`,
  321 samples, `unitSpeedScale: 0.91`): a recorded match showed two of its four valleys 16 m apart, a march of
  seven seconds, so its valleys were set 60 m apart or more.
- Build the heightmap with a per-mission script (`scripts/build_<site>_heightmap.py`), like
  `build_caral_heightmap.py`: a compressed transect that reads in order (Caral: sea → beach and Áspero →
  wetlands → valley → desert terrace with the city → foothills). Real distances are not to scale; the
  sequence is.
- Paint ground zones in the same script (Caral's `CARAL_GROUND` RGBA weights, read by
  `TerrainData.getAuthoredGround`): beach, marsh, floodplain, terrace, rock. Trees, reeds and ground cover
  only grow where the paint allows.
- Give the land real relief with `scripts/terrain_lib.py` (Caral first, 2026-12-18): warped ridged noise
  on the hills that frame the transect, droplet and thermal erosion for gullies and scree, and a gentle
  swell on open ground. A protect mask keeps the authored shape wherever the mission needs it (the city
  terrace, the river and its fords, the beach, resource sites); erosion may cut at most `MAX_CUT` and fill
  `MAX_FILL`. The paint then reads the eroded relief (slope, curvature, flow): rock on steep faces and
  crests, pale sand down the gullies and the dry washes, scree at the foot. Such a map may paint its ground
  on 256 samples (~1.25 m on 320 m) so the paint follows the gullies. Check walkability before and after:
  every objective, resource and spawn must stay connected.
- Give each ground material a regional variant where the photo set reads wrong (`terrain.variants` of the
  site, packed slots in `scripts/terrain-textures.json`): the generator writes `ground.variant`, the share of
  each painted material drawn with its variant. Caral: desert gravel on the dry earth, river cobbles in the
  washes and gullies, layered rock on the hills. Variants change only the look; seasons, footpaths and
  ground cover keep reading the four base weights. The materials live in two texture arrays
  (`src/rendering/terrainLayers.ts`, nine layers), so a site may add variants without new texture units.
- Scatter rocks from the same relief (`heightField.rocks`, `src/rendering/terrainRocks.ts`): outcrops on
  crests and steep faces, boulders on the hills, stones at their foot and down the gullies, only where the
  protect mask leaves the ground open. They are visual only; a building or road painted on the ground hides
  the rocks under it.
- Turn on relief shading for the site (`terrain.shading`): `cavity` darkens gullies and slope feet from the
  mesh's curvature and lifts crests, `rockSlope` shows rock from about 20 degrees, `wetBank` darkens and
  glosses the low banks of the authored river, `meadow` breaks the grass into green, straw-dry and worn
  bare-earth patches (greener by the river). Off by default, so a site that does not ask keeps its look.
- Give the valley floor its cover (`vegetation.groundCoverWeights` in the mission's `mapOverrides`): an
  irrigated valley is mostly grass, with low scrub (`shrub`, opt-in, no region places it) on the field
  margins; pebbles and gravel belong on the dry terrace and the beach. Caral: grass 3.4, shrub 0.45, pebble
  0.14, gravel 0.12, inside the shared 16k ground-cover budget. With `vegetation.coverStyle: 'caral'` the
  tufts become fans of blade cards from a texture atlas (`scripts/art/build_grass_cards.py`: lush, dry-tipped,
  straw and short grama; the dry kinds follow the meadow's dry patches) and the shrubs are the Blender kit's
  chilca and pájaro bobo (the wet ground takes the pájaro bobo), each over a soft contact shadow.
- Give the site its own water palette (`terrain.water` of its site in `src/model/defs/sites.ts`) and fords where units
  must cross.
- Carve a river as a river, not a trench: let its width breathe, leave its low water snaking between
  alternate cobble bars with a deeper thalweg (Caral: `channel_shape` in `scripts/build_caral_heightmap.py`),
  and give it `terrain.water.river` (its path and half-width, silty colours, speed). The water shader then
  draws it calm, with ripples streaming downstream in river coordinates (`src/rendering/riverFlow.ts`),
  riffle foam over the shallows and a bed that shows through at the edges; the sea keeps its waves.
- Keep the start base clear and reachable; check the walkable path from base to every objective.
- Vegetation and fauna are the region's own (Caral: huarango, willow, caña brava, carrizo, totora; deer,
  riparian birds, pelicans). Remove anything the botanical or zoological record does not support (no palms
  in Supe).

## 4. The site grows with the story

- The monument is built in **phases** (Caral: foundation, fill, finished, in use) through a Blender
  architecture kit (`scripts/blender/build_caral_architecture_kit.py`, one LOD0/LOD1 GLB per piece and
  phase) and a phase effect (`site_phase` → `Game.setSitePhase`). Other monuments appear with their phase
  (`CARAL_HERITAGE_SINCE`), and only block and answer clicks once they stand.
- The city starts as it was when the mission begins (Caral: empty terrace, Áspero already standing), not
  fully built.
- **Living details**: smoke, fires, people, seasonal events (Caral: cooking smoke, the sacred fire, fair
  tents once the city is in use, allied hamlets). Presentation only, no gameplay cost.
- **Environmental events** that tell the ending (Caral: the `drought` effect dries the terrain splat,
  lowers the water, turns the haze dusty, halves harvests and kills a third of the riverside trees). A
  loaded save restores them without re-applying their losses.

`site_phase` and the environmental events are generic now: a per-site `SitePhasePlan` orders the phases
(Caral and Chavín use it) and `{ type: 'environment', event }` starts a named event from
`src/core/environment.ts`. Do not add a new site-specific phase type or a new `startX` method; extend the
definitions instead.

## 5. Economy and units of the period

- Restrict the match to what the society had: `MissionDef.allowedBuildings`, `allowedUnits`, and the
  technologies the period knew (the tech tree is filtered to the match, `TechTreeMatch`). Caral has no
  silver, no military and no Inca andenes (its fields are chacras).
- Local resources and technologies with a historical reading (Caral: `cotton_nets` at the communal store is the
  coast–valley exchange; `caral_shicras`, `caral_trade`; the generic `irrigation_canal` is excluded because
  the canal gate already owns that bonus).
- Workers behave as the player expects: they keep working after a build (farm the new field or help the
  nearest site) and show the right tool or net for the task.

### 5a. Armies without a settlement

A battle scenario is not a skirmish with a smaller build menu. Declare the force contract explicitly:

- `start.playerBase` / `start.enemyBase` (`false` = no centre, houses or fields for that seat),
  `start.openingUnits` (`false` = no generic four workers + scout; defaults to the seat's base flag).
  The legacy `start.base` remains the player alias. A base-less seat anchors `ref: 'player'`/`'enemy'`
  on its opening spot, so authored points still resolve.
- `enemy.economy: false` skips worker management, construction, training, research and era advance;
  `enemy.attacks: false` keeps combat micro and defense but leaves the offensive to authored waves.
- An economy-free enemy with a garrison that must **hold** its post also sets `enemy.attacks: false`:
  `AI.launchAttack` sends every soldier on its periodic timer, so the garrison would march off its
  `objective: 'position'` post and the AI would override the authored columns. The flag keeps combat micro,
  defense and the 20 m scripted pursuit; it only removes the strategic offensive (`launchAttack` pulls every
  soldier toward a player building, not with the authored columns). A field battle that wants that pull as
  part of the pressure keeps the default and records the exception (Moche, Yahuar Pampa, the Inca civil war).
  The decision question is whether the authored waves alone carry the pressure or the AI's own offensive is
  part of it.
  Pair it with `start.enemyOpeningUnits: false` (per-seat; without it the enemy falls back to the shared
  `openingUnits`) to remove the generic four workers and scout: the enemy keeps its centre and houses as a
  town, but no peasants and no construction or training follow. A `reinforce` defaults to an attack-move on
  the player's camp (a relief column); a garrison that should hold a city or a headquarters must set
  `objective: 'position'`, or it walks off at the first tick. A mission whose authored wave is measured against the player's hold used to
  keep its economy (Tambotoco's old third-act test asserted that the wave damaged the hold). Since the
  2026-12 Tambotoco redesign the valley groups are a scripted garrison (`economy: false`,
  `attacks: false`) and the pressure is the hold, the occupation and the water, not an AI offensive.
  Wire the mission's `enemy.difficulty`/`aggression` — they are not the menu difficulty. Drop the generic
  economy only when the design says so **and** the pressure is already authored (Arica, Tarapacá, the Inca,
  viceroyalty, independence and republican missions): removing it without re-authoring the waves leaves the map empty. A capital or a field
  headquarters may keep its centre and houses without running a peasant economy; only a besieging army that
  feeds the siege (`m_lima`, the 1535 siege, not `m_lima_1821`, whose Callao is the besieged fortress) keeps
  it, and an already inactive enemy (Túpac Amaru's royalist city) has none to strip.
- A mission declared `outcome: 'retirada'` (Vilcabamba, Miraflores, Cusco 1536, the Junta, Breña, the
  Túpac Amaru rebellion) is not defeated by losing its camp while it still has units: its required
  objectives (the line, the leaders, the escape) decide. A required protect failing, or a required
  build/network goal left with no camp and no worker, still ends it; the baggage train is not the court.
- A scripted enemy (`attacks: false`) presses any reachable enemy within 20 m once its authored
  attack-move ends. Without this the wave stops at the edge of its firing envelope and the battle freezes;
  `tests/tarapaca-battle.test.ts` and the release playtest guard it.
- Give every enemy wave a `spawn` (entry point) and a `target`/`pos` (objective); `pos` alone is the legacy
  "spawn here" contract and must not sit inside the player's hold radius. Guard the distance in a test.
  The target must also be walkable: a column ordered into a blocked village footprint stops outside both
  firing envelopes. Tarapacá walks to a plaza edge point, not the exact centre. `campaign-contract` resolves
  both points and rejects a wave whose entry is within the spread it spawns over (`radius × √2`) plus 10 m
  of its destination, so a column cannot land inside the ring it attacks; a `position` garrison still needs
  a `spawn` clear of the spot it holds, so it deploys instead of popping in.
- A `hold` that an enemy bombardment can reach is an authored **world point**, not `ref: 'player'`: the
  reference follows the player's centre building, so razing it moves the objective mid-act (Arica). A
  supply point the player carries with them may still anchor on the player.
- A `hold` must sit where the player has to go. Anchored on the start position it finishes after its timer
  with no order at all (Túpac Amaru's supply beat); a purely timed
  `wait`/`survive` in a mission with no enemy is pacing, not a goal. `campaign-contract` rejects a hold
  within 8 m of the player start unless it is a defended position listed by name or declares
  `clearEnemies`.
- An objective that a trigger activates must be `hidden` (or `awaitsCall`): a visible goal opens with the
  mission, so the activation is a no-op and the goal can be met before its act. The same applies to
  `requires`, which only gates activation — trigger-driven, card-initiated (`awaitsCall`) or deferred — and
  never the opening state of a visible goal.
- Never gate a trigger on `{ state: 'activate' }`: the condition is true for a **pending** goal too, so the
  trigger fires in the first second (Cusco's counterattack arrived before Sacsayhuamán was touched). Gate on
  `completed` or `failed`. `campaign-contract` rejects any such condition.
- A repeating trigger that spawns reinforcements needs `maxFires`: `repeat` + `cooldown` alone runs forever
  (Lima's relief columns added ~36 men over twenty minutes). The count is saved, so a reload keeps the cap;
  `tests/mission.test.ts` covers both the cap and a save that predates it.
- A mission that narrows its buildings must narrow its techs to match. `allowedTechs` entries whose tech
  needs an institute or a smelter are unresearchable when those buildings are not allowed; the town centre
  is the one building that always stands.
- A reconquest is `reach` + `clearEnemies`: the objective stays active while a hostile unit stands inside
  the radius (`clearRadius` widens the check beyond the reach radius so a defender cannot step off and
  back). Arriving on a crest still held by ten men is not taking it.
- A `protect` goal guards its character from the moment that character is on the field, not from its act
  card: if he dies while the goal is still `pendiente`, the goal fails in the same tick and the defeat card
  names it. Otherwise the loss only surfaces when a later trigger activates a goal that was already lost.
- The player's defensive line needs an engagement envelope that matches enemy fire: acquisition uses the
  same `range × 1.15` firing slack plus a margin, and a unit that is shot returns fire from a bounded
  radius. Do not tune a mission around a mismatch of 13.2 m acquisition vs 16 m enemy fire.
- If the mission has a build objective (Lima's cabildo, the Junta's barracks), keep a small founding crew
  and the specific building; do not restore the generic town. Tarapacá has no build objective, so it can
  be a true zero-economy battle.

## 5b. Named characters

When the mission is about named people, put them on the board instead of only in the narration.

- A unit's mission `tag` doubles as the commander id (`src/model/defs/commanders.ts`): tagged units get a
  world nameplate (`CharacterLabels`) and the selection panel shows the commander's name and role. The same
  ids feed the briefing portraits and dialogue.
- Brief the whole cast the story needs; `commanders` is not limited to two figures. If a commander is the
  army's overall chief but is not on the board, keep the card and say so with `MissionDef.commanderNotes`
  ("Mando general · no en el campo") instead of adding a decorative unit.
- Lead characters need field identity, not only a tag: a hero ring/banner, an accent on the tunic or
  portrait, a `★` nameplate and a hero card in the selection panel. The name also wins outside the panel:
  the hover card and the camera-follow toast show the commander (`Game.unitNameFor`), never the unit kind
  in their place. Professional RTS leads are readable at a glance; a name over a generic soldier is not
  enough. Modern leads use `fieldCommander: true` (marker and a slight scale, no Andean hero attire); the
  Ayar keep `hero: true`.
- Mission-scoped names belong in `MissionDef.unitNames` (Arica's «Artillero del Morro», Tarapacá's
  «Defensor de Tarapacá», Miraflores' «Reservista de Miraflores», the Breña's «Guerrillero de la Breña»)
  rather than in a global archetype name: the shared republican infantry is «Defensor republicano», and a
  mission that inherits another mission's place name is a naming bug.
- If the legend loses a character on the way, stage the loss: the `memory` trigger effect retires the unit
  without a death animation and raises a named huaca at the scripted spot (`MemoryStones`).
- Never invent a likeness: nameplates and medallions say who the person is and are labelled `abstraction`
  when no attested portrait exists.
- The current cast, the hero figures and the likeness status are audited in
  [`characters.md`](./characters.md); update both documents in the same PR.

## 6. Opening, briefing and closing

- **Narrated intro** (`MissionDef.intro`, `CinematicBeat[]` with an `image` each): three beats that set the
  place and the problem. It plays over a paused world and is skipped by `?intro=0` and in headless runs.
- **Briefing** (`HUD.showBriefing` → `src/ui/MissionBriefing.ts`): the mission's art, the story and
  context, "¿Sabías que…?", sources, the facts sheet and the visible objectives. Register the mission's own
  art in `MISSION_ART` (`src/ui/menuArt.ts`); a mission without art gets a plain backdrop in its campaign
  colour, never another mission's image.
- **Chapter-card and epilogue images** (`act` effect `image`, `MissionDef.epilogueImage`).
- **Images are in-engine captures** staged through the debug harness and rendered without the HUD
  (`scripts/capture_caral_intro.mjs`: RTS-camera shots and low cinematic `eye`/`look` shots). Document them
  in `PROVENANCE.md` as game captures, never as historical photographs.
- **Victory** gives a mission epilogue, the optional-achievement summary and "Continuar" to the next
  mission; the menu already lists every released mission (`seriesMissions` in `src/campaign/progress.ts`).

## 7. Tutorial

A short, non-blocking step list in `src/campaign/defs/tutorials.ts`, docked under the objectives, one step
per new action, advancing on what the player does (Caral: select, coast, house, valley, field, storage,
nets, pyramid). It never blocks input and never repeats the briefing. For mechanics that need explaining
before the player can act (a choice of victory routes, the role of a defensive battery, an optional
counterattack) use an informational `{ type: 'elapsed', seconds }` step: it advances on its own, so it
never gates the rest of the tutorial. A save restores the step by its id (legacy saves by index);
`applySave` re-renders the card when it is on screen (and hides it when the save says the tutorial has not
begun), so the shown text and the step cannot disagree
([`../media/tutorial-step-on-load.webp`](../media/tutorial-step-on-load.webp)).

## 8. Art and provenance

- New models start `reviewed: false` in their manifest (`art-src/blender/exports/...`) and are approved by
  a human review that records `reviewer` and `reviewedAt`. A rebuild exports them unreviewed again.
- Each piece states its `confidence` (documented, inferred, assumed); the dossier's certainty table and
  `PROVENANCE.md` record the evidence.
- Review aid: a contact sheet of the kit rendered with the game's own loader and materials (the Caral
  review used a one-off script in `review/`).

## 9. Performance

- Add the mission's opening view to `scripts/bench_scene.mjs` and, for missions whose late game fills the
  screen, a `--stage=late` view; `yarn bench:check` asserts both. Targets: art-direction §11 (600k
  triangles; the opening also within its draw-call budget).
- Known costs from Caral: skinned units cannot be instanced (about six draws per unit in view), so keep
  rigs simplified (`scripts/simplify_human_base.mjs`) and only the body in the shadow pass; ground cover
  draws the whole map; the `dist/` budget is 40 MB since ADR 0009 (28 MB in ADR 0008; Caral left ~0.4 MB of it).

## 10. Tests

- Data tests for the mission definition, acts and triggers (`tests/caral-acts.test.ts` as the model).
- E2E: briefing and hidden objectives, act progression, the mission's mechanic, save/load of the phase and
  events, and the layout at 1280×800 and 1600×900.
- A real-command playtest that reaches victory through ordinary orders.
- `yarn verify:fast`, the mission's E2E specs and `yarn bench:check` green; the full `yarn test:e2e` before
  a release.

## 11. How an act opens

- A new act does not stop play: an `act` effect puts its date and title on a plaque under the top bar for 5.5 s and
  the narrator tells its text in the dialogue. Name another `speaker` when the narrator is a person of the story
  (Cusi Yupanqui, Atahualpa): nobody tells their own deeds in the third person.
- `pause: true` keeps the full-screen card that stops the clock. At most one per mission, for a jump of months or
  years, a night that falls or the end of a war: Caral's crisis, Pachacútec's years, the siege of 1781.
- Keep the text under about 200 characters, and shorter when the enemy is already coming. An order or a warning of
  the same moment goes before the `act` effect, so it is read first.

## 12. Checklist

| Area        | Done when                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------ |
| Dossier     | `docs/historia/campanas/<mission>.md` lists sources and a certainty table for every element shown      |
| Design doc  | `docs/design/<mission>-model-mission.md` with acts, geography, open items (copy Caral's layout)        |
| Acts        | Hidden objectives per act, plaques (one `pause` card at most), optional goals, documented ending       |
| Narrator    | `narrator` set; no invented names or titles                                                            |
| Map         | 256 or 320 m (§3), painted ground every 2 m, crossing 130–160 s, transect script, fords, native plants |
| Site        | Phased kit pieces, phase effect, monuments appear and block by phase, living details                   |
| Economy     | `allowedBuildings`, `allowedUnits`, period techs only, the mission's own mechanic                      |
| Intro       | Three narrated beats with captured images; chapter-card and epilogue images                            |
| Briefing    | `MISSION_ART` registered; facts, objectives and sources read well                                      |
| Tutorial    | Step list for the new actions, non-blocking                                                            |
| Cast        | Story characters tagged as units, named in the world and in the briefing; losses staged                |
| Art         | Manifests with `confidence`, human review recorded, PROVENANCE updated                                 |
| Performance | Opening (and late) view in `bench_scene.mjs`, budgets pass, dist under 40 MB                           |
| Tests       | Data, E2E and playtest; `verify:fast` and the mission's E2E green                                      |
| Quality bar | Its gold-master table in `campaign-quality-bar.md` filled with evidence                                |
