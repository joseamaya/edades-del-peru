# El último Inca (1572) — model mission

**Mission:** `m_vilcabamba` · **Campaign:** El Virreinato · **Period:** Viceroyalty (1572) ·
**Status:** five acts on its own 320 m map (2026-12-30); the human playtest is open.

It follows the model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign
quality bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)).

## Why it was rebuilt

Measured on the four-act version: 10.8 minutes, 5.2 of them gathering stone, timber and food, and 144 seconds with an enemy
within 25 m. Whoever did nothing for twenty minutes never lost. The boulders of Huayna Pucará crushed the column, riders
stormed the city and the pursuit started at its gate: Murúa tells none of it. Now nothing is gathered and time is the
resource. Sources, disagreements and the nine agreed licences:
[`vilcabamba.md`](../historia/campanas/vilcabamba.md).

## Acts

| Act                                | What the player does                                                               | Choice                                    |
| ---------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------- |
| I · Cuyauchaca (late May)          | Sows stakes on the trails and ambushes Loyola's vanguard                           | Which trails; when to pull out            |
| II · The split rock (June)         | Drops stones on companies that crawl along a ledge over the river, under light guns | How long to stay on the balcony           |
| III · Huayna Pucará                | Stands by the boulders, is betrayed, and is climbed from above                     | Hold the fort, or save its garrison       |
| IV · The last night (23 June)      | Warns the quarters, moves the loads, burns the stores and the house of the Sun     | People, food or the idol first            |
| V · Down the river (weeks later)   | Leads the Inca and his wife, with Loyola behind                                    | Drop the loads or keep them               |

- **Time is won.** `ObjectiveDef.moreTime` lengthens a `wait` by the seconds of the goals already met: `a4_noche` lasts 80 s and
  up to 176 s more. Each goal says on the panel what it gives.
- Four families of six must reach the woods. If the column comes first, the mission is lost. The rest go down the river.
- The Inca is always taken, by the fire. The execution is told in the epilogue and never shown.
- A pair of `signal` goals of one group closes by itself with a default if the player does not decide.

## Map and site

- `src/model/defs/vilcabamba1572Valley.ts` names the places; `scripts/build_vilcabamba1572_heightmap.py` repeats them. One road:
  forest, ledge, half moon, city, river. A crag keeps the forest and the city apart, so no one skips the road.
- `src/model/defs/vilcabamba1572Works.ts` lays out the city, the fort and the longhouse. Phases: `ciudad` → `sueltas` (the
  boulders are gone) → `cenizas`.
- New pieces of the Cusco kit: `casa_inca`, `casa_sol`, `deposito` (the last two with a burnt state), `buhios`, `fuerte`,
  `bohio_manari` and `balsa`.
- The archers of the forest are the `antis` culture of the Andean rig: bow, sheaf and feathered band.
- `TreeInstances` holds 1,200 trees instead of 700: the groves of this map ask for 1,074 and no other mission reached the cap.

## Evidence

- `tests/vilcabamba-1572-played.test.ts`: both answers of every choice, a player who does nothing and loses, and every place
  reached on foot. `tests/vilcabamba.test.ts`: structure and history rules (no riders, boulders on an empty road).
- `tests/e2e/campaign-playtest.spec.ts` plays the five acts through the HUD's buttons; `tests/e2e/save-campaign.spec.ts` saves
  on the last night with the time won on the clock.
- The automatic player takes 9.1 to 11.9 minutes, act cards apart.
- Stills: `node scripts/capture_cinema.mjs --mission=m_vilcabamba --gpu`.

## Saves

`SAVE_VERSION` 69 drops saves of this mission from before the rework; `REPLAY_VERSION` 113.

## Performance

`bench_scene.mjs --gpu` on 2026-12-30 (triangles / draw calls): opening 550,191 / 99, late 551,231 / 177, battle 467,910 / 57.

## Open items

1. A human playtest.
2. Art review of the nine new kit pieces (`reviewed: false` in their manifests).
3. Unread sources: the rest of Bauer et al. (2016), Hemming (1970) and the letters of Toledo and Hurtado de Arbieto.
