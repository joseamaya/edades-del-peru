# Lima 1821 — model mission

**Mission:** `m_lima_1821` · **Campaign:** La Independencia · **Period:** Independence (1821) ·
**Status:** rebuilt in five acts (2026-12-28); pending the human playtest.

## Historical problem

The independence of Peru was not won in a single battle. San Martín's expedition landed on the coast,
the montoneras cut Lima's supply roads and Cochrane blockaded Callao. The viceroy evacuated the capital;
San Martín proclaimed independence on 28 July 1821. The first siege of Callao ended with La Mar's
capitulation in September. The mission is about **pressure and legitimacy**, not about storming the city.
Sources and certainty: [`docs/historia/campanas/lima_1821.md`](../historia/campanas/lima_1821.md).

## Acts

Five acts, rebuilt in December 2026 as a siege of hunger and containment (the earlier version asked the player to
carry food and stone, which no source supports). Each act opens on a plaque; only Act IV stops play.

| Act                              | Card           | Objectives                                                                                                                             | Site phase    |
| -------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| I · Lima sin pan                 | (cinema)       | `starve`: take the pack trains of three roads until Lima's stores run out                                                              | `ciudad`      |
| II · Las llaves de Lima          | `intro-plaza`  | Montoneras a league away (Montemira's test); the wheat of Chorrillos (optional); proclaim at the plaza card                            | `ciudad`      |
| III · El golpe de mano           | `intro-callao` | Rush of 14 August: prisoners outside the fort, the drawbridge goes up; **decision**: fall back or go on to the gate under the guns     | `ciudad`      |
| IV · «Mis medidas están tomadas» | `intro-sitio`  | Cover Lima at Mendoza, El Pino and Mirones, each with a deadline; **decision**: hold back or harass; Canterac enters the Callao anyway | `sitio_obras` |
| V · Hambre en el Callao          | (no still)     | `starve`: cut the foraging parties; `sway`: call Canterac's soldiers to desert (optional); form for La Mar's capitulation              | `sitio`       |

- **Stores** (`ObjectiveDef.siege`): seconds of food left, shown as «Víveres para m:ss». A pack train that arrives adds
  to them; one whose escort is beaten is taken by whoever stands beside it, and is food for the army. Lima's
  convoys never run out: the city does not fall to a player who does nothing.
- **Deserters** (`ObjectiveDef.sway`): one man at a time leaves the column while enough montoneras ride near it.
- Canterac's army (`bystanders`) marches, strikes no one and cannot be struck: the two armies never fought.
- The fort never falls to assault. San Martín's refusal to attack is shown with both contemporary opinions and the
  game takes no side.
- What is documented, interpreted and invented, element by element, is in the dossier's certainty table.

## Map and site

- 320 m coast transect of its own (`src/model/defs/lima1821Valley.ts`, relief `lima1821` in
  `scripts/build_geographic_heightmaps.py`), from the Callao to the Cieneguilla road and from Carabayllo to Lurín;
  `unitSpeedScale: 0.75`. The Rímac is crossed at three fords.
- `lima_1821_site`: the colonial kit's Lima (`phase: 'ciudad'`), the shared Real Felipe with its gate shut, the houses
  of the Callao, and the battery on the royal road (`src/model/defs/lima1821Works.ts`), raised by presentation-only
  crews: the line of 11 September is documented, its exact place is inferred. `lima_site` is now the founding's alone.
- No new GLB.

## Economy and cast

- `PATRIOTAS` vs `REALISTAS`; period-locked Independence.
- Units: workers, line infantry, musketeers, riflemen, montoneras, cavalry, hussars, artillery, scout and
  missionary. Buildings follow the late-colonial roster. Research is limited to irrigation, the elite ranged
  line, shock cavalry, siege engines, evangelization and the sierra campaign; no mortars, hunters or obrajes.
- San Martín is a tagged rifleman with a commander card; the mission protects him. No invented likeness:
  the portrait is the existing stylized abstraction.

- Callao is a **besieged fortress**: `enemy.economy: false` and `start.enemyOpeningUnits: false` keep its
  centre and houses but stop the peasant economy, sawmill and mill. Its pressure is the authored columns; `enemy.attacks: false` keeps the fortress from marching
  out on its own.

## Opening and closing

- Cinema intro (`introStyle: 'cinema'`): Lima on the Rímac (`cine-lima`); a campaign map painted from this terrain with
  the three roads that feed the capital; the montoneras on a pack train (`cine-lurin`). Every still, act cards and
  epilogue included, comes from `node scripts/capture_cinema.mjs --mission=m_lima_1821`
  (`scripts/cinema-shots/independencia.mjs`).
- The epilogue explains the "independencia concedida / conseguida" debate without resolving it.

## Tests and evidence

- `tests/lima-1821.test.ts`: the five acts, no assault goal, the two decisions, the bystander armies, the tutorial.
- `tests/lima-1821-played.test.ts`: the shared bot (`tests/lima-1821-bot.ts`) wins with both pairs of answers in 12–22
  minutes; Lima does not starve alone; a train is taken or fed; Lima is lost if nobody covers it; every goal is on foot.
- `tests/e2e/campaign-playtest.spec.ts` plays it through the HUD; `tests/e2e/lima-1821.spec.ts` takes one train.
- Open: human no-cheat playtest.
