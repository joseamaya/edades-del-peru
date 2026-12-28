/**
 * A player for La Gran Rebelión, shared by the headless playthroughs and the browser one. It has no reference
 * outside its own body: the browser test sends its source to the page.
 */
export interface TupacPlan {
  /** Act II: wait for more people to leave the church instead of attacking at once. */
  wait: boolean;
  /** Act IV: attack the Indians in the vanguard too. */
  attack: boolean;
  /** Act III: send hands to the fields; a player who does not is the control. */
  feed?: boolean;
}

export function tupacBot(g: any, plan: TupacPlan, press: (id: string) => void, handOver: (id: string) => void) {
  type Spot = { x: number; z: number };
  const m = g.mission;
  const state = (id: string): string => m.getObjectiveState(id);
  const on = (id: string) => state(id) === 'activo';
  const spot = (id: string) =>
    g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as { x: number; z: number };
  const all = () => ([...g.units.values()] as any[]).filter((u) => !u.dead);
  const tagged = (tag: string) => all().filter((u) => u.tag === tag);
  const fighters = () =>
    all().filter(
      (u) =>
        u.owner === 0 && !u.tag && !u.bystander && ['soldier', 'inca_slinger', 'rifleman', 'cavalry'].includes(u.kind),
    );
  const hands = () => all().filter((u) => u.owner === 0 && !u.tag && !u.bystander && u.kind === 'worker');
  const far = (u: any, p: Spot) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const go = (units: any[], to: Spot, kind = 'attack_move', near = 5) => {
    for (const u of units) {
      const o = u.orderQueue[0]?.target;
      if (far(u, to) <= near || (o && Math.hypot(o.x - to.x, o.z - to.z) < 1)) continue;
      g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind, target: to }, clear: true }, false);
    }
  };
  /** The army in as many bodies as there are open places, each man to the place his turn gives him. */
  const share = (men: any[], ids: string[], kind = 'attack_move') => {
    const goals = ids.filter(on);
    if (!goals.length) return false;
    const sorted = [...men].sort((a, b) => a.id - b.id);
    goals.forEach((id, i) =>
      go(
        sorted.filter((_, k) => k % goals.length === i),
        spot(id),
        kind,
      ),
    );
    return true;
  };
  const farm = () => {
    const fields = ([...g.buildings.values()] as any[]).filter((b) => b.owner === 0 && b.kind === 'farm' && !b.dead);
    hands().forEach((u, i) => {
      if (u.orderQueue.length || !fields.length) return;
      const f = fields[i % fields.length];
      g.executeCommand(
        {
          kind: 'order',
          unitIds: [u.id],
          order: { kind: 'gather', entityId: f.id },
          clear: true,
        },
        false,
      );
    });
  };

  let cloth = '';
  const think = () => {
    const army = fighters();
    const lord = tagged('tupac_amaru');
    if (plan.feed !== false && !on('a5_muro')) farm();
    share(army, ['a1_fusiles', 'a1_mulas']);
    if (on('a1_obraje')) go(army, { x: 152, z: 211 });
    const deliver = ['bonus_acos', 'a1_acomayo', 'a1_pomacanchi'].filter(on);
    if (deliver.length) {
      if (!deliver.includes(cloth)) cloth = deliver[0]!;
      go(tagged('telas'), spot(cloth), 'move');
      go(army, { x: 176, z: 172 }, 'move', 12);
    }
    const exits = ['a2_noroeste', 'a2_nordeste', 'a2_sur'];
    if (exits.some((id) => on(id))) {
      const men = army.filter((u) => u.kind !== 'cavalry').sort((a, b) => a.id - b.id);
      exits.forEach((id, i) => {
        const mine = men.filter((_, k) => k % 3 === i);
        // Round the village, not across its square.
        const side = i === 0 ? { x: 156, z: 118 } : { x: 232, z: 120 };
        const around = mine.filter((u) => i < 2 && u.pos.z > 128);
        go(around, side, 'move', 2);
        go(
          mine.filter((u) => !around.includes(u)),
          spot(id),
          'move',
          4,
        );
      });
    }
    if (on('a2_esperar')) press(plan.wait ? 'a2_esperar' : 'a2_atacar');
    if (on('a2_batalla')) go(army, { x: 196, z: 131 });
    if (on('a3_viveres') && g.players[0].resources.food >= 130) handOver('tupac_viveres');
    if (on('a3_puente') || on('a3_centinela_norte') || on('a3_centinela_oeste')) {
      const men = [...army].sort((a, b) => a.id - b.id);
      go(men.slice(0, 5), spot('a3_centinela_norte'), 'attack_move');
      go(men.slice(5, 10), spot('a3_centinela_oeste'), 'attack_move');
      go([...men.slice(10), ...tagged('honderas'), ...tagged('tomasa_tito')], spot('a3_puente'));
    }
    if (on('a4_subir')) {
      go([...army, ...tagged('honderas')], spot('a4_subir'));
      if (army.filter((u) => far(u, spot('a4_subir')) < 16).length > 8) go(lord, { x: 100, z: 36 }, 'move', 3);
    }
    if (on('a4_canones') || on('a4_figueroa')) go(army, { x: 96, z: 40 }, 'move', 12);
    if (on('a4_figueroa')) go(lord, spot('a4_figueroa'), 'move', 3);
    if (on('a4_bateria')) go(army, { x: 84, z: 71 });
    if (on('a4_contener')) press(plan.attack ? 'a4_atacar' : 'a4_contener');
    if (on('a4_sostener')) go(army, spot('a4_sostener'), 'attack_move', 9);
    if (on('a4_vanguardia')) {
      const foe = tagged('vanguardia')[0];
      if (foe) go(army, { x: foe.pos.x, z: foe.pos.z }, 'attack_move', 4);
    }
    if (on('a4_retirada')) {
      // He rides behind his army, not ahead of it.
      const last = Math.max(...army.map((u) => u.pos.z), 0);
      if (!army.length || last > 150 || lord.some((u) => u.pos.z > 120)) go(lord, spot('a4_retirada'), 'move', 3);
      go(army, spot('a4_retirada'), 'move', 8);
    }
    if (on('a5_muro')) {
      go(hands(), spot('a5_muro'), 'move', 7);
      go(army, { x: 238, z: 222 }, 'move', 8);
    }
    if (on('a5_resistir')) go(army, { x: 238, z: 216 }, 'attack_move', 9);
    if (on('a5_diego')) {
      go(tagged('familia'), { x: 206, z: 296 }, 'attack_move');
      // His escort clears the road; he does not ride past it into the dragoons.
      const diego = tagged('diego_cristobal');
      const chased = diego.some((d) => all().some((u) => u.owner === 1 && far(u, d.pos) < 24));
      go(diego, chased ? { x: 236, z: 236 } : spot('a5_diego'), 'move', 3);
    }
  };

  return { think, state, fighters, hands };
}
