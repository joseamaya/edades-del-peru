/**
 * A player for El brujo de los Andes, shared by the headless playthroughs and the browser one. It has no reference
 * outside its own body: the browser test sends its source to the page.
 */
export interface BrenaPlan {
  /** Act I: the carbines stay in Comas, or go to the valley. */
  comas: boolean;
  /** Act V: down the road through Tarmatambo, or up San Juan Cruz. */
  road: boolean;
  /** Does only what the story cannot do without: no pots, no bridge, no families, no flank. */
  bare?: boolean;
}

export function brenaBot(g: any, plan: BrenaPlan, press: (id: string) => void) {
  type Spot = { x: number; z: number };
  const m = g.mission;
  const state = (id: string): string => m.getObjectiveState(id);
  const on = (id: string) => state(id) === 'activo';
  const done = (id: string) => state(id) === 'completed';
  const spot = (id: string) => g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as Spot;
  const mine = () =>
    ([...g.units.values()] as any[])
      .filter((u) => !u.dead && u.owner === 0 && !u.bystander)
      .sort((a, b) => a.id - b.id);
  const foes = () => ([...g.units.values()] as any[]).filter((u) => !u.dead && u.owner === 1 && !u.bystander);
  const chiefs = ['caceres', 'salazar', 'gasto', 'samaniego'];
  const men = () => mine().filter((u) => u.kind !== 'worker' && !chiefs.includes(u.tag));
  const lead = () => mine().filter((u) => chiefs.includes(u.tag));
  const hands = () => mine().filter((u) => u.kind === 'worker');
  const far = (u: any, p: Spot) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const go = (units: any[], to: Spot, kind = 'attack_move', near = 5) => {
    for (const u of units) {
      const o = u.orderQueue[0]?.target;
      if (far(u, to) <= near || (o && Math.hypot(o.x - to.x, o.z - to.z) < 1)) continue;
      g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind, target: to }, clear: true }, false);
    }
  };
  /** Takes a place: to its middle, and then after whoever is left near it. */
  const take = (units: any[], id: string, reach: number) => {
    const to = spot(id);
    const last = foes().find((u) => far(u, to) < reach);
    const there = units.filter((u) => far(u, to) < 16).length > units.length / 2;
    go(units, last && there ? { x: Math.round(last.pos.x), z: Math.round(last.pos.z) } : to, 'attack_move', 3);
  };

  const think = () => {
    const all = men();
    // --- I
    if (on('a1_galgas')) go(hands().slice(0, 4), spot('a1_galgas'), 'move', 6);
    if (on('a1_trinchera')) go(hands().slice(4, 7), spot('a1_trinchera'), 'move', 6);
    if (on('a1_ollas') && !plan.bare) go(hands().slice(7), spot('a1_ollas'), 'move', 5);
    if (!done('a1_ahora') && !done('a1_batir')) {
      go(all.slice(0, 10), spot('a1_ocultos'), 'move', 7);
      go([...all.slice(10), ...lead()], { x: 226, z: 96 }, 'move', 7);
    }
    if (on('a1_ahora') && foes().filter((u) => Math.hypot(u.pos.x - 253, u.pos.z - 68) < 11).length >= 5)
      press('a1_ahora');
    if (on('a1_batir') && done('a1_ahora')) {
      const last = foes()[0];
      if (last) go(all, { x: Math.round(last.pos.x), z: Math.round(last.pos.z) }, 'attack_move', 2);
    }
    if (on('a1_comas')) press(plan.comas ? 'a1_comas' : 'a1_valle');
    // --- II
    if (on('a2_llegan') || on('a2_resiste')) {
      const crew = hands().filter((u) => !String(u.tag ?? '').startsWith('familias'));
      if (!plan.bare) {
        if (on('a2_puente')) go(crew.slice(0, 4), spot('a2_puente'), 'move', 6);
        if (on('a2_grano')) go(crew.slice(4), spot('a2_grano'), 'move', 6);
        if (on('a2_sicaya')) go(all.slice(0, 1), spot('a2_sicaya'), 'move', 5);
        if (on('a2_chupaca')) go(all.slice(1, 2), spot('a2_chupaca'), 'move', 5);
      }
      if (done('a2_puente') || state('a2_puente') === 'failed') go(crew.slice(0, 4), { x: 28, z: 210 }, 'move', 8);
      go([...all.slice(2), ...lead()], spot('a2_resiste'), 'attack_move', 12);
    }
    if (on('a2_alturas')) go(mine(), spot('a2_alturas'), 'move', 10);
    // --- III
    if (on('a3_fuego')) {
      const wing = all.filter((u) => u.pos.x > 226);
      if (!plan.bare) go(wing, spot('a3_flanco'), 'move', 8);
      if (plan.bare || done('a3_flanco')) press('a3_fuego');
    }
    if (on('a3_marcavalle')) take(all, 'a3_marcavalle', 21);
    if (on('a3_pucara')) take(all, 'a3_pucara', 21);
    if (done('a3_fuego') && !done('a3_pucara')) go(lead(), { x: 200, z: 296 }, 'move', 6);
    // --- IV
    const mouths = ['a4_norte', 'a4_este', 'a4_sur', 'a4_oeste'];
    const next = mouths.find((id) => on(id));
    if (next) {
      take(all, next, 9);
      go(lead(), { x: 200, z: 118 }, 'move', 6);
    }
    if (on('a4_cerco')) go(all, spot('a4_cerco'), 'attack_move', 10);
    // --- V
    if (on('a5_tarmatambo')) press(plan.road ? 'a5_tarmatambo' : 'a5_sanjuan');
    if (on('a5_ruinas')) go(all, spot('a5_ruinas'), 'attack_move', 14);
    if (on('a5_altura')) take(all, 'a5_altura', 14);
    if (on('a5_retaguardia') && !plan.bare) {
      const last = foes().find((u) => u.tag === 'retaguardia');
      if (last) go(all, { x: Math.round(last.pos.x), z: Math.round(last.pos.z) }, 'attack_move', 3);
    }
    if (on('a5_tarma')) go(mine(), spot('a5_tarma'), 'move', 8);
  };

  return { think, state, men };
}
