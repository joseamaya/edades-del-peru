# La Defensa de Arica 1880 — model mission

**Mission:** `m9_guerra_pacifico` · **Campaign:** La República · **Period:** Republic (1880) ·
**Status:** rewritten in five acts on its own plaza (2026-12-29); Act I is the _Unión_ since 2026-12-30.

A garrison shared out among walls that cannot be held. Nothing is trained, built or gathered; every man brought out of the
east fights on the summit, and the mission is won when the last line has stood its time, as the plaza falls. Sources,
certainty and the agreed licences:
[`docs/historia/campanas/guerra_del_pacifico.md`](../historia/campanas/guerra_del_pacifico.md).

## Acts

1. **The _Unión_** (17 March). More knows her from the edge of the Morro. The gangs are shared between the coal she needs to sail
   (`a1_carbon`) and the boxes that become cartridges for Act V (`a1_cajas_n`), under shells that stop when the monitor goes out
   (`a1_monitor`) and the _Cochrane_ is turned (`a1_salva`). She always gets away.
2. **The answer and the bombardment** (5 and 6 June). Salvo, the council, the player's word (`a2_respuesta`), and the 7th Division
   shared between the Ciudadela, the Este and Cerro Gordo. Then three passes of a ship. One salvo each: at the ship (`a2_mar_n`, which only hits while she crosses the
   ring) or at a battery over Azapa (`a2_tierra_n`, which never misses and spares a fort its shells). The Lautaro shows itself in
   the north. That night, decision: the 8th stays there, or half of it comes to Cerro Gordo.
3. **Half past five.** Both forts are lost whatever is done; what counts is how long and how many leave (`a3_repliega`).
4. **The race.** Cerro Gordo holds while Ugarte crosses the town. If it gives way, the path is cut.
5. **The last cartridge.** No more boxes. Ninety-five seconds with seven men standing, the guns spiked, the mine that fails and
   the _Manco Cápac_ going down.

## What the mission added to the engine

- Markers `steamer` (a ship that steams a course while an objective is open, and burns), `monitor` (which sinks) and `hulk`
  ([`warScenery.ts`](../../src/rendering/warScenery.ts), [`MissionMarkers.ts`](../../src/rendering/MissionMarkers.ts)).
- Markers `lighters`, `coal` and `islet`, and `steamer.ship` (the corvette, the _Huáscar_, the monitor under way).
- `ObjectiveDef.crewSpeed`, `wave.stance`, `environment.instant`, and a second `nightfall` after a whole day.
- `strike.blast`, a splash when a strike falls on water, and a ring for a `signal` with a `pos`.

## Map and site

- A 320 m map of its own (`arica` in `scripts/build_geographic_heightmaps.py`), places in
  [`aricaPlaza.ts`](../../src/model/defs/aricaPlaza.ts); the drawn site is described in [`arica-site.md`](./arica-site.md).
- By day the garrison sees the whole plaza; from the night of the 6th until the powder goes up, only what its men see.

## Tests and evidence

- `tests/arica-played.test.ts`: the same player ([`arica-bot.ts`](../../tests/arica-bot.ts)) wins the four combinations of guns and
  8th Division in about eight and a half minutes at campaign pace without hesitating, and loses if nobody is brought out of the forts.
- `tests/arica-acts.test.ts`, `tests/geographic-heightfields.test.ts`, `tests/republic-architecture-kit.test.ts`.
- Browser: the five-act playtest in `tests/e2e/campaign-playtest.spec.ts`, `tests/e2e/arica.spec.ts` (the salvos, from the HUD) and
  a save in the middle of the bombardment. Save 71 and replay 118 reject older matches of this mission.
- Stills: `node scripts/capture_cinema.mjs --mission=m9_guerra_pacifico [--only=ID,ID]`.
- `bench_scene.mjs --gpu` (2026-12-29): opening 274,950 triangles / 157 calls, late 320,810 / 237, battle 263,448 / 138.
- Open: human playtest.
