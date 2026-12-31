# La Breña 1882 — model mission

**Mission:** `m_brena` · **Campaign:** La República · **Period:** Republic (1882) ·
**Status:** rewritten in five acts on its own valley (2026-12-29); pending the human playtest.

The villages rise first and the army comes back second. The mission is won when Cáceres walks into Tarma. Sources,
certainty and the agreed licences: [`docs/historia/campanas/brena.md`](../historia/campanas/brena.md).

## Acts

1. **Sierralumi.** Comuneros stack the stones, close the road and set the pots smoking; the men hide on the ledge. The
   player lets the stones go with a signal (`a1_ahora`); left too late, they fall by themselves. Decision: the captured
   carbines stay in Comas (seven rifles in Act IV) or go to the valley (five in Act II, five in Act III).
2. **Every village its own band.** 10–19 April. Flores sends a messenger up and down the river; Huaripampa and Chongos
   only look on until he arrives. Each village (`a2_centro`, `a2_norte`, `a2_sur`) has hands for one of three tasks: its
   bridge (a column late or shut out), a beacon (a lookout on that crossing, and six men called by the smoke) or lances
   (four men now). A patrol can be ambushed on its way back. Then false news of Cáceres: give battle at Carato, which
   wins time for the families under the guns, or wait behind the walls of Chupaca (`shelters`). It burns either way.
3. **Half past five.** Optional flank with Tafur, then the first shot (`a3_fuego`), Marcavalle, the relief from Huancayo
   and Pucará. Cartridges are picked up from the abandoned loads.
4. **Concepción.** Four street mouths, the riders who go for help, and the siege until night falls. The end of the garrison
   is told, not played.
5. **The fog of Tarma.** Decision: Tarmatambo, a hold that ends without cartridges and is never presented as a victory, or
   San Juan Cruz. The garrison leaves in the fog with its sick, who cannot be attacked.

## What the mission added to the engine

- Markers `hanging_bridge`, `pirca`, `roofs` and `stretcher` ([`warScenery.ts`](../../src/rendering/warScenery.ts)). A
  stretcher follows its two bearers and hides in the fog of war with them. `roofs` lays gables of straw or tile over the
  kit's flat houses, and drops them when a village burns.
- Houses with a burnt twin: `burnt()` in [`independenceCity.ts`](../../src/model/defs/independenceCity.ts).
- The villages wear civilian dress in this mission; a rifleman tagged `comunero` does too. Only Cáceres's and Gastó's
  soldiers are in uniform.

- A `beacon` marker, and `MissionFire.requires`: the beacons burn only where somebody stacked one.

## Map and site

- A 320 m valley of its own (`mantaro` in `scripts/build_geographic_heightmaps.py`), places in
  [`brenaValley.ts`](../../src/model/defs/brenaValley.ts). The Mantaro runs down the west; Comas is up in the east, Tarma in
  the north-west, the heights of Tayacaja in the south.
- The ground is known from the start; the enemy on it is not.
- Site phases `comas → galgas → valle → chupaca → concepcion` ([`brenaWorks.ts`](../../src/model/defs/brenaWorks.ts)).
- No town centre, no economy, nothing to train. The guns are `bystanders` fired by the script.

## Tests and evidence

- `tests/brena-played.test.ts`: the same player ([`brena-bot.ts`](../../tests/brena-bot.ts)) wins the four combinations of
  decisions and also without any optional goal, and every place can be reached on foot.
- `tests/brena-acts.test.ts`, `tests/independence-architecture-kit.test.ts`, `tests/geographic-heightfields.test.ts`.
- Browser: the five-act playtest in `tests/e2e/campaign-playtest.spec.ts`, `tests/e2e/brena.spec.ts` (the galgas, from the
  HUD), and a save while the stones go up in `tests/e2e/save-campaign.spec.ts`. Save 72 and replay 120 reject older matches
  of this mission.
- Stills: `node scripts/capture_cinema.mjs --mission=m_brena [--only=ID,ID]`.
- Open: human playtest.
