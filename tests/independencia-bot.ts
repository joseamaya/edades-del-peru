/**
 * A player for La Independencia, shared by the headless playthroughs and the browser one. It has no reference
 * outside its own body: the browser test sends its source to the page.
 */
export interface IndependenciaPlan {
  /** Act I: the squadron left behind. */
  reserve: 'suarez' | 'bruix';
  /** Act III: what the rearguard brings over. */
  load: 'canon' | 'parque';
  /** Act IV: where Lara's battalion sleeps. */
  camp: 'izquierda' | 'centro';
  /** When the two orders are given: as asked, at once, or long after. */
  timing?: 'soon' | 'late';
  /** Marches, but never gives an order that decides anything: no charge by Córdova, no crossing of the ravine. */
  bare?: boolean;
  /** Stays in the strait of Junín until Canterac comes. */
  linger?: boolean;
  /** Decides nothing that can be left undecided: neither load is chosen, Córdova is never sent. */
  mute?: boolean;
}

export function independenciaBot(g: any, plan: IndependenciaPlan, press: (id: string) => void) {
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
  const chiefs = ['miller', 'suarez', 'bruix', 'silva', 'sucre', 'la_mar', 'cordova', 'lara'];
  const men = () => mine().filter((u) => !chiefs.includes(u.tag));
  const tagged = (...tags: string[]) => mine().filter((u) => tags.includes(u.tag));
  const foes = (...tags: string[]) =>
    ([...g.units.values()] as any[]).filter((u) => !u.dead && u.owner === 1 && tags.includes(u.tag));
  const far = (u: any, p: Spot) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const go = (units: any[], to: Spot, kind = 'attack_move', near = 5) => {
    for (const u of units) {
      const o = u.orderQueue[0]?.target;
      if (far(u, to) <= near || (o && Math.hypot(o.x - to.x, o.z - to.z) < 1)) continue;
      g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind, target: to }, clear: true }, false);
    }
  };
  /** Ride at the nearest of them. */
  const hunt = (units: any[], ...tags: string[]) => {
    const prey = foes(...tags);
    for (const u of units) {
      const p = prey.reduce((best, f) => (!best || far(u, f.pos) < far(u, best.pos) ? f : best), null as any);
      if (p) go([u], { x: Math.round(p.pos.x / 8) * 8, z: Math.round(p.pos.z / 8) * 8 }, 'attack_move', 2);
    }
  };
  const order = (id: string, right: string, late: string) => {
    if (on(id) && (plan.timing === 'soon' || done(plan.timing === 'late' ? late : right))) press(id);
  };

  const think = () => {
    // --- I
    if (on('a1_socavon')) go(tagged('husares_peru'), spot('a1_socavon'), 'move', 6);
    if (on('a1_cobertizo')) go(tagged('granaderos_andes'), spot('a1_cobertizo'), 'move', 6);
    if (on('a1_herraje')) go(men(), spot('a1_herraje'), 'move', 8);
    if (on('a1_revista')) go(mine(), spot('a1_revista'), 'move', 11);
    if (on(`a1_${plan.reserve}`)) press(`a1_${plan.reserve}`);
    // --- II
    if (on('a2_salir') && !plan.linger) go(mine(), spot('a2_salir'), 'move', 9);
    order('a2_carga', 'a2_rebasa', 'a2_tarde');
    if (on('a2_caballeria')) {
      hunt(on('a2_necochea') && !plan.bare ? mine().filter((u) => u.tag !== 'reserva') : mine(), 'caballeria_real');
      const captor = foes('captor')[0];
      if (captor && !plan.bare)
        for (const u of tagged('reserva').slice(0, 3))
          if (u.orderQueue[0]?.entityId !== captor.id)
            g.executeCommand(
              { kind: 'order', unitIds: [u.id], order: { kind: 'attack', entityId: captor.id }, clear: true },
              false,
            );
    }
    // --- III
    if (on('a3_canon') && !plan.mute && plan.load === 'canon') press('a3_canon');
    if (on('a3_parque') && !plan.mute && plan.load === 'parque') press('a3_parque');
    if (!plan.bare && done('a2_noche') && !done('a3_noche')) {
      const rear = tagged('rifles', 'vargas', 'lara');
      const over = { x: 138, z: 250 };
      go(tagged('division_la_mar', 'la_mar', 'division_cordova', 'cordova', 'sucre'), over, 'move', 12);
      if (done('a3_ceja')) go([...rear, ...tagged('miller', 'husares_junin')], over, 'move', 12);
      else go([...rear, ...tagged('miller', 'husares_junin')], spot('a3_ceja'), 'attack_move', 11);
    }
    // --- IV
    if (on('a4_quinua')) go(mine(), spot('a4_quinua'), 'move', 12);
    if (on('a4_ruido')) go([...tagged('banda'), ...tagged('division_cordova')], spot('a4_ruido'), 'move', 8);
    if (on(`a4_${plan.camp}`)) press(`a4_${plan.camp}`);
    // --- V
    if (!plan.bare && done('a5_manana') && !done('a5_fin')) {
      if (!plan.mute) order('a5_cordova', 'a5_bajan', 'a5_formados');
      const left = tagged('division_la_mar', 'la_mar', 'husares_junin', 'miller');
      const lara = tagged('vencedores', 'lara');
      const near = done('a5_izquierda') ? [] : plan.camp === 'izquierda' ? [...left, ...lara] : left;
      const main = mine().filter((u) => !near.includes(u) && u.tag !== 'pieza');
      if (!done('a5_izquierda')) go(near, spot('a5_izquierda'), 'attack_move', 10);
      if (on('a5_cordova')) go(main, { x: 232, z: 240 }, 'attack_move', 10);
      else if (on('a5_centro')) hunt(main, 'centro_real');
      else if (on('a5_virrey')) {
        if (on('a5_canones')) go(main, spot('a5_canones'), 'attack_move', 6);
        else go(main, spot('a5_virrey'), 'attack_move', 6);
      } else if (!done('a5_izquierda')) go(main, spot('a5_izquierda'), 'attack_move', 10);
    }
  };

  return { think, state, men, mine };
}
