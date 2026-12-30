# Cusco 1536 — model mission

**Mission:** `m_cusco_1536` · **Campaign:** El Virreinato · **Period:** Viceroyalty (1536–1537) ·
**Status:** five acts on its own 320 m map (2026-12-29); the human playtest is open.

It follows the model-mission pattern ([`model-mission-pattern.md`](./model-mission-pattern.md)) and the campaign
quality bar ([`campaign-quality-bar.md`](./campaign-quality-bar.md)).

## Why it was rebuilt

Measured on the four-act version: 11 minutes, 54 seconds of them with an enemy near, the first at about 5:30,
two acts of stockpiling and a withdrawal as the ending. The mission called «Cusco en llamas» opened with maize.
Now the city burns in the first minutes and the last act is the battle Manco won. Nothing is built or gathered.
Sources, disagreements and the nine agreed licences: [`cusco_1536.md`](../historia/campanas/cusco_1536.md).

## Acts

| Act                              | What the player does                                                                               | Choice                               |
| -------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------ |
| I · El fuego (6 May 1536)        | Heats stones, burns two quarters, bars two streets to the horses, rings the refuge                 | The quarter to enter first           |
| II · El engaño                   | Watches Juan Pizarro ride off, then holds two gates through the night; the galgas go once          | Ride after him, or stay on the walls |
| III · Las torres                 | Breaks the line on the Calca road with Villac Umu while the tower holds; the fortress always falls | How many leave with him              |
| IV · La siembra (August)         | Keeps the herd and the stored maize from the foragers                                              | How many go home to sow              |
| V · Ollantaytambo (January 1537) | Readies two sluices and the pits, holds the gate, floods the plain, charges with Manco             | When to open the sluices             |

- Each choice is a pair of `signal` objectives of one group; an undecided one closes by itself with a default.
- The men saved in Act III (`escolta_*`) and those kept in Act IV fight in Act V.
- The water is `plain_flood`, an environmental event of 9 s: `HazardLayer` draws it and `mireAt` slows cavalry in it.
  Let go before the horse is in the plain, it mires fewer; let go late, a reserve is already across.
- The mission is lost only with the army broken in the streets in Act I or at Ollantaytambo in Act V. Nothing optional ends it.

## Map and site

- `src/model/defs/cusco1536Valley.ts` names the places; `scripts/build_cusco1536_heightmap.py` repeats them.
- `src/model/defs/cusco1536Works.ts` lays out the city (13 kanchas on straight streets, Hatun Cancha, Suntur Huasi, the
  Coricancha), Sacsayhuamán with its zig-zag walls **to the north** and Ollantaytambo. Phases: `techos` → `cenizas`.
- The barricades are site builds (`raisesBuild`): they block the street once the crew ends them.
- `m6b_guerra_civil` keeps its own city (`cuscoCity.ts`, `quipaipan_site`).

## Evidence

- `tests/cusco-1536-played.test.ts`: both answers of every choice, the water early and late, a player who decides nothing,
  one who prepares nothing, and one who stops at Ollantaytambo and loses. `tests/cusco-1536.test.ts`: structure and map.
- `tests/e2e/campaign-playtest.spec.ts` plays the five acts through the HUD's buttons;
  `tests/e2e/save-campaign.spec.ts` saves with the plain under water.
- The automatic player takes 12.9 to 13.5 minutes, act cards apart, and ends with 27 to 54 men.
- Stills: `node scripts/capture_cinema.mjs --mission=m_cusco_1536`.

## Saves

`SAVE_VERSION` 67 drops saves of this mission from before the rework; `REPLAY_VERSION` 111.

## Performance

`bench_scene.mjs --gpu` on 2026-12-29 (triangles / draw calls): opening 682,018 / 190, late 630,263 / 219, battle
474,399 / 57. The four-act version read 765,804 / 572, 790,902 / 473 and 780,238 / 408.

## Open items

1. A human playtest.
2. The jungle archers of Ollantaytambo do not appear. Since 2026-12-30 there is a model for them (`antis`, `m_vilcabamba`).
3. Art review of the eleven new kit pieces (`reviewed: false` in their manifests).
