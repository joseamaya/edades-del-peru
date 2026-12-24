# Real Felipe 1824–1826 — model mission

**Mission:** `m_real_felipe` · **Campaign:** La Independencia · **Period:** Independence (1824–1826) ·
**Status:** implemented and art-accepted (the site is drawn by the Republican kit since 2026-11-25); pending the human playtest.

## Historical problem

The Callao garrison revolted in February 1824 and handed the fortress to the royalists. After Ayacucho,
Rodil refused the capitulation and held the Real Felipe with the last royalists. Salom besieged the fortress
by land and the patriot squadron blockaded the port. Thousands of civilians took
refuge inside; hunger and scurvy killed thousands. The fortress capitulated in January 1826. The mission is
about **siege economy and endurance**, not about an assault. The civilian suffering is told in the epilogue
and Codex, never rewarded as a mechanic.
Sources and certainty: [`docs/historia/campanas/real_felipe.md`](../historia/campanas/real_felipe.md).

## Acts

The mission follows the Caral four-act pattern (2026-12-07): an act plaque (`model-mission-pattern.md` §11) opens each act, the next act's
objectives stay hidden until it starts, and Salom's two siege batteries rise as site phases through stone
deliveries and worker work turns.

1. **The Bellavista battery** (card `intro-obras`, phase `cerco`). Carry 400 stone to the works south-east of
   the fortress (`deliver`, heritage proxy `bellavista_bateria`), then keep workers at the works for 35 s
   (`hold` with `afterPhase: 'bateria_a'`, the crew eats 1.5 food/s). The mission starts with 120 stone, so
   the stone is quarried.
2. **The blockade** (card `intro-baterias`, phase `bateria_a`). Hold the bay shore with at least two guns for
   60 s. The sea approach is an abstraction: the game has no naval units, so the squadron's blockade is
   represented by the land guns covering the beach.
3. **The advanced battery** (card `intro-salidas`, phase `bateria_b_obras`). Carry 400 stone to a second
   battery closer to the fortress (proxy `callao_bateria_avanzada`), then raise it with a 35 s work turn
   (`afterPhase: 'bateria_b'`). Rodil's garrison sallies twice against the works while the crew digs (a
   formed line with volley tactics, 30 s apart); the infantry has to screen the workers.
4. **The capitulation** (card `intro-capitulacion`, phase `bateria_b`). Hold the fortress approaches for
   120 s with at least eight units; the hold consumes 5 food/s, so the 800 starting food leaves no idle
   margin and an empty store pauses the siege.

Optional/failure: if Salom dies, the mission is lost.

## Map and site

- 256 m coast transect, painted ground every 2 m, worker crossing ≈2:22.
- `real_felipe_site` uses the Callao heightfield and draws the **Real Felipe** from the Republican kit
  ([`republic-sites.md`](./republic-sites.md)): a regular pentagon with five bastions (the real fort is an
  irregular pentagon with the Rey, Reina, San Felipe, San Carlos and San José bastions), segmented curtains,
  a magazine, a well and a paved courtyard. The south and east-south-east sides keep 4 m sally gates open
  toward the Bellavista camp for the scripted sortie; the other curtains are closed. The Rey and Reina towers
  are not in the kit yet. The kit is an abstraction — the real fort is larger — and
  no heritage card is attached: the fortress is the objective area, not a museum.
- The kit's blockers come from the same placements (`realFelipeCityBlockers`) and the site opts into
  `simulationCollision`, so the headless match blocks the walls too. The procedural `real-felipe` landmark
  is retired.
- The bay of Callao **opens to the Pacific**: the heightfield (`scripts/build_geographic_heightmaps.py`)
  joins the bight to the western sea through a south-west mouth; before it, a ~27 m dry bar closed the bay
  into a lagoon. The fortress fronts the bay (its pad is ~32 m from the water) — the bay is the port, and
  the open Pacific is beyond it.
- The patriot squadron's blockade node sits on the bay's east shore, ~24 m from the fortress, instead of
  on the Pacific shore 134 m away on the far side of the bay.
- Player camp at **Bellavista**, east-south-east of the fortress on the road to Lima (Salom's headquarters),
  two battery nodes between the camp and the fort, the bay on the west. The land guns cover the beach; the
  blockade itself was naval (Guise, Blanco Encalada, Illingworth).
- **Site phases** (`src/model/defs/realFelipeWorks.ts`, `cerco → bateria_a → bateria_b_obras → bateria_b`):
  each battery is drawn going up with the Cusco kit's `pirca_works`, then standing as the Republican kit's
  gun platform between two Independence-kit earthworks, every piece turned to face the fortress. The works'
  blockers come from the same placements and stand only in their phases; presentation-only crews of
  patriot soldiers dig each battery and keep watch behind the finished works. The place and plan of both
  batteries are inferred: the siege lines from Bellavista are documented, their batteries' sites are not.
- The Arica battery GLB remains the site's registry fallback (`hideModel`); the mission keeps its own
  in-engine captures (`scripts/capture_independencia_arc.mjs`) for the bastion, the four act cards and the
  epilogue.

## Economy and cast

- `PATRIOTAS` vs `REALISTAS`; period-locked Independence.
- Units: workers, line infantry, musketeers, riflemen, montoneras, cavalry, artillery, scout and
  missionary. Buildings include forts, walls, towers and the siege camp. Research is limited to irrigation,
  the elite ranged line, shock cavalry, siege engines, evangelization and the sierra campaign.
- Salom and Rodil are commander cards. Both are documented; no invented likeness, the portraits are the
  existing stylized abstractions.

- The Real Felipe is a **besieged fortress**: `enemy.economy: false` and `start.enemyOpeningUnits: false`
  keep its centre and houses but stop the peasant economy, sawmill and mill. Its pressure is authored: the
  sortie against the siege camp, the blockade and the capitulation clock.

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`, see `src/ui/CinemaIntro.ts`): the Real Felipe on the bay at dusk
  (`cine-bastion`, push-in; the live mission uses the still's 0.33 sun, so the courtyard is not lost in the
  walls' shadow); a campaign map painted from this terrain with the camp, the two battery nodes,
  the blockade shore (dashed) and Rodil's sortie toward the camp, all from the `REAL_FELIPE_*` constants; a
  siege battery with its guns on the fortress (`cine-baterias`, pan). The hunger and the capitulation stay
  for the act cards and the epilogue. Stills: `node scripts/capture_cinema.mjs --mission=m_real_felipe
[--only=cine-baterias]` (shots in `scripts/cinema-shots/independencia.mjs`).
- Briefing art: `media/real-felipe/intro-bastion.webp`; the act cards use `intro-obras`, `intro-baterias`,
  `intro-salidas` and `intro-capitulacion`, each captured at the site phase its act opens on; the epilogue
  uses `intro-epilogo`.
- The epilogue states the civilian deaths and Rodil's honours without turning the siege into a heroic
  massacre.

## Tests and evidence

- Data: `tests/campaign.test.ts`, `tests/campaigns.test.ts`, scale/layout/profile guards.
- Completable: `tests/e2e/campaign-completable.spec.ts`.
- Acts: `tests/real-felipe-acts.test.ts` (hidden objectives, act cards, deliveries, work turns, phases,
  sorties and the tutorial).
- Real commands: `tests/e2e/real-felipe.spec.ts` moves the guns to the beach and checks the blockade opens
  the advanced battery's act and phase.
- Layout: `tests/e2e/hud-layout.spec.ts` and `campaign.spec.ts` cover the briefing and act cards.
- Real-command full path: the four-act playtest in `tests/e2e/campaign-playtest.spec.ts` quarries and
  delivers the stone, raises both batteries, holds the beach and forces the capitulation with ordinary
  orders (about 9.3 simulated minutes, inside the 9–20 minute pacing lock). The opening, late and battle rows
  are in `yarn bench:check`.
- Kit: `tests/republic-architecture-kit.test.ts` (budgets, materials, the sally gates and the site
  collision) and `docs/design/republic-sites.md`.
- The bastioned site was accepted as an abstraction on 2026-11-23 (Miguel Amaya) and is now drawn by the
  Republican kit; the kit manifests record the assumed dimensions. Open: human no-cheat playtest.
