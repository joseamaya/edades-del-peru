/**
 * A player for Los hijos de Tambotoco, shared by the headless playthroughs and the browser one. It has no reference
 * outside its own body: the browser test sends its source to the page.
 */
export interface TambotocoPlan {
  /** Ayar Cachi opens the pass with his sling before he is walled in. */
  sling: boolean;
  /** Wait for the harvest before the assault on Copalimayta. */
  harvest: boolean;
}

export function tambotocoBot(g: any, plan: TambotocoPlan, press: (id: string) => void) {
  const m = g.mission;
  const state = (id: string): string => m.getObjectiveState(id);
  const on = (id: string) => state(id) === 'activo';
  const spot = (id: string) => {
    const o = m.def.objectives.find((x: any) => x.id === id);
    if (!o?.pos) throw new Error(`no place for ${id}`);
    return g.resolveMissionPoint(o.pos) as { x: number; z: number };
  };
  const all = () => [...g.units.values()] as any[];
  const mine = () => all().filter((u) => u.owner === 0 && !u.dead);
  const workers = () => mine().filter((u) => u.kind === 'worker');
  const by = (tag: string) => mine().find((u) => u.tag === tag);
  const fighters = () => mine().filter((u) => u.kind !== 'worker' && u.kind !== 'scout' && u.tag !== 'manco_capac');
  const far = (u: any, p: { x: number; z: number }) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const give = (u: any, order: any) => g.executeCommand({ kind: 'order', unitIds: [u.id], order, clear: true }, false);
  const walk = (units: any[], to: { x: number; z: number }, near = 4) => {
    units.forEach((u, i) => {
      const target = { x: to.x + ((i % 5) - 2) * 1.5, z: to.z + (Math.floor(i / 5) - 1) * 1.5 };
      if (far(u, target) < near) return;
      const o = u.orderQueue[0];
      if (o?.kind === 'move' && o.target && Math.hypot(o.target.x - target.x, o.target.z - target.z) < 1) return;
      give(u, { kind: 'move', target });
    });
  };
  const fight = (units: any[], to: { x: number; z: number }) => {
    units.forEach((u, i) => {
      if (u.orderQueue.length && u.orderQueue[0].kind !== 'move') return;
      const target = { x: to.x + ((i % 5) - 2) * 1.6, z: to.z + (Math.floor(i / 5) - 1) * 1.6 };
      if (far(u, target) < 5) return;
      give(u, { kind: 'attack_move', target });
    });
  };
  const foes = (at: { x: number; z: number }, radius: number) =>
    all().filter((u) => u.owner === 1 && !u.dead && u.targetable && !u.routed && far(u, at) < radius);
  /** The front stands at `post` and goes for whoever comes near it. */
  const guard = (post: { x: number; z: number }, radius: number) => {
    const foe = foes(post, radius).sort((a, b) => far(a, post) - far(b, post))[0];
    if (foe) fight(fighters(), { x: foe.pos.x, z: foe.pos.z });
    else walk(fighters(), post, 7);
  };
  const buildings = (kind: string) =>
    [...g.buildings.values()].filter((b: any) => b.owner === 0 && !b.dead && b.kind === kind) as any[];
  const raise = (kind: string, near: { x: number; z: number }, count = 1, crew = 5) => {
    const pending = buildings(kind).find((b) => !b.constructionComplete);
    if (pending) {
      for (const u of workers().slice(0, crew))
        if (u.orderQueue[0]?.entityId !== pending.id) give(u, { kind: 'build', entityId: pending.id });
      return;
    }
    if (buildings(kind).filter((b) => far(b, near) < 40).length >= count) return;
    for (let r = 0; r < 20; r += 4)
      for (let a = 0; a < 8; a++) {
        const x = near.x + Math.cos((a * Math.PI) / 4) * r;
        const z = near.z + Math.sin((a * Math.PI) / 4) * r;
        if (g.placeBuilding(kind, x, z)) return;
      }
  };
  const gather = (crew: any[], resource: 'food' | 'wood', near: { x: number; z: number }, kind?: string) => {
    const farms = resource === 'food' && !kind ? buildings('farm').filter((b) => b.constructionComplete) : [];
    crew.forEach((u, i) => {
      const o = u.orderQueue[0];
      if (o?.kind === 'gather' || o?.kind === 'build') {
        const node = g.resourceNodes.get(o.entityId);
        if (o.kind === 'gather' && (node?.resource === resource || (farms.length && g.buildings.get(o.entityId))))
          return;
      }
      const farm = farms[i % Math.max(1, farms.length)];
      if (farm) return give(u, { kind: 'gather', entityId: farm.id });
      const node = ([...g.resourceNodes.values()] as any[])
        .filter((n) => !n.dead && !n.depleted && n.resource === resource && (!kind || n.kind === kind))
        .sort((a, b) => far(a, near) - far(b, near))[0];
      if (node) give(u, { kind: 'gather', entityId: node.id });
    });
  };
  const share = (near: { x: number; z: number }) => {
    const crew = workers();
    const half = Math.ceil(crew.length / 2);
    gather(crew.slice(0, half), 'wood', near);
    gather(crew.slice(half), 'food', near);
  };
  const train = () => {
    for (const b of buildings('barracks'))
      if (b.constructionComplete) g.executeCommand({ kind: 'train', buildingId: b.id, unit: 'soldier' }, false);
  };
  /** Arm men while there are fewer than `size`, with a barracks of our own if none stands. */
  const recruit = (size: number, near: { x: number; z: number }) => {
    const p = g.players[0];
    if (fighters().length >= size) return;
    if (!buildings('barracks').some((b) => b.constructionComplete)) return raise('barracks', near, 1, 3);
    if (p.populationUsed >= p.populationCap - 1) return raise('house', near, 6, 2);
    train();
  };
  const log: Record<string, number> = {};
  let ticks = 0;
  let retreat = false;
  const seen = (id: string) => (log[id] ??= ticks);

  /** One second of thought. */
  const think = (): void => {
    ticks++;
    for (const o of m.def.objectives) if (state(o.id) === 'completed') seen(o.id);
    if (on('a1_salida')) return walk(mine(), spot('a1_salida'));
    const tambo = spot('a1_tambo');
    if (on('a1_campamento')) return raise('mill', { x: tambo.x - 14, z: tambo.z + 10 });
    if (on('a1_caza')) return gather(workers(), 'food', tambo, 'hunt');
    if (on('a1_tambo')) {
      walk(fighters(), { x: tambo.x + 8, z: tambo.z + 6 });
      return walk(workers(), tambo);
    }
    const hays = spot('a1_haysquisro');
    if (!on('a5_acopio') && state('a2_ofrenda') !== 'completed') share(tambo);
    if (on('a1_haysquisro')) return walk([...fighters(), by('manco_capac')], hays);
    if (on('a1_apartar')) return press(plan.sling ? 'a1_honda' : 'a1_apartar');
    if (on('a2_cachi')) walk([by('ayar_cachi'), by('tambochacay')].filter(Boolean), spot('a2_cachi'), 3);
    if (on('a2_paso')) {
      const army = fighters().filter((u) => plan.sling || u.tag !== 'ayar_cachi');
      return fight(army, spot('a2_paso'));
    }
    if (on('a2_huanacaure')) return walk([...fighters(), by('manco_capac')], spot('a2_huanacaure'));
    if (on('a2_uchu')) return walk([by('ayar_uchu')], spot('a2_uchu'), 3);
    if (on('a2_ofrenda')) return;
    const matahua = spot('a3_huarachico');
    if (on('a3_casas')) {
      walk([...fighters(), by('manco_capac'), by('ayar_auca')], matahua);
      raise('house', { x: matahua.x + 6, z: matahua.z + 6 }, 2, 8);
      if (g.players[0].resources.wood < 40 && !buildings('house').some((b) => !b.constructionComplete))
        gather(workers(), 'wood', matahua);
      return;
    }
    if (on('a3_huarachico')) return walk([by('mama_ocllo'), ...workers(), ...fighters()], matahua, 6);
    if (on('a3_vara_colca')) return press('a3_vara_colca');
    if (on('a3_vara_huanay')) return press('a3_vara_huanay');
    if (on('a3_auca')) return walk([by('ayar_auca')], spot('a3_auca'), 3);
    const huanay = spot('a4_huallas');
    if (on('a4_huallas')) {
      walk([by('manco_capac')], { x: huanay.x - 20, z: huanay.z + 10 });
      fight([by('mama_huaco')], huanay);
      return fight(fighters(), huanay);
    }
    if (on('a4_avance')) return walk([by('manco_capac')], spot('a4_avance'), 3);
    const camp = { x: huanay.x - 8, z: huanay.z + 18 };
    if (on('a4_resiste')) {
      walk([by('manco_capac')], { x: huanay.x - 8, z: huanay.z + 6 });
      return guard(huanay, 26);
    }
    if (on('a4_pronto')) return press(plan.harvest ? 'a4_cosecha' : 'a4_pronto');
    if (on('a4_meses')) {
      walk([by('manco_capac')], { x: huanay.x - 8, z: huanay.z + 6 });
      if (!buildings('mill').some((b) => far(b, huanay) < 40)) return raise('mill', camp);
      if (!buildings('barracks').some((b) => b.constructionComplete)) return raise('barracks', camp);
      if (buildings('farm').filter((b) => b.constructionComplete).length < 2) return raise('farm', camp, 2);
      if (g.players[0].populationUsed >= g.players[0].populationCap - 1 && buildings('house').length < 5)
        raise('house', camp, 5, 2);
      train();
      if (on('a4_segar') && fighters().length >= 24) return press('a4_segar');
      return share(huanay);
    }
    if (on('a4_asalto')) {
      const village = spot('a4_asalto');
      share(huanay);
      if (fighters().length < 6) retreat = true;
      if (fighters().length >= 10) retreat = false;
      if (retreat) {
        recruit(10, camp);
        return guard(huanay, 22);
      }
      const left = foes(village, 22).sort((a, b) => far(a, village) - far(b, village));
      if (left.length) {
        walk([by('manco_capac')], { x: village.x - 24, z: village.z + 16 });
        return fight(fighters(), { x: left[0].pos.x, z: left[0].pos.z });
      }
      return walk([by('manco_capac')], village, 3);
    }
    const plaza = spot('a5_traza');
    const yard = { x: plaza.x + 18, z: plaza.z + 22 };
    if (state('a5_traza') === 'completed') walk([by('manco_capac')], plaza, 6);
    if (on('a5_traza')) {
      walk(fighters(), { x: plaza.x - 4, z: plaza.z + 8 });
      return walk([by('manco_capac'), ...workers().slice(0, 5)], plaza, 5);
    }
    if (on('a5_toma')) {
      share(yard);
      recruit(14, yard);
      if (fighters().length < 12) return guard({ x: plaza.x - 4, z: plaza.z + 8 }, 24);
      const intake = spot('a5_toma');
      const left = foes(intake, 18)[0];
      return left ? fight(fighters(), { x: left.pos.x, z: left.pos.z }) : walk(fighters(), intake);
    }
    if (on('a5_acequia')) {
      walk(fighters(), spot('a5_toma'), 6);
      if (!g.isCanalOpen()) g.toggleCanal();
      return;
    }
    if (on('a5_defensa')) {
      share(yard);
      recruit(18, yard);
      return guard(spot('a5_defensa'), 22);
    }
    if (on('a5_siembra')) return walk(workers().slice(0, 6), spot('a5_siembra'));
    // Raising the canchas: the warriors keep the plaza, the crews the store and then the walls.
    if (state('a5_traza') === 'completed' && state('a5_fundada') !== 'completed') {
      guard({ x: plaza.x - 2, z: plaza.z + 6 }, 26);
      if (!buildings('mill').some((b) => b.constructionComplete && far(b, plaza) < 40)) return raise('mill', yard);
      if (buildings('farm').filter((b) => b.constructionComplete && far(b, plaza) < 45).length < 2)
        return raise('farm', yard, 2);
      if (g.players[0].resources.food > 200 && g.players[0].resources.wood > 60) recruit(14, yard);
      // The alcabizas come back while the walls go up: men first, with the timber the canchas would take.
      const armed = buildings('barracks').some((b) => b.constructionComplete);
      if (armed && g.players[0].resources.food > 200 && fighters().length < 14) {
        recruit(14, yard);
        return share(yard);
      }
      const turn = ['a5_quinti', 'a5_chumpi', 'a5_sayri', 'a5_yaram'].find(on);
      if (turn && g.players[0].resources.wood > 5 && g.players[0].resources.food > 10)
        return walk(workers(), spot(turn));
      return share(yard);
    }
  };
  return { think, log, fighters, workers, foes, spot, state, ticks: () => ticks };
}
