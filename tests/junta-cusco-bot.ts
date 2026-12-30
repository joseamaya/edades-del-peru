/**
 * A player for La Junta del Cusco, shared by the headless playthroughs and the browser one. It has no reference
 * outside its own body: the browser test sends its source to the page.
 */
export interface JuntaPlan {
  /** Act II: the ten muskets go with the column of La Paz. */
  laPaz: boolean;
  /** Act V: the cavalry rides at Ramírez's flanks. */
  flanks: boolean;
  /** Act I: walk past the patrol's fire instead of round it. */
  careless?: boolean;
  /** Act IV: leave the guns behind. */
  noGuns?: boolean;
  /** Act IV: the guns go for Ramírez's rafts before they climb the knoll. */
  rafts?: boolean;
}

export function juntaBot(g: any, plan: JuntaPlan, press: (id: string) => void, handOver: (id: string) => void) {
  type Spot = { x: number; z: number };
  const m = g.mission;
  const state = (id: string): string => m.getObjectiveState(id);
  const on = (id: string) => state(id) === 'activo';
  const done = (id: string) => state(id) === 'completed';
  const spot = (id: string) =>
    g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
  const all = () => ([...g.units.values()] as any[]).filter((u) => !u.dead);
  const tagged = (tag: string) => all().filter((u) => u.tag === tag && !u.bystander);
  const foes = () => all().filter((u) => u.owner === 1 && !u.bystander && u.targetable);
  const fighters = () =>
    all().filter(
      (u) =>
        u.owner === 0 &&
        !u.tag &&
        !u.bystander &&
        ['soldier', 'musketeer', 'patriota_montonera', 'cavalry'].includes(u.kind),
    );
  const hands = () => all().filter((u) => u.owner === 0 && !u.tag && !u.bystander && u.kind === 'worker');
  const guns = () => all().filter((u) => u.owner === 0 && u.kind === 'artillery');
  const far = (u: any, p: Spot) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const go = (units: any[], to: Spot, kind = 'attack_move', near = 5) => {
    for (const u of units) {
      const o = u.orderQueue[0]?.target;
      if (far(u, to) <= near || (o && Math.hypot(o.x - to.x, o.z - to.z) < 1)) continue;
      g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind, target: to }, clear: true }, false);
    }
  };
  /** A walk by stages: each man goes to the first stop he has not passed. */
  const route = (units: any[], stops: Spot[], key: string, near = 4) => {
    for (const u of units) {
      const at = (stage[key] ??= {});
      let i = at[u.id] ?? 0;
      while (i < stops.length - 1 && far(u, stops[i]!) <= near + 1.5) i++;
      at[u.id] = i;
      go([u], stops[i]!, 'move', i === stops.length - 1 ? near : 1);
    }
  };
  const stage: Record<string, Record<number, number>> = {};
  const cutting = new Set<number>();
  const gather = (kind: 'wood' | 'food') => {
    const fields = ([...g.buildings.values()] as any[]).filter((b) => b.owner === 0 && b.kind === 'farm' && !b.dead);
    for (const u of hands()) {
      const job = u.orderQueue[0]?.kind;
      if (job && (kind === 'food' || cutting.has(u.id))) continue;
      if (kind === 'wood') cutting.add(u.id);
      const tree = ([...g.resourceNodes.values()] as any[])
        .filter((r) => r.kind === 'tree' && (r.amount ?? 1) > 0)
        .sort((a, b) => far(u, a.pos) - far(u, b.pos))[0];
      const goal = kind === 'wood' ? tree : fields[0];
      if (goal)
        g.executeCommand(
          { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: goal.id }, clear: true },
          false,
        );
    }
  };

  const think = () => {
    const army = fighters();
    const men = [...army].sort((a, b) => a.id - b.id);
    const lord = tagged('pumacahua');
    const jose = tagged('jose_angulo');
    if (on('a1_presos')) route(army, [{ x: 70, z: 104 }, { x: 92, z: 104 }, spot('a1_presos')], 'presos');
    if (on('a1_cuartel') || on('a1_plaza') || on('a1_caja')) {
      // The yard first, then the eastern way into the square, then round the north of the eastern street.
      const way = plan.careless
        ? [{ x: 92, z: 104 }, { x: 79, z: 92 }, spot('a1_plaza')]
        : [{ x: 92, z: 104 }, { x: 103, z: 90 }, { x: 103, z: 78 }, spot('a1_plaza')];
      if (on('a1_cuartel')) go(jose, spot('a1_cuartel'), 'move', 3);
      else if (on('a1_plaza')) route(jose, way, 'plaza', 3);
      else
        route(
          jose,
          [{ x: 105, z: 69 }, { x: 117, z: 66 }, { x: 117, z: 40 }, { x: 131, z: 42 }, spot('a1_caja')],
          'caja',
          3,
        );
    }
    if (on('a1_presidente') || on('a1_regente')) {
      const east = men.filter((u) => u.pos.x > 110);
      const rest = men.filter((u) => u.pos.x <= 110);
      if (on('a1_regente')) route(east, [{ x: 131, z: 40 }, { x: 117, z: 30 }, spot('a1_regente')], 'regente', 3);
      if (on('a1_presidente'))
        route(
          rest.slice(0, 8),
          [
            { x: 103, z: 78 },
            { x: 80, z: 69 },
            { x: 67, z: 66 },
            { x: 67, z: 40 },
            { x: 53, z: 42 },
            spot('a1_presidente'),
          ],
          'presidente',
          3,
        );
    }
    if (on('a1_cabildo')) {
      go([...jose, ...army.slice(0, 4)], { x: 92, z: 72 }, 'move', 3);
      g.visitHeritage('cusco_cabildo_1814');
    }
    const wood = !on('a1_presos') && !done('a2_lena');
    if (!on('a2_fundir')) gather(wood ? 'wood' : 'food');
    if (on('a2_chinchero')) go(lord, spot('a2_chinchero'), 'move', 4);
    if (on('a2_lena') && g.players[0].resources.wood >= 50) {
      go(hands().slice(0, 1), spot('a2_lena'), 'move', 3);
      handOver('junta_fundicion');
    }
    if (on('a2_fundir')) go(hands(), spot('a2_fundir'), 'move', 7);
    if (on('a2_con_pumacahua')) press(plan.laPaz ? 'a2_a_la_paz' : 'a2_con_pumacahua');
    if (on('a2_lena') || on('a2_salen') || on('a2_fundir')) go(army, { x: 62, z: 150 }, 'move', 14);
    if (on('a3_marcha')) go([...army, ...lord, ...tagged('melgar')], spot('a3_marcha'), 'attack_move', 9);
    if (on('a3_milicia')) go(army, { x: 72, z: 226 }, 'attack_move', 12);
    else if (on('a3_picoaga') || on('a3_moscoso')) {
      const chief = tagged(on('a3_picoaga') ? 'picoaga' : 'moscoso')[0];
      if (chief) go(army, { x: Math.round(chief.pos.x), z: Math.round(chief.pos.z) }, 'attack_move', 2);
    }
    const loma = { x: 224, z: 210 };
    if (on('a4_balsas') && plan.rafts) go(tagged('vivorones'), spot('a4_balsas'), 'move', 4);
    else if (done('a3_moscoso') && !plan.noGuns && !done('a4_canones') && !on('a5_formar'))
      go(tagged('vivorones'), loma, 'move', 4);
    if (on('a4_llano')) go([...army, ...lord, ...tagged('melgar')], spot('a4_llano'), 'attack_move', 10);
    if (on('a4_llalli')) go(army, spot('a4_llalli'), 'attack_move', 11);
    else if (on('a4_adelanto') || on('a4_umachiri') || on('a4_cabeceras')) {
      const guard = on('a4_guardia') ? men.slice(0, 9) : [];
      go(guard, { x: 190, z: 230 }, 'attack_move', 11);
      const next = spot(on('a4_cabeceras') ? 'a4_cabeceras' : 'a4_umachiri');
      go(men.slice(guard.length), next, 'attack_move', 10);
    }
    if (on('a5_formar') || on('a5_linea')) {
      go([...army, ...tagged('melgar')], { x: 190, z: 226 }, 'attack_move', 13);
      go(guns(), { x: 194, z: 214 }, 'move', 8);
      go([...lord, ...tagged('jinetes')], { x: 176, z: 192 }, 'move', 9);
    }
    if (on('a5_flancos')) press(plan.flanks ? 'a5_flancos' : 'a5_cubrir');
    if (on('bonus_rio')) go(tagged('vivorones'), spot('bonus_rio'), 'move', 3);
    if (on('a5_cerros'))
      go([...army, ...lord, ...tagged('jinetes')], spot('a5_cerros'), on('bonus_rio') ? 'move' : 'attack_move', 10);
    if (on('a5_salvar'))
      go([...army, ...lord, ...tagged('jinetes')], spot('a5_salvar'), foes().length ? 'attack_move' : 'move', 9);
  };

  return { think, state, fighters, hands };
}
