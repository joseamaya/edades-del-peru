/**
 * A player for El último bastión, shared by the headless playthroughs and the browser one. It has no reference
 * outside its own body: the browser test sends its source to the page.
 */
export interface FelipePlan {
  /** Act IV: cut the fuses of the Santa Rosa's mines before the assault. */
  cut: boolean;
  /** Act II: go for the families left between the two lines. */
  families: boolean;
}

export function felipeBot(g: any, plan: FelipePlan, press: (id: string) => void, handOver: (id: string) => void) {
  type Spot = { x: number; z: number };
  const m = g.mission;
  const state = (id: string): string => m.getObjectiveState(id);
  const on = (id: string) => state(id) === 'activo';
  const spot = (id: string) => g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as Spot;
  const all = () => ([...g.units.values()] as any[]).filter((u) => !u.dead);
  const mine = (kinds: string[]) =>
    all().filter((u) => u.owner === 0 && u.tag !== 'salom' && !u.bystander && kinds.includes(u.kind));
  const workers = () => mine(['worker']);
  const guns = () => mine(['artillery']);
  const army = () => mine(['soldier', 'musketeer', 'rifleman', 'patriota_montonera', 'cavalry']);
  const far = (u: any, p: Spot) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const go = (units: any[], to: Spot, kind = 'attack_move', near = 6) => {
    for (const u of units) {
      const o = u.orderQueue[0]?.target;
      if (far(u, to) <= near || (o && Math.hypot(o.x - to.x, o.z - to.z) < 1)) continue;
      g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind, target: to }, clear: true }, false);
    }
  };
  const foes = (tag: string) => all().filter((u) => u.tag === tag);
  /** Go for the nearest man of a tag. */
  const hunt = (units: any[], tag: string) => {
    if (!units[0]) return;
    const foe = foes(tag).sort((a, b) => far(a, units[0].pos) - far(b, units[0].pos))[0];
    if (foe) go(units, { x: foe.pos.x, z: foe.pos.z }, 'attack_move', 2);
  };
  const quarry = () => {
    const nodes = ([...g.resourceNodes.values()] as any[]).filter(
      (n) => !n.dead && !n.depleted && n.resource === 'stone',
    );
    for (const u of workers()) {
      if (u.orderQueue.length) continue;
      const node = nodes.sort((a, b) => far(a, { x: 220, z: 179 }) - far(b, { x: 220, z: 179 }))[0];
      if (node)
        g.executeCommand(
          { kind: 'order', unitIds: [u.id], order: { kind: 'gather', entityId: node.id }, clear: true },
          false,
        );
    }
  };
  const salom = () => all().filter((u) => u.tag === 'salom');
  let hauling = false;

  /** Men lost in the trenches are replaced from the barracks of Bellavista. */
  const recruit = (men: any[]) => {
    const barracks = ([...g.buildings.values()] as any[]).find(
      (b) => b.owner === 0 && !b.dead && b.kind === 'barracks' && b.constructionComplete,
    );
    if (barracks && g.players[0].resources.food > 260 && men.length < 34 && barracks.productionQueue.length < 3)
      g.executeCommand({ kind: 'train', buildingId: barracks.id, unit: 'soldier' }, false);
  };

  const think = () => {
    const men = army();
    recruit(men);
    if (on('a1_pastos')) {
      hunt(men, 'pastores');
      quarry();
    }
    if (on('a1_canones')) {
      go(guns(), spot('a1_canones'), 'move');
      go(men, { x: 198, z: 124 });
      quarry();
    }
    if (on('a2_fajinas')) {
      const left = 200 - m.getObjectiveProgress('a2_fajinas').current;
      if (hauling || g.players[0].resources.stone >= left) {
        hauling = true;
        go(workers(), spot('a2_fajinas'), 'move', 5);
        if (workers().some((u) => far(u, spot('a2_fajinas')) < 8)) handOver('bellavista_bateria');
      } else quarry();
    }
    if (on('a2_bateria')) go(workers(), spot('a2_bateria'), 'move', 5);
    if (on('a2_familias') && plan.families && foes('piquete').length) hunt(men, 'piquete');
    else if (on('a2_duelo')) {
      hunt(men, 'baluarte');
      go(guns(), { x: 206, z: 140 }, 'attack_move');
    } else if (on('a2_fajinas') || on('a2_bateria')) go(men, { x: 202, z: 138 });
    for (const [id, cover] of [
      ['a3_zapa1', { x: 184, z: 143 }],
      ['a3_zapa2', { x: 186, z: 134 }],
      ['a3_zapa3', { x: 184, z: 128 }],
    ] as const)
      if (on(id)) {
        go(workers(), spot(id), 'move', 5);
        go(men, cover);
        go(guns(), { x: 206, z: 140 }, 'move');
      }
    if (on('a3_piezas')) {
      hunt(men, 'piezas');
      go(guns(), { x: 204, z: 138 }, 'attack_move');
    }
    if (on('a4_guias')) press(plan.cut ? 'a4_guias' : 'a4_asaltar');
    if (on('a4_corte')) {
      if (foes('ronda').length) hunt(men, 'ronda');
      else go(men, { x: 160, z: 122 });
      if (!foes('ronda').length) go(workers(), spot('a4_corte'), 'move', 4);
    } else if (on('a4_collado') || on('a4_botes')) {
      go(men, spot('a4_collado'));
      go(workers(), { x: 220, z: 179 }, 'move', 12);
    }
    if (on('a4_santa_rosa')) hunt(men, 'santa_rosa');
    if (on('a4_aguantar')) go(men, spot('a4_aguantar'), 'attack_move', 12);
    if (on('a5_toldo')) go(salom(), spot('a5_toldo'), 'move', 3);
    if (on('a5_filas')) go(men, spot('a5_filas'), 'move', 14);
    if (on('a5_llaves')) go(salom(), spot('a5_llaves'), 'move', 3);
  };

  return { think, state, army, workers, guns };
}
