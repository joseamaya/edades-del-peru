# Tarapacá 1879 — model mission

**Mission:** `m_tarapaca` · **Campaign:** La República · **Period:** Republic (1879) ·
**Status:** implemented, covered by real-order specs and art-accepted (the Republican kit draws the site since 2026-11-25); pending a human no-cheat playtest.

## Historical problem

After the naval campaign, the Peruvian army held Tarapacá without cavalry or artillery. Three Chilean
columns attacked the village and the quebrada in echelon; Pachica sent reinforcements and the Peruvians
captured guns. It was a tactical victory that did not save the province: the army retreated 200 km to
Arica. Sources and certainty: [`docs/historia/campanas/tarapaca.md`](../historia/campanas/tarapaca.md).

## Acts

The mission follows the Caral four-act pattern (2026-12-07): an act plaque (`model-mission-pattern.md` §11) opens each act, the later acts'
objectives stay hidden until they start, and the army's own works rise as site phases through food
deliveries and worker work turns. The battle itself (the village, the heights, the afternoon) is unchanged.

1. **The village** (card `intro-quebrada`, phase `combate`). Six units hold Tarapacá for 90 s while the first
   Chilean column marches in from the east at 20 s. The army's train (six rabonas and arrieros) works the
   oasis's two chacras beside the headquarters meanwhile.
2. **The heights** (card `intro-alturas`). The second column holds the quebrada heights; the objective only
   counts once the crest is cleared and occupied. The Pachica column joins at the village when the act
   opens, and the optional Pachica link is a real march east that brings four more.
3. **The midday pause and the afternoon** (card `intro-rancho`, phase `rancho_obras`). The heights receive two
   captured guns. Carry 400 food to the rancho on the quebrada floor (`deliver`, heritage proxy
   `tarapaca_rancho`) and keep workers at it for 35 s (`hold` with `afterPhase: 'rancho'`, the crew eats 1.5
   food/s). When the army has eaten, the third column (twelve men, a gun) attacks the heights in the
   afternoon and the line holds them for 75 s.
4. **The retreat** (card `intro-convoy`, phase `convoy_obras`). Carry 400 food to the convoy on the sierra
   road (proxy `tarapaca_convoy`), make up the loads with a 35 s work turn (`afterPhase: 'convoy'`), then
   Cáceres leads the army north to the Arica road. The epilogue states that the province is lost.

## Battle contract

- `start.playerBase: false`, `start.enemyBase: false` and `start.openingUnits: false`: neither side gets a
  generic centre, houses, fields, four workers or a scout. The player roster is the authored garrison and
  its authored train.
- `enemy.economy: false` and `enemy.attacks: false`: the AI still perceives, micros and defends, but it
  never builds a town, trains or launches its own attacks. The three columns are authored waves.
- A scripted enemy (`attacks: false`) presses any reachable enemy within 20 m instead of freezing at the
  edge of its firing envelope; the authored wave keeps the offensive after its attack-move ends.
- Every wave declares a `spawn` far from its `pos` (the objective) and a `target`; nothing materialises on
  the position the player must hold. The first column enters east of the village at 20 s, the second from
  the north when Act II opens, and the third from the south-east when the heights are taken.
- `a2_alturas` is `reach` + `clearEnemies`: arriving with a Chilean still inside the 30 m clear radius does not
  take the height (the reach radius is 20 m). The old `reach` completed on arrival while ten Chileans stood on the crest.
- No settlement economy: this is a single-day battle, not a founding scenario. Nothing is built, trained
  or researched. Since 2026-12-07 the army carries its train: six workers, an authored headquarters and two
  of the oasis's chacras (`start.buildings`), with 60 starting food, so the rancho and the convoy are
  gathered; the map itself still grows no resource nodes.
- Buendía is the army's overall commander in the briefing (`commanderNotes`), not a unit on the field;
  Cáceres is the protected field commander, posted behind the line (`commanderRoles` overrides his card
  from La Breña to Tarapacá).

## Combat and engagement

- Acquisition and fire use one envelope: a ranged unit fires up to `range × 1.15` and looks for enemies
  with a 4 m margin, plus the enemy's own reach (bounded by the 6 m response radius), so a unit parked at the
  edge of its reach is still answered — and a 9 m sling answers an archer that opens fire from 11 m. Before
  this fix the defenders looked only 13.2 m while the Chileans fired from 16 m and the line died without
  returning fire.
- A unit that takes damage remembers the shooter for six seconds and returns fire from a bounded response
  radius, even outside its defensive leash; after the fight it walks back to its post.
- An `attack_move` engages at `nominal range + 2` (its historic distance) so a march still reaches its
  destination; the player's defensive stance uses the wider envelope for idle fire.
- The village footprint is walkable (`tarapaca_site.blockers: []`); the old 14 × 10 m blocker stopped the
  Chilean waves at ~19 m, outside both sides' reach, and the battle froze.

## Map and site

- 256 m coast transect, painted ground every 2 m, worker crossing ≈2:22. The battle opens in the village,
  not at a rear base.
- `tarapaca_site` hides the Arica GLB and draws the **Republican kit** ([`republic-sites.md`](./republic-sites.md)):
  the packed village plaza, the chapel with its espadaña, eight flat-roofed adobe houses, the crest parapet
  and three outcrops, and the Pachica hamlet with four houses and a stone corral. The procedural
  `tarapaca-village`, `tarapaca-heights` and `tarapaca-pachica` landmarks are retired.
- The village is the opening frame; its plaza and east street stay walkable. The houses, chapel, corral,
  parapet and outcrops block from the same layout (`tarapacaCityBlockers`), and the site opts into
  `simulationCollision`, so the headless battle blocks the same houses. The old 14 × 10 m site blocker
  turned the village into an island the columns could not enter; the kit keeps the east approach clear.
  The chapel uses an earth roof, not an intense terracotta tile that broke the adobe palette. The old rear
  base at Pachica is gone: Pachica is east along the quebrada (a real march, outside the 10 m link radius),
  and the Arica road is north (`-z`).
- `tarapaca_site` uses the mission-scoped `atacama` palette; the vegetation override removes the coastal
  broadleaf trees and keeps a trace of scrub/gravel, so the quebrada reads as desert rather than green
  coast. `resources.scatter: 0` stops the scatter pass, whose old `?? 'tree'` fallback planted ~65 lush
  trees on an all-zero resource profile. The minimap derives its bands from the same palette instead of a
  hard-coded green, so the desert reads ochre on both views.
- Own in-engine captures (`scripts/capture_republica_arc.mjs`), documented in `PROVENANCE.md`.

## Economy and cast

- `REPUBLIC` vs `CHILE`; period-locked Republic.
- No workers, no construction and no research (`allowedUnits`, `allowedBuildings` and `allowedTechs` are
  empty): the roster is eight republican defenders, three riflemen, four soldiers and Cáceres. The captured
  artillery arrives as a scripted reinforcement after the heights.
- Two captured artillery pieces arrive after Act II; four defenders arrive from Pachica when Act II opens,
  and the optional Pachica link adds four more.
- Cáceres is a protected field commander with a battle marker, posted at the rear of the village. His card
  note says «no lo lleves al asalto» and the tutorial repeats it **before** the heights, which is the
  assault that kills him if he goes: sending him with it risks the mission, and if he falls it is lost.
  Buendía
  is briefing-only. The first column is five men, the second eight and the third ten: Act I leaves the
  player a field army, and the Pachica reinforcement makes the heights winnable with ordinary orders.

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`, the pilot of `src/ui/CinemaIntro.ts`): a letterboxed film of three
  beats with centred subtitles. The quebrada at dawn (`cine-quebrada`, slow push-in); a campaign map painted
  from this terrain (`src/ui/cinemaMap.ts`, cropped to the theatre) where the three Chilean columns draw
  themselves along their real entry points and the Pachica reinforcements arrive dashed; the Peruvian line
  facing the first column (`cine-linea`, pan). The intro states the mission, not its outcome: the tactical
  victory and the retreat belong to the act cards and the epilogue.
- The two stills are 1920x1080 in-engine captures with staged troops and the world labels hidden:
  `node scripts/capture_cinema.mjs --mission=m_tarapaca [--only=cine-linea] [--gpu]`. Close ground-level cameras were
  tried and dropped: the unit and building models do not hold up that close; illustrated art would.
- Briefing art and the Act I card `media/tarapaca/intro-quebrada.webp`; act cards `intro-alturas`,
  `intro-rancho` and `intro-convoy` (the last two captured at their site phases); epilogue `intro-epilogo`. Regenerated after the Atacama pass with
  `node scripts/capture_republica_arc.mjs --mission=m_tarapaca`; the old art still showed a green field.

## Tests and evidence

- Data: `tests/campaign.test.ts`, `tests/campaigns.test.ts`, scale/layout/profile guards.
- Battle contract: `tests/tarapaca.test.ts` (no base/economy, wave spawn distance, `clearEnemies`, Pachica
  landmark, Atacama palette, commander role).
- Force contract: `tests/campaign-forces.test.ts` (a base-less party skips the generic opening crew).
- Combat: `tests/combat-engagement.test.ts` (defensive and aggressive fire, melee sight picks, retaliation,
  no out-of-reach chase, attack-move engagement).
- Headless battle: `tests/tarapaca-battle.test.ts` (roster, first column trades fire instead of killing for
  free, Cáceres posted at the rear, no resource nodes but the two chacras, no AI town).
- Contest: `tests/mission.test.ts` (a `clearEnemies` reach stays active while a defender holds the radius).
- Minimap: `tests/minimap-palette.test.ts` (the Atacama bands are ochre, not green).
- Completable: `tests/e2e/campaign-completable.spec.ts`.
- Real commands: `tests/e2e/tarapaca.spec.ts` stands the line with no orders until the column engages, then
  holds the village with move orders.
- Layout: `tests/e2e/hud-layout.spec.ts` and `campaign.spec.ts` (a battle scene measures the command panel
  with a unit; no injected worker).
- Visual evidence (seed 777, HUD on): `yarn shot tarapaca-opening --url='/?mission=m_tarapaca&seed=777&fog=0&low=1&intro=0' --click --wait=55000`,
  `tarapaca-heights --target=160,120 --height=38`, `tarapaca-pachica --target=198,150 --height=34` and
  `tarapaca-briefing --wait=6000` after the same URL. The opening shot shows the exchange (13/16 and
  “Unidad bajo ataque”), not a silent stand-off.
- Briefing, act-card and epilogue art: `node scripts/capture_republica_arc.mjs --mission=m_tarapaca` rewrites
  the `public/media/tarapaca/intro-*.webp` images from the current desert scene; the cinema stills use
  `scripts/capture_cinema.mjs`.
- Cinema intro: `tests/cinema-intro.test.ts` (map marks inside the crop, readable subtitle timing, escaped
  labels, per-map SVG ids).
- Acts: `tests/tarapaca-acts.test.ts` (hidden objectives, act cards, deliveries, work turns, phases, the
  afternoon attack after the rancho, the tutorial).
- Real-command full path: the four-act playtest in `tests/e2e/campaign-playtest.spec.ts` holds the village,
  clears the heights, works the chacras, raises the rancho and the convoy and marches Cáceres out with
  ordinary orders (about 9.5 simulated minutes, inside the 9–20 minute pacing lock). The opening, late and
  battle rows are in `yarn bench:check`.
- Saves: `tests/e2e/save-campaign.spec.ts` round-trips a save while the rancho goes up.
- Kit: `tests/republic-architecture-kit.test.ts` (budgets, materials, the village/crest/Pachica blockers)
  and `docs/design/republic-sites.md`.
- Open: human no-cheat playtest.
