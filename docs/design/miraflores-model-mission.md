# Miraflores 1881 — model mission

**Mission:** `m_miraflores` · **Campaign:** La República · **Period:** Republic (1881) ·
**Status:** rewritten in five acts on its own plain (2026-12-29); pending the human playtest.

The line always falls. The mission is won by bringing Cáceres and some of his men out. Sources, certainty and the
agreed licences: [`docs/historia/campanas/miraflores.md`](../historia/campanas/miraflores.md).

## Acts

1. **The men who come back from San Juan.** Two groups of dispersed infantry (`bystanders` until reached), a third,
   optional one in Barranco, and two stretches of wall to cover. Optional: six sappers cut the olive grove.
2. **The truce.** Lagos's division forms in sight as `bystanders`; no one can fire. Captain Flores goes to Schell's
   house and brings no answer. The sappers close redoubt 2 (`raisesPhase: 'reducto'`). Decision: the good cartridges go
   to the sea or to the rails. The boxes by the rails last longer (until redoubt 2 falls), those by the sea serve the
   heavier fight.
3. **Charge!** Two holds, two counter-attacks (`clearEnemies`), each followed by a rout. Decision: chase Lagos to his
   guns, which stops the shells and thins Lynch's column but costs men in the open, or go back to the walls.
4. **No cartridges.** The reserve will not move, the boxes hold Peabody rounds, and the pouches of the fallen are the
   only supply. Redoubts 1, 2 and 3 change flag on hidden `wait` goals.
5. **The road to Lima.** A short rearguard, then Cáceres, the flag of Battalion 4 and at least eight men go north. If
   the grove was cut, the horse is caught in it for 50 s and comes out fewer; if not, it charges at once.

## What the mission added to the engine

- `MissionDef.ammunition` ([`Ammunition.ts`](../../src/campaign/Ammunition.ts)): the riflemen's shots spend a resource;
  men by an open crate spend none; without rounds the range drops to zero and they fight with the bayonet; the fallen
  leave pouches. The pouches are saved with the match.
- `MissionDef.shelters`: a strip where the player's men take a share of the damage that comes from outside it.
- Markers `warships`, `rails`, `olives`, `felled`, `sown`, `crates` and `flag`
  ([`warScenery.ts`](../../src/rendering/warScenery.ts)): one vertex-coloured mesh each, no asset files.
- A retreat ends once the men alive and those the script could still send cannot fill a required hold. Before, one
  pending reinforcement of one man kept a lost match open for ever.

## Map and site

- A 320 m plain of its own (`miraflores` in `scripts/build_geographic_heightmaps.py`), places in
  [`mirafloresValley.ts`](../../src/model/defs/mirafloresValley.ts): the cliff and the squadron to the west, Barranco to
  the south, the ravine and the dry bed across the field, the railway, and the road to Lima leaving north.
- [`mirafloresWorks.ts`](../../src/model/defs/mirafloresWorks.ts): redoubts open at the back and garden walls with
  gates; phases `linea`, `reducto_obras`, `reducto`.
- No town centre, no economy, nothing to train.

## Tests and evidence

- `tests/miraflores-played.test.ts`: the same player ([`miraflores-bot.ts`](../../tests/miraflores-bot.ts)) wins the four
  combinations of decisions, and the horse charges at once if the grove stands. About nine simulated minutes; the bot
  never hesitates.
- `tests/miraflores-acts.test.ts`, `tests/ammunition.test.ts`, `tests/mission-markers.test.ts`.
- Browser: the five-act playtest in `tests/e2e/campaign-playtest.spec.ts`, `tests/e2e/miraflores.spec.ts`, and a save in
  Act IV in `tests/e2e/save-campaign.spec.ts`. Save 62 and replay 106 reject older matches of this mission.
- Stills: `node scripts/capture_cinema.mjs --mission=m_miraflores [--only=ID]`.
- Open: human playtest.
