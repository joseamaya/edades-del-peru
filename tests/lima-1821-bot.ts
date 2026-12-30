/**
 * A player for El cerco de Lima, shared by the headless playthroughs and the browser one. It has no reference
 * outside its own body: the browser test sends its source to the page.
 */
export interface LimaPlan {
  /** Act III: go for the men at the gate, under the guns, instead of falling back with the first prisoners. */
  risk: boolean;
  /** Act IV: harass Canterac's rearguard for his cattle instead of holding back. */
  harass: boolean;
  /** Cut the roads of Act I; a player who does not is the control. */
  cut?: boolean;
}

export function limaBot(g: any, plan: LimaPlan, press: (id: string) => void, proclaim: () => void) {
  type Spot = { x: number; z: number };
  const m = g.mission;
  const state = (id: string): string => m.getObjectiveState(id);
  const on = (id: string) => state(id) === 'activo';
  const spot = (id: string) =>
    g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
  const all = () => ([...g.units.values()] as any[]).filter((u) => !u.dead);
  const mine = (kinds: string[]) =>
    all().filter((u) => u.owner === 0 && u.tag !== 'san_martin' && !u.bystander && kinds.includes(u.kind));
  const riders = () => mine(['patriota_montonera', 'cavalry']);
  const foot = () => mine(['soldier', 'musketeer', 'rifleman']);
  const far = (u: any, p: Spot) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const go = (units: any[], to: Spot, kind = 'attack_move', near = 6) => {
    for (const u of units) {
      const o = u.orderQueue[0]?.target;
      if (far(u, to) <= near || (o && Math.hypot(o.x - to.x, o.z - to.z) < 1)) continue;
      g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind, target: to }, clear: true }, false);
    }
  };

  /** Five posts on the three roads; each goes for the pack train that comes nearest. */
  const roads = (r: any[], f: any[]) => {
    const posts: [any[], Spot][] = [
      [r.slice(0, 5), { x: 262, z: 144 }],
      [r.slice(5, 10), { x: 236, z: 262 }],
      [r.slice(10), { x: 268, z: 218 }],
      [f.slice(0, 14), { x: 246, z: 150 }],
      [f.slice(14), { x: 222, z: 244 }],
    ];
    const trains = all().filter((u) => u.tag === 'recua');
    for (const [men, post] of posts) {
      const train = trains.filter((u) => far(u, post) < 45).sort((a, b) => far(a, post) - far(b, post))[0];
      if (train) go(men, { x: train.pos.x, z: train.pos.z }, 'attack_move', 3);
      else go(men, post);
    }
  };

  const think = () => {
    const r = riders();
    const f = foot();
    const army = [...f, ...r];
    if (on('a1_hambre') && plan.cut !== false) roads(r, f);
    if (on('a2_legua')) go(r, spot('a2_legua'), 'move');
    if (on('a2_trigo')) {
      // The escort waits on the road; the wheat only sets out once it is there.
      const road = { x: 148, z: 256 };
      go(f, road);
      if (f.some((u) => far(u, road) < 14))
        go(
          all().filter((u) => u.tag === 'trigo'),
          spot('a2_trigo'),
          'move',
        );
    } else if (on('a2_plaza')) {
      const plaza = spot('a2_plaza');
      go(f, { x: plaza.x, z: plaza.z + 8 });
      if (f.some((u) => far(u, plaza) < 16)) proclaim();
    }
    if (on('a3_bellavista')) go(army, spot('a3_bellavista'));
    if (on('a3_presos')) go(army, { x: 88, z: 190 });
    if (on('a3_volver')) press(plan.risk ? 'a3_arriesgar' : 'a3_volver');
    if (on('a3_puerta')) go(army, { x: 74, z: 181 });
    else if (on('a3_retirada')) go(army, spot('a3_retirada'), 'move');
    if (on('a4_contener')) press(plan.harass ? 'a4_hostigar' : 'a4_contener');
    const cattle = on('a4_reses');
    if (cattle && on('a4_mendoza')) go(r, { x: 278, z: 236 });
    for (const id of ['a4_mendoza', 'a4_pino', 'a4_mirones'])
      if (on(id)) go(cattle && id === 'a4_mendoza' ? f : army, spot(id));
    if (on('a5_hambre')) {
      go(f, { x: 92, z: 200 });
      go(r, { x: 84, z: 140 });
    }
    if (on('a5_desertores')) {
      const man = all().find((u) => u.tag === 'salida');
      if (man) go(r, { x: man.pos.x + 9, z: man.pos.z }, 'move', 4);
    }
    if (on('a5_honores')) go(army, spot('a5_honores'));
  };

  return { think, state, foot, riders };
}
