/**
 * A player for El último Inca, shared by the headless playthroughs and the browser one. It has no reference outside its
 * own body: the browser test sends its source to the page.
 */
export interface VilcabambaPlan {
  /** Act I: stays in the forest for both stretches, or goes at the first. */
  forest: 'largo' | 'corto';
  /** Act II: drops the stones on every company, or leaves after the first. */
  rock: 'todo' | 'poco';
  /** Act III. */
  fort: 'resistir' | 'salvar';
  /** Act IV: what the porters go for first. */
  first: 'gente' | 'comida' | 'idolo';
  /** Act V. */
  loads: 'dejar' | 'conservar';
  /** Decides nothing that can be left undecided. */
  mute?: boolean;
  /** Gives no orders at all. */
  asleep?: boolean;
}

export function vilcabamba1572Bot(g: any, plan: VilcabambaPlan, press: (id: string) => void) {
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
  const men = () => mine().filter((u) => u.kind !== 'worker' && u.tag !== 'tupac_amaru_i' && u.tag !== 'gigante');
  const tagged = (start: string) => mine().filter((u) => (u.tag ?? '').startsWith(start));
  const foes = (near: Spot, reach: number) =>
    ([...g.units.values()] as any[]).filter(
      (u) => !u.dead && u.owner === 1 && Math.hypot(u.pos.x - near.x, u.pos.z - near.z) <= reach,
    );
  const far = (u: any, p: Spot) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const go = (units: any[], to: Spot, kind = 'attack_move', near = 5) => {
    for (const u of units) {
      const o = u.orderQueue[0]?.target;
      if (far(u, to) <= near || (o && Math.hypot(o.x - to.x, o.z - to.z) < 1)) continue;
      g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind, target: to }, clear: true }, false);
    }
  };
  const choose = (id: string) => {
    if (on(id) && !plan.mute) press(id);
  };
  const BOSQUE = { x: 112, z: 48 };
  const FUERTE = { x: 236, z: 162 };

  const think = () => {
    if (plan.asleep) return;
    // --- I: a gang to each trail, then all to the thickets beside the clearing
    if (on('a1_vienen')) {
      const open = ['a1_medio', 'a1_norte', 'a1_sur', 'a1_claro'].filter(on);
      const gangs = [men().slice(0, 11), men().slice(11)];
      gangs.forEach((gang, i) => {
        const at = open[i] ?? open[0];
        if (at) go(gang, spot(at), 'move', 4);
      });
    } else if (on('a1_ahora')) {
      const half = men();
      go(
        half.filter((_, i) => i % 2 === 0),
        { x: 104, z: 36 },
        'move',
        6,
      );
      go(
        half.filter((_, i) => i % 2 === 1),
        { x: 106, z: 61 },
        'move',
        6,
      );
      if (done('a1_dentro')) choose('a1_ahora');
    } else if (done('a1_ahora') && !done('a1_retirada')) {
      go(men(), { x: BOSQUE.x - 4, z: BOSQUE.z }, 'attack_move', 9);
      if (plan.forest === 'corto' ? done('a1_tramo_1') : done('a1_tramo_2')) choose('a1_retirada');
    }
    // --- II
    if (done('a1_fin') && !done('a2_basta')) {
      go(
        men(),
        on('a2_sube') || done('a2_canaris') || !on('a2_canaris') ? spot('a2_sube') : { x: 219, z: 86 },
        'attack_move',
        6,
      );
      for (const n of [1, 2, 3])
        if (on(`a2_suelta_${n}`) && done(`a2_encima_${n}`) && !done(`a2_pasa_${n}`)) choose(`a2_suelta_${n}`);
      if (plan.rock === 'poco' && done('a2_sigue_1')) choose('a2_basta');
    }
    // --- III
    if (done('a2_fin') && !done('a3_fin')) {
      if (on('a3_galgas') && !on('a3_resistir'))
        go(
          men().filter((u) => !['guarnicion', 'flecheros'].includes(u.tag)),
          spot('a3_galgas'),
          'attack_move',
          6,
        );
      choose('a3_soltar');
      choose(`a3_${plan.fort}`);
      if (done('a3_resistir') && !done('a3_basta'))
        go(
          men().filter((u) => u.tag !== 'flecheros'),
          FUERTE,
          'attack_move',
          5,
        );
      if (on('a3_baja')) go(men(), spot('a3_baja'), 'move', 6);
    }
    // --- IV
    if (on('a4_noche')) {
      choose(`a4_primero_${plan.first}`);
      const band = men();
      const doors = ['a4_avisa_naciente', 'a4_avisa_sur', 'a4_avisa_poniente'].filter(on);
      const crew = band.slice(0, 6);
      if (doors.length) go(crew, spot(doors[0]!), 'move', 3);
      else if (on('a4_quema_depositos')) go(crew, spot('a4_quema_depositos'), 'move', 4);
      else if (on('a4_quema_sol')) go(crew, spot('a4_quema_sol'), 'move', 4);
      if (on('a4_rebato') && band.length >= 13) go(band.slice(6), spot('a4_rebato'), 'attack_move', 7);
      else go(band.slice(6), { x: 166, z: 198 }, 'attack_move', 8);
      const porters = tagged('cargadores');
      const jobs = (plan.first === 'idolo' ? ['a4_idolo', 'a4_comida'] : ['a4_comida', 'a4_idolo']).filter(on);
      if (jobs.length) go(porters, spot(jobs[0]!), 'move', 3);
      if (
        on('a4_irse') &&
        done('a4_quema_depositos') &&
        done('a4_quema_sol') &&
        !['a4_sale_1', 'a4_sale_2', 'a4_sale_3', 'a4_sale_4', 'a4_sale_5', 'a4_sale_6'].some((id) => !done(id))
      )
        choose('a4_irse');
    }
    // --- V
    if (done('a4_fin') && !done('a5_noche')) {
      choose(`a5_${plan.loads}`);
      const lead = tagged('tupac_amaru_i');
      const goal = ['a5_playa', 'a5_bohio', 'a5_tramo', 'a5_claro'].find(on);
      if (goal) go(lead, spot(goal), 'move', 5);
      const last = tagged('rezagados');
      if (last.length) go(last, spot('a5_bohio'), 'move', 5);
      const tail = (last.length ? last : lead).reduce((a, b) => (b.pos.x > a.pos.x ? b : a), last[0] ?? lead[0]);
      if (on('a5_cubre')) go(men(), spot('a5_cubre'), 'attack_move', 9);
      else if (tail) {
        const near = foes(tail.pos, 40);
        const to = near.length ? near.reduce((a, b) => (far(tail, a.pos) < far(tail, b.pos) ? a : b)).pos : tail.pos;
        go(men(), { x: Math.round(to.x / 8) * 8, z: Math.round(to.z / 8) * 8 }, 'attack_move', 5);
      }
    }
  };

  return { think, state, men, mine };
}
