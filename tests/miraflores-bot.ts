/**
 * A player for Los reductos, shared by the headless playthroughs and the browser one. It has no reference outside its
 * own body: the browser test sends its source to the page.
 */
export interface MirafloresPlan {
  /** Act II: the good cartridges go to the sector of the sea. */
  sea: boolean;
  /** Act III: after the second charge, chase Lagos over the dry bed. */
  chase: boolean;
  /** Act I: what the three crews start on; without it, the sea, redoubt 2 and the grove. Empty: they never dig. */
  works?: string[];
}

export function mirafloresBot(g: any, plan: MirafloresPlan, press: (id: string) => void) {
  type Spot = { x: number; z: number };
  const m = g.mission;
  const state = (id: string): string => m.getObjectiveState(id);
  const on = (id: string) => state(id) === 'activo';
  const done = (id: string) => state(id) === 'completed';
  const spot = (id: string) =>
    g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
  const mine = () => ([...g.units.values()] as any[]).filter((u) => !u.dead && u.owner === 0 && !u.bystander);
  const tagged = (tag: string) => mine().filter((u) => u.tag === tag);
  const shooters = () =>
    mine()
      .filter(
        (u) =>
          ['rifleman', 'republica_defensor', 'cavalry'].includes(u.kind) &&
          !['caceres', 'flores', 'delvalle', 'bandera'].includes(u.tag),
      )
      .sort((a, b) => a.id - b.id);
  const hands = () => mine().filter((u) => u.kind === 'worker');
  const far = (u: any, p: Spot) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const go = (units: any[], to: Spot, kind = 'attack_move', near = 5) => {
    for (const u of units) {
      const o = u.orderQueue[0]?.target;
      if (far(u, to) <= near || (o && Math.hypot(o.x - to.x, o.z - to.z) < 1)) continue;
      g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind, target: to }, clear: true }, false);
    }
  };
  /** Which stretch each man holds, decided once: west (the sea) or east (the rails). */
  const side: Record<number, number> = {};
  let turn = 0;
  const wing = (men: any[], i: number) =>
    men.filter((u) => (side[u.id] ??= u.pos.x < 125 ? 0 : u.pos.x > 165 ? 1 : turn++ % 2) === i);
  const seaWall = { x: 109, z: 164 };
  const railWall = { x: 172, z: 164 };

  const works = plan.works ?? ['a1_sacos_mar', 'a1_reducto', 'a1_olivar'];
  const crewOf: Record<number, number> = {};

  const think = () => {
    if (on('a1_plazo')) {
      if (works.length) go(tagged('canon'), spot('a1_canon'), 'move', 3);
      hands().forEach((u, i) => (crewOf[u.id] ??= i % 3));
      for (const u of hands()) {
        const id = works[crewOf[u.id]!];
        // A crew that finishes goes to whatever is left.
        const next = id && (on(id) ? id : ['a1_sacos_vias', 'a1_sacos_mar', 'a1_reducto', 'a1_olivar'].find(on));
        if (next) go([u], spot(next), 'move', 5);
      }
      return;
    }
    const men = shooters();
    const chief = tagged('caceres');
    if (on('a2_quebrada')) go(men.filter((u) => u.kind === 'cavalry').slice(0, 2), spot('a2_quebrada'), 'move', 3);
    else if (on('bonus_barranco'))
      go(men.filter((u) => u.kind === 'cavalry').slice(0, 2), spot('bonus_barranco'), 'move', 3);
    if (on('a2_lecho')) go(men.filter((u) => u.kind === 'cavalry').slice(2, 4), spot('a2_lecho'), 'move', 3);
    if (on('a2_mar')) go(tagged('dispersos_mar'), spot('a2_mar'), 'move', 7);
    if (on('a2_vias')) go(tagged('dispersos_vias'), spot('a2_vias'), 'move', 7);
    if (on('a2_reducto')) go(hands(), spot('a2_reducto'), 'move', 5);
    else if (!on('a2_mar') && !on('a2_vias')) go(hands(), { x: 128, z: 122 }, 'move', 8);
    if (on('a2_flores')) go(tagged('flores'), spot('a2_flores'), 'move', 3);
    if (on('a2_al_mar')) press(plan.sea ? 'a2_al_mar' : 'a2_a_las_vias');
    const ready = done('a2_mar') && done('a2_vias') && !done('a4_aguantar');
    const charging = on('a3_contra1') || on('a3_contra2') || on('a3_piezas');
    if (ready && !charging) {
      // The goal calls everyone to the rails: only a small guard stays by the sea.
      const west = wing(men, 0);
      go(on('a3_rieles') ? west.slice(0, 6) : west, seaWall, 'attack_move', 11);
      if (on('a3_rieles')) go(west.slice(6), railWall, 'attack_move', 13);
      go(wing(men, 1), railWall, 'attack_move', 13);
    }
    if (on('a3_contra1'))
      go(
        men.filter((u) => far(u, seaWall) < 55),
        spot('a3_contra1'),
        'attack_move',
        7,
      );
    if (on('a3_contra2')) go(men, spot('a3_contra2'), 'attack_move', 8);
    if (on('a3_perseguir')) press(plan.chase ? 'a3_perseguir' : 'a3_volver');
    if (on('a3_piezas')) {
      const gun = ([...g.units.values()] as any[]).find((u) => u.tag === 'piezas' && !u.dead);
      if (gun) go(men, { x: Math.round(gun.pos.x), z: Math.round(gun.pos.z) }, 'attack_move', 2);
    }
    if (on('a4_refuerzos')) go(tagged('delvalle'), spot('a4_refuerzos'), 'move', 3);
    if (on('a4_cajas')) go(men.slice(0, 1), spot('a4_cajas'), 'move', 3);
    if (on('a4_cananas')) {
      const pouches = m.ammunition.pouches as Spot[];
      men.slice(1, 7).forEach((u) => {
        const next = [...pouches].sort((a, b) => far(u, a) - far(u, b))[0];
        if (next) go([u], { x: next.x, z: next.z }, 'move', 1);
      });
    }
    if (ready) go(chief, { x: 112, z: 150 }, 'move', 6);
    if (done('a4_aguantar')) {
      const lima = spot('a5_salir');
      const bearer = men.sort((a, b) => far(a, spot('a5_bandera')) - far(b, spot('a5_bandera')))[0];
      if (on('a5_bandera') && bearer) go([bearer], spot('a5_bandera'), 'move', 3);
      const rest = [...men.filter((u) => !on('a5_bandera') || u !== bearer), ...chief];
      if (on('a5_cubrir')) go(rest, spot('a5_cubrir'), 'attack_move', 11);
      else go(rest, lima, 'move', 9);
      go(tagged('bandera'), lima, 'move', 9);
    }
  };

  return { think, state, shooters, hands };
}
