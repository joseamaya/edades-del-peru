# Tarapacá 1879 — model mission

**Mission:** `m_tarapaca` · **Campaign:** La República · **Period:** Republic (1879) ·
**Status:** rewritten in five acts on its own valley (2026-12-29); pending the human playtest.

The battle is won and the province is lost. The mission is won by bringing Cáceres and at least fourteen men to the
Pachica road. Sources, certainty and the agreed licences:
[`docs/historia/campanas/tarapaca.md`](../historia/campanas/tarapaca.md).

## Acts

1. **They are above us.** The camanchaca covers the pampa. Decision: straight up the Visagra under two guns, or round by
   the north, which surprises Santa Cruz sitting (a quiet `strike`) but gives eight stragglers time to join him.
2. **Two fronts.** `a2_pueblo` and `a2_pampa` are held at once, with `keepsTime`; both columns keep coming. Optional: the
   colours of the 2.º de Línea, which thin Ramírez's regiment in Act IV.
3. **The Granaderos.** Cartridges run down, the squadron charges on open ground, Ugarte is wounded. He and ten men go
   to Pachica.
4. **While they drink.** Twenty-six fresh men and ammunition. The Chileans stand by the water with no guard. Decision:
   shut the Visagra first (Ramírez attacks uphill, the brow guns keep firing) or go for the guns (Ramírez comes up
   behind). Both end on the valley floor.
5. **Twenty days to Arica.** A 150 s night: three groups of walking wounded, water for the men who give themselves up,
   the guns to hide. The player may march early. Then everyone goes to Pachica.

## What the mission added to the engine

- Environment events `camanchaca` and `camanchaca_lifts` with [`Mist`](../../src/rendering/Mist.ts): three sheets of
  world-fixed vapour, one draw call, thick at eye level (the stills) and almost clear from the game camera. Presentation only: it hides nothing from the rules.
- Marker `brook`: a thread of water with its green margin, drawn on dry ground. It blocks nothing.
- `SiteEnvirons.suppressPropIds` now applies to every site that declares it, not only to Caral.

## Map and site

- A 320 m valley of its own (`tarapaca` in `scripts/build_geographic_heightmaps.py`), places in
  [`tarapacaValley.ts`](../../src/model/defs/tarapacaValley.ts), in their real order down the stream. The walls are too
  steep to walk; three ways lead up to the pampa.
- The army has camped here for five days: the valley and the near pampa start explored, with the enemy still hidden.
- No town centre, no economy, nothing to train. The guns on both sides are `bystanders`: they are taken, never fired by
  the AI nor destroyed. The script fires them.

## Tests and evidence

- `tests/tarapaca-played.test.ts`: the same player ([`tarapaca-bot.ts`](../../tests/tarapaca-bot.ts)) wins the four
  combinations of decisions, leaves the wounded if it marches at once, and every goal can be reached on foot.
- `tests/tarapaca-acts.test.ts`, `tests/mission-markers.test.ts`.
- Browser: the five-act playtest in `tests/e2e/campaign-playtest.spec.ts`, `tests/e2e/tarapaca.spec.ts`, and a save in
  Act V in `tests/e2e/save-campaign.spec.ts`. Save 63 and replay 107 reject older matches of this mission.
- Stills: `node scripts/capture_cinema.mjs --mission=m_tarapaca [--only=ID]`.
- Open: human playtest.
