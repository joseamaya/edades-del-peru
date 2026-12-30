# La Independencia 1824 — model mission

**Mission:** `m8_independencia` · **Campaign:** La Independencia · **Period:** Independence (1824) ·
**Status:** rewritten in five acts on its own 320 m map (2026-12-29); pending the human playtest.

An army that wins by letting go at the right moment. Nothing is trained, built or gathered: every man lost on the way is missing
on the pampa of Quinua. Sources, certainty and the eight agreed licences:
[`docs/historia/campanas/independencia.md`](../historia/campanas/independencia.md).

## Acts

1. **Rancas.** Barley out of a mine and maize out of a shed, at the same time; the horses shod with melted guns; the review. Decision:
   which squadron waits behind the hillock (`a1_suarez`, 8 men, or `a1_bruix`, 6).
2. **Junín.** The line comes out of the strait and is broken whatever is done. `a2_carga` sends in the reserve: it strikes the pursuers from
   behind if they are already in the marsh. Whoever carries Necochea off goes slowly, and can be caught.
3. **Corpahuaico.** The rearguard holds the lip while the gun **or** the ammunition mules cross (`a3_canon` / `a3_parque`), and whoever is
   still on the west side at nightfall is lost.
4. **The night of the bands.** The Tur brothers; Lara's reserve to the left or the centre (`a4_izquierda` / `a4_centro`); the bands
   under fire at the foot of the hill.
5. **Ayacucho.** The left holds against Valdés; `a5_cordova` when half of the king's men are down the slope. Then the guns, the viceroy
   and Canterac. Cartridges are counted, and what crossed the ravine is what there is.

## Map and site

- 320 m, relief `independence` in `scripts/build_geographic_heightmaps.py`, places in
  [`independenceValley.ts`](../../src/model/defs/independenceValley.ts); the drawn site is in [`independence-site.md`](./independence-site.md).
- Montoneros ring the royalists, so each act's field is seen through the fog (`lookouts`); on the night of the 8th only the foot of
  the hill is.
- The royalist batteries are bystanders that fire by the script: a real piece took a squad with each shot, and silencing them is
  the goal `a5_canones`.

## Balance

The automatic player ([`independencia-bot.ts`](../../tests/independencia-bot.ts)) wins in about seven and a half minutes without
hesitating, with 49 to 55 men left when both orders are given on time, fewer when they are given too soon or too late, and loses in
under five if it only stands. The mission falls below seven fighters on the pampa.

## Tests and evidence

- `tests/independencia-played.test.ts` (four combinations of the three decisions, the two orders too soon and too late, and the
  player who does nothing), `tests/independencia-acts.test.ts`, `tests/independence-architecture-kit.test.ts`.
- Browser: the five-act playtest in `tests/e2e/campaign-playtest.spec.ts`, which gives every order from the HUD, and a save in the
  ravine. Save 66 and replay 110 reject older matches of this mission.
- Stills: `node scripts/capture_cinema.mjs --mission=m8_independencia [--only=ID,ID] --gpu`.
- `bench_scene.mjs --gpu` (2026-12-29): opening 510,816 triangles / 346 calls, late 356,018 / 226, battle
  223,756 / 70.
- Open: human playtest.
