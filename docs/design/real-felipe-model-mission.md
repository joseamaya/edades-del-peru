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

Five acts since 2026-12-28 (`model-mission-pattern.md` §11); the next act's objectives stay hidden until it starts.

1. **Rodil's cattle.** Beat the escorts of two pastures (`a1_pastos`); the herd walks to Bellavista and feeds the camp.
   Then two guns hold the pasture for 45 s (`a1_canones`).
2. **White flags** (`intro-baterias`). 200 of earth and one work turn raise the Bolívar battery, which then fires in the
   gun duel (`a2_duelo`, two places). Optional: beat the picket beside the families and they walk to the camp by
   themselves. Taking them in costs the same food as leaving them, and no button offers to turn them away.
3. **The sap** (`intro-salidas`). Three legs of covered way, each dug by at least three workers in its circle for 40 s
   (`raisesPhase`), under sorties; the fortress's guns are silenced between the second and the third.
4. **The mines of the Santa Rosa** (`intro-obras`, the one card that pauses). A decision: cut the fuses first (a fight
   at `REAL_FELIPE_FUSES`, and Rodil adds defenders) or storm at once (the mines go off as the troops come near). Both
   hold the hillock for 70 s, wait for the nine boats, take the castle and keep it for 60 s.
5. **The white flag** (`intro-capitulacion`). The awning, the three-hour answer, two ranks and the keys.

If Salom dies, the mission is lost. Trap for authors: `requiresAll` with either answer of a decision group is met by the
whole group, so `t_minas` is held back with `unlessAny: ['a4_corte']` instead.

## Map and site

- 256 m coast transect, painted ground every 2 m, worker crossing ≈2:22.
- `real_felipe_site` uses the Callao heightfield and draws the **Real Felipe** from the Republican kit
  ([`republic-sites.md`](./republic-sites.md)): an irregular pentagon with its five bastions (Rey, Reina,
  San Felipe, San Carlos and San José), the two round towers over the bay, the governor's house, segmented curtains,
  a magazine, a well and a paved courtyard. The south and east-south-east sides keep 4 m sally gates open
  toward the Bellavista camp for the scripted sortie; the other curtains are closed. The triangular
  Santa Rosa and the square San Miguel complete the three castles. The kit is an abstraction — the real fort is larger — and
  no heritage card is attached: the fortress is the objective area, not a museum.
- The kit's blockers come from the same placements (`realFelipeCityBlockers`) and the site opts into
  `simulationCollision`, so the headless match blocks the walls too. The procedural `real-felipe` landmark
  is retired.
- The bay of Callao **opens to the Pacific**: the heightfield (`scripts/build_geographic_heightmaps.py`)
  joins the bight to the western sea through a south-west mouth; before it, a ~27 m dry bar closed the bay
  into a lagoon. The fortress fronts the bay (its pad is ~32 m from the water) — the bay is the port, and
  the open Pacific is beyond it.
- The **Santa Rosa** (`santaRosaLayout`, anchor 136,135) is a small square fort of the same kit with its gate to the
  south; a +2.8 m hillock (160,141) in the heightfield is the one the Caracas held.
- Player camp at **Bellavista**, east-south-east of the fortress on the road to Lima, with a barracks to replace losses.
- The mission has no generic fields, plazas or canals (`CALLAO_LANDSCAPE`).
- **Site phases** (`src/model/defs/realFelipeWorks.ts`, `cerco → bateria_a → zapa_1 → zapa_2 → zapa_3 → parlamento`):
  works going up are the Cusco kit's `pirca_works`; the batteries stand as the Republican kit's platform between two
  Independence-kit earthworks, and the awning is that kit's tent. Blockers come from the same placements. Presentation
  crews dig and keep watch. The place and plan of everything here are inferred.
- Two mission markers: `sap` (floor and gabions of each leg) and `boats`, nine boats that row in while the
  hillock's goal is done and stop at the water's edge. Their men are drawn aboard only until they land as real units.
- The Arica battery GLB remains the site's registry fallback (`hideModel`); the mission keeps its own
  in-engine captures (`scripts/capture_cinema.mjs --mission=m_real_felipe`; the bastion card, `capture_independencia_arc.mjs`).

## Economy and cast

- `PATRIOTAS` vs `REALISTAS`; period-locked Independence.
- Units: workers, line infantry, musketeers, riflemen, montoneras, cavalry, artillery, scout and
  missionary. Buildings include forts, walls, towers and the siege camp. Research is limited to irrigation,
  the elite ranged line, shock cavalry, siege engines, evangelization and the sierra campaign.
- Salom and Rodil are commander cards. Both are documented; no invented likeness, the portraits are the
  existing stylized abstractions.

- The Real Felipe is a **besieged fortress**: `enemy.economy: false` and `start.enemyOpeningUnits: false`
  keep its centre and houses but stop the peasant economy, sawmill and mill. Its pressure is authored: the
  sorties against the works, the guns on the walls and the counter-attack on the Santa Rosa.

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`, see `src/ui/CinemaIntro.ts`): the Real Felipe on the bay at dusk
  (`cine-bastion`, push-in; the live mission uses the still's 0.33 sun, so the courtyard is not lost in the
  walls' shadow); a campaign map painted from this terrain with the camp, the two battery nodes,
  the approach of the batteries and the squadron, all from the `REAL_FELIPE_*` constants; a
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
- Acts: `tests/real-felipe-acts.test.ts` (cards, single delivery, zigzag, phases, families and the tutorial).
- Played: `tests/real-felipe-played.test.ts` wins both answers headless with `tests/real-felipe-bot.ts` (about 11
  simulated minutes for a player who never hesitates) and checks the mines, the families and reachability by act.
- Real commands: `tests/e2e/real-felipe.spec.ts` digs the first leg by ordinary move orders.
- Layout: `tests/e2e/hud-layout.spec.ts` and `campaign.spec.ts` cover the briefing and act cards.
- Full path in the browser: the five-act playtest in `tests/e2e/campaign-playtest.spec.ts` plays through the HUD
  (9–22 minute pacing lock). The opening, late and battle rows are in `yarn bench:check`.
- Kit: `tests/republic-architecture-kit.test.ts` (budgets, materials, the sally gates and the site
  collision) and `docs/design/republic-sites.md`.
- The bastioned site was accepted as an abstraction on 2026-11-23 (Miguel Amaya) and is now drawn by the
  Republican kit; the kit manifests record the assumed dimensions. Open: human no-cheat playtest.
