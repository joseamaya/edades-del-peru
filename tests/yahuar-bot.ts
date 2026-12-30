/**
 * A player for Yahuar Pampa, shared by the headless playthroughs and the browser one. It has no reference outside
 * its own body: the browser test sends its source to the page.
 */
export interface YahuarPlan {
  /** Meet Asto Huaraca before the line and win a night. */
  parley: boolean;
  /** Ring the wood where Urco's men wait instead of riding on. */
  ring: boolean;
  /** Do the optional goals of the battles: the two sides of the image, the camp's road. */
  bold: boolean;
}

export function yahuarBot(g: any, plan: YahuarPlan, press: (id: string) => void) {
  const m = g.mission;
  const state = (id: string): string => m.getObjectiveState(id);
  const on = (id: string) => state(id) === 'activo';
  const done = (id: string) => state(id) === 'completed';
  const spot = (id: string) => {
    const o = m.def.objectives.find((x: any) => x.id === id);
    if (!o?.pos) throw new Error(`no place for ${id}`);
    return g.resolveMissionPoint(o.pos) as { x: number; z: number };
  };
  const all = () => [...g.units.values()] as any[];
  const mine = () => all().filter((u) => u.owner === 0 && !u.dead && !u.bystander);
  const workers = () => mine().filter((u) => u.kind === 'worker');
  const by = (tag: string) => mine().find((u) => u.tag === tag && !u.beaten);
  const cusi = () => by('cusi_yupanqui');
  const fighters = () => mine().filter((u) => u.kind !== 'worker' && u.kind !== 'scout' && u.tag !== 'cusi_yupanqui');
  const far = (u: any, p: { x: number; z: number }) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const give = (u: any, order: any) => g.executeCommand({ kind: 'order', unitIds: [u.id], order, clear: true }, false);
  const walk = (units: any[], to: { x: number; z: number }, near = 4) => {
    units.filter(Boolean).forEach((u, i) => {
      const target = { x: to.x + ((i % 5) - 2) * 1.5, z: to.z + (Math.floor(i / 5) - 1) * 1.5 };
      if (far(u, target) < near) return;
      const o = u.orderQueue[0];
      if (o?.kind === 'move' && o.target && Math.hypot(o.target.x - target.x, o.target.z - target.z) < 1) return;
      give(u, { kind: 'move', target });
    });
  };
  const fight = (units: any[], to: { x: number; z: number }) => {
    units.filter(Boolean).forEach((u, i) => {
      if (u.orderQueue.length && u.orderQueue[0].kind !== 'move') return;
      const target = { x: to.x + ((i % 5) - 2) * 1.6, z: to.z + (Math.floor(i / 5) - 1) * 1.6 };
      if (far(u, target) < 5) return;
      give(u, { kind: 'attack_move', target });
    });
  };
  const foes = (at: { x: number; z: number }, radius: number) =>
    all().filter((u) => u.owner === 1 && !u.dead && u.targetable && !u.routed && far(u, at) < radius);
  const nearest = (at: { x: number; z: number }, radius: number) =>
    foes(at, radius).sort((a, b) => far(a, at) - far(b, at))[0];
  const guard = (units: any[], post: { x: number; z: number }, radius: number) => {
    const foe = nearest(post, radius);
    if (foe) fight(units, { x: foe.pos.x, z: foe.pos.z });
    else walk(units, post, 7);
  };
  const buildings = (kind: string) =>
    [...g.buildings.values()].filter((b: any) => b.owner === 0 && !b.dead && b.kind === kind) as any[];
  const raise = (kind: string, near: { x: number; z: number }, crew: any[], reach = 0): boolean => {
    const pending = buildings(kind).find((b) => !b.constructionComplete);
    if (pending) {
      for (const u of crew)
        if (u.orderQueue[0]?.entityId !== pending.id) give(u, { kind: 'build', entityId: pending.id });
      return true;
    }
    for (let r = 0; r <= reach; r += 4)
      for (let a = 0; a < (r ? 8 : 1); a++)
        if (g.placeBuilding(kind, near.x + Math.cos((a * Math.PI) / 4) * r, near.z + Math.sin((a * Math.PI) / 4) * r))
          return true;
    return false;
  };
  const gather = (crew: any[], resource: 'food' | 'wood' | 'stone', near: { x: number; z: number }) => {
    for (const u of crew) {
      const o = u.orderQueue[0];
      if (o?.kind === 'gather' && g.resourceNodes.get(o.entityId)?.resource === resource) continue;
      const node = ([...g.resourceNodes.values()] as any[])
        .filter((n) => !n.dead && !n.depleted && n.resource === resource)
        .sort((a, b) => far(a, near) - far(b, near))[0];
      if (node) give(u, { kind: 'gather', entityId: node.id });
    }
  };
  /** Three posts of a two-post task: a captain with his share of the men. */
  const send = (captain: string, men: any[], to: { x: number; z: number }) => {
    const lead = by(captain);
    if (!lead) return false;
    const foe = nearest(to, 10);
    if (foe) fight([lead, ...men], { x: foe.pos.x, z: foe.pos.z });
    else walk([lead, ...men], to, 3);
    return true;
  };
  /** The prince in the middle of his men, on the side away from the enemy, and behind them once he is hurt. */
  const lead = (at: { x: number; z: number }) => {
    const c = cusi();
    const men = fighters().filter((u) => far(u, at) < 45);
    if (!c) return;
    const x = men.length ? men.reduce((sum, u) => sum + u.pos.x, 0) / men.length : at.x;
    const z = men.length ? men.reduce((sum, u) => sum + u.pos.z, 0) / men.length : at.z;
    const back = c.hp < c.maxHp * 0.6 ? 34 : 9;
    const away = Math.hypot(x - at.x, z - at.z) || 1;
    walk([c], { x: x + ((x - at.x) / away) * back, z: z + ((z - at.z) / away) * back }, 3);
  };
  /** Behind the plaza's edge, out of the slings' reach. */
  const REAR = { x: 178, z: 188 };
  const hurt = () => cusi() && cusi().hp < cusi().maxHp * 0.3;
  const log: Record<string, number> = {};
  const strength: Record<string, number> = {};
  let ticks = 0;
  const seat = g.playerCenter(0) as { x: number; z: number };

  const prepare = () => {
    const r = g.players[0].resources;
    const crew = workers();
    const pits = on('a1_hoyos') && (r.wood >= 40 || m.holdProgress?.('a1_hoyos') > 0);
    if (on('a1_mensajeros')) press('a1_mensajeros');
    if (on('a1_esperar') && !plan.parley) press('a1_esperar');
    if (on('a1_parlamento') && plan.parley) press('a1_parlamento');
    const line = spot('a1_carmenca');
    const post = { x: line.x + 7, z: line.z + 6 };
    if (on('a1_encuentro')) walk([cusi(), ...fighters().slice(0, 8)], spot('a1_encuentro'), 3);
    else if (on('a1_palabras')) return;
    else if (on('a1_rina')) guard(fighters(), spot('a1_encuentro'), 30);
    else if (on('a1_fuente')) {
      walk([cusi()], spot('a1_fuente'), 3);
      walk(fighters(), post, 7);
    } else walk([cusi(), ...fighters()], post, 7);
    if (pits) return walk(crew, spot('a1_hoyos'), 4);
    if (on('a1_estacas') && r.wood >= 20) return walk(crew, spot('a1_estacas'), 4);
    if (on('a1_tierras') && r.wood >= 40) {
      if (raise('house', { x: seat.x + 6, z: seat.z + 22 }, crew, 24)) return;
    }
    const nodes = (m.def.objectives.find((o: any) => o.id === 'a1_pircas')?.nodes ?? []) as any[];
    const open = nodes
      .map((n) => g.resolveMissionPoint(n))
      .find((p) => !buildings('wall').some((b) => far(b, p) < 2.6));
    if (on('a1_pircas')) {
      if (buildings('wall').some((b) => !b.constructionComplete)) return void raise('wall', line, crew);
      if (open && r.stone >= 10 && raise('wall', open, crew)) return;
      return gather(crew, 'stone', { x: 255, z: 128 });
    }
    if (on('a1_acceso')) {
      if (raise('gate', line, crew)) return;
      return gather(crew, 'stone', { x: 255, z: 128 });
    }
    if (on('a1_listo')) return walk([cusi(), ...fighters()], line, 6);
    gather(crew, 'wood', seat);
  };

  /** One second of thought. */
  const think = (): void => {
    ticks++;
    for (const o of m.def.objectives)
      if (done(o.id) && log[o.id] === undefined) {
        log[o.id] = ticks;
        strength[o.id] = fighters().length;
      }
    if (on('a1_carmenca')) return walk([cusi(), ...fighters()], spot('a1_carmenca'));
    if (!done('a1_alarma')) return prepare();
    const men = fighters().filter((u) => u.tag !== 'apu_mayta' && u.tag !== 'vicaquirao');
    const carmenca = { x: spot('a1_carmenca').x + 7, z: spot('a1_carmenca').z + 6 };
    if (!done('a3_carga')) {
      walk(workers(), { x: seat.x + 18, z: seat.z + 14 }, 8);
      if (!['obj_defend', 'a2_oeste', 'a2_sur'].every(done)) {
        const post = !done('obj_defend') ? carmenca : !done('a2_oeste') ? { x: 182, z: 204 } : { x: 184, z: 230 };
        lead(post);
        return guard(fighters(), post, done('obj_defend') ? 46 : 34);
      }
      return walk([...fighters(), cusi()], spot('a3_carga'), 8);
    }
    if (on('a3_imagen')) {
      const image = spot('a3_imagen');
      let rest = men;
      if (plan.bold) {
        for (const [id, captain] of [
          ['a3_apu', 'apu_mayta'],
          ['a3_vica', 'vicaquirao'],
        ] as const)
          if (on(id) && by(captain)) {
            lead({ x: 158, z: 194 });
            return void send(captain, rest, spot(id));
          }
        rest = fighters();
      } else rest = fighters();
      // He has to stand by it: if he is hurt, only once nobody is left who can reach him from afar.
      const foe = nearest(image, hurt() ? 34 : 16);
      if (foe) {
        if (hurt()) walk([cusi()], REAR);
        else lead(image);
        return fight(rest, { x: foe.pos.x, z: foe.pos.z });
      }
      return walk([cusi(), ...rest], image, 5);
    }
    if (on('a3_huida')) {
      // The host breaks round the image: the men see it off while the prince, if hurt, keeps out of the press.
      if (hurt()) walk([cusi()], REAR);
      const foe = nearest(spot('a3_imagen'), hurt() ? 34 : 16);
      return void (foe && fight(fighters(), { x: foe.pos.x, z: foe.pos.z }));
    }
    if (on('a3_persigue')) return walk([cusi(), ...fighters()], spot('a3_persigue'), 5);
    if (on('a4_marcha')) {
      if (plan.bold && on('a4_reconocer') && by('vicaquirao')) walk([by('vicaquirao')], spot('a4_reconocer'), 3);
      return walk(
        [cusi(), ...fighters().filter((u) => !on('a4_reconocer') || u.tag !== 'vicaquirao')],
        spot('a4_marcha'),
        4,
      );
    }
    if (on('obj_kill')) {
      let rest = fighters();
      if (plan.bold && on('a4_corte') && by('vicaquirao')) {
        send('vicaquirao', men.slice(-7), spot('a4_corte'));
        rest = [by('apu_mayta'), ...men.slice(0, -7)].filter(Boolean);
      }
      const tomay = all().find((u) => u.tag === 'tomay_huaraca' && !u.dead);
      const asto = all().find((u) => u.tag === 'asto_huaraca' && !u.dead);
      const goal = on('a4_tomay') && tomay ? tomay : asto;
      if (!goal) return;
      lead(goal.pos);
      return fight(rest, { x: goal.pos.x, z: goal.pos.z });
    }
    if (on('a4_ruta')) return walk([cusi(), ...fighters()], spot('a4_ruta'), 5);
    if (on('a5_despojos')) return walk([cusi(), ...fighters()], spot('a5_despojos'), 5);
    if (on('a5_seguir')) return press(plan.ring ? 'a5_rodear' : 'a5_seguir');
    if (on('a5_retorno')) {
      if (plan.ring) {
        if (on('a5_cerco_norte') || on('a5_cerco_sur')) {
          const half = Math.ceil(men.length / 2);
          send('vicaquirao', men.slice(0, half), spot('a5_cerco_norte'));
          send('apu_mayta', men.slice(half), spot('a5_cerco_sur'));
          return;
        }
        const left = nearest({ x: 210, z: 116 }, 34);
        if (left) return fight(fighters(), { x: left.pos.x, z: left.pos.z });
      } else {
        const foe = cusi() && nearest(cusi().pos, 18);
        if (foe) fight(fighters(), { x: foe.pos.x, z: foe.pos.z });
        else walk(fighters(), { x: cusi().pos.x + 2, z: cusi().pos.z + 2 }, 6);
        return walk([cusi()], spot('a5_retorno'), 5);
      }
      return walk([cusi(), ...fighters()], spot('a5_retorno'), 5);
    }
    const gate = spot('a5_borla');
    if (on('a5_borla')) return walk([cusi(), ...fighters()], gate, 5);
    if (on('a5_deposito')) raise('mill', spot('a5_deposito'), workers().slice(0, 4), 8);
    if (on('a5_acopio')) {
      const p = g.players[0].resources;
      const crew = on('a5_deposito') ? workers().slice(4) : workers();
      const need: ['stone' | 'wood' | 'food', number][] = [
        ['stone', 200 - p.stone],
        ['wood', 50 - p.wood],
        ['food', 100 - p.food],
      ];
      const short = need.find(([, n]) => n > 0);
      if (short) gather(crew, short[0], short[0] === 'stone' ? { x: 255, z: 128 } : seat);
      return;
    }
    if (!done('a5_muros') && done('a5_acopio') && done('a5_deposito')) {
      if (m.isAwaitingCall('a5_muros')) press('a5_muros');
      return walk(workers(), spot('a5_muros'), 5);
    }
    if (on('a5_plaza')) return walk([cusi(), ...fighters().slice(0, 10)], spot('a5_plaza'), 5);
  };
  return { think, log, strength, fighters, workers, foes, spot, state, cusi, ticks: () => ticks };
}
