/**
 * A player for La Ciudad de los Reyes, shared by the headless playthroughs and the browser one. It has no reference
 * outside its own body: the browser test sends its source to the page.
 */
export interface LimaPlan {
  /** Act I: the lot raised first. */
  lot: 'casas' | 'almacen' | 'caballeriza';
  /** Act II: how many ride to the ravine. */
  party: 'pocos' | 'muchos';
  /** Act III: back to warn the city, or stand at the pass. */
  night: 'avisar' | 'frenar';
  /** Act IV: up the hill, or the horses kept. */
  siege: 'cerro' | 'guardar';
  /** When the hidden horses are let go: with Quizu in the streets, before, or once he is at the plaza. */
  horses?: 'soon' | 'late';
  /** Decides nothing that can be left undecided. */
  mute?: boolean;
  /** Gives no more orders once the siege begins. */
  asleep?: boolean;
}

export function lima1535Bot(g: any, plan: LimaPlan, press: (id: string) => void) {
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
  const hands = () => mine().filter((u) => u.kind === 'worker' && !u.tag);
  const men = () => mine().filter((u) => u.kind !== 'worker');
  const riders = () => men().filter((u) => u.kind === 'cavalry' && u.tag !== 'pizarro');
  const foot = () => men().filter((u) => u.kind !== 'cavalry' || u.tag === 'pizarro');
  const tagged = (start: string) => mine().filter((u) => (u.tag ?? '').startsWith(start));
  const foes = (near?: Spot, reach = 0) =>
    ([...g.units.values()] as any[]).filter(
      (u) => !u.dead && u.owner === 1 && (!near || Math.hypot(u.pos.x - near.x, u.pos.z - near.z) <= reach),
    );
  const far = (u: any, p: Spot) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const go = (units: any[], to: Spot, kind = 'attack_move', near = 5) => {
    for (const u of units) {
      const o = u.orderQueue[0]?.target;
      if (far(u, to) <= near || (o && Math.hypot(o.x - to.x, o.z - to.z) < 1)) continue;
      g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind, target: to }, clear: true }, false);
    }
  };
  /** Go for the nearest of `prey`, or back to `home` when there is none. */
  const hunt = (units: any[], prey: any[], home: Spot) => {
    if (!prey.length) return go(units, home, 'attack_move', 12);
    for (const u of units) {
      const p = prey.reduce((best, f) => (far(u, f.pos) < far(u, best.pos) ? f : best));
      go([u], { x: Math.round(p.pos.x / 8) * 8, z: Math.round(p.pos.z / 8) * 8 }, 'attack_move', 2);
    }
  };
  const choose = (id: string) => {
    if (on(id) && !plan.mute) press(id);
  };
  const PLAZA = { x: 150, z: 186 };

  const think = () => {
    if (plan.asleep && done('a3_fin')) return;
    // --- I
    if (on('a1_curaca')) go(men(), spot('a1_curaca'), 'move', 6);
    for (const id of ['a1_traza', 'a1_solares', 'a1_obra_casas', 'a1_obra_almacen', 'a1_obra_caballeriza'])
      if (on(id)) go(hands(), spot(id), 'move', 6);
    choose(`a1_${plan.lot}`);
    // --- II
    choose(`a2_${plan.party}`);
    if (on('a2_llega')) go(riders(), spot('a2_llega'), 'attack_move', 6);
    if (on('a2_saca')) {
      go(tagged('socorro_'), { x: 202, z: 264 }, 'move', 5);
      hunt(riders(), foes({ x: 246, z: 280 }, 30), { x: 238, z: 278 });
    }
    // --- III
    if (on('a3_sale')) go(men(), spot('a3_sale'), 'attack_move', 5);
    choose(`a3_${plan.night}`);
    if (on('a3_paso')) go(men(), spot('a3_paso'), 'attack_move', 7);
    else if (on('a3_vuelve')) go(men(), spot('a3_vuelve'), 'move', 5);
    // --- IV
    choose(`a4_${plan.siege}`);
    if (done('a3_fin') && !done('a4_fin')) {
      const storm = on('a4_cumbre');
      const load = ['a4_carga_1', 'a4_carga_2', 'a4_carga_3'].some(on);
      if (storm) go([...riders(), ...foot().slice(0, 8)], spot('a4_cumbre'), 'attack_move', 6);
      else hunt(riders(), foes(load ? { x: 90, z: 214 } : PLAZA, load ? 60 : 55), { x: 128, z: 205 });
      go(storm ? foot().slice(8) : foot(), { x: 158, z: 178 }, 'attack_move', 9);
    }
    // --- V
    if (done('a4_fin') && !done('a5_fin')) {
      go(
        foot().filter((u) => u.tag !== 'huaylas'),
        PLAZA,
        'attack_move',
        9,
      );
      if (on('a5_ahora') && !plan.mute) {
        const ripe = plan.horses === 'soon' || (plan.horses === 'late' ? done('a5_tarde') : done('a5_dentro'));
        if (ripe) press('a5_ahora');
      }
      if (done('a5_ahora')) {
        const lord = foes().filter((u) => u.tag === 'quizu_yupanqui' && u.pos.z > 120);
        hunt([...riders(), ...tagged('huaylas')], lord.length ? lord : foes(PLAZA, 70), PLAZA);
      }
    }
    if (on('a5_persigue')) go(men(), spot('a5_persigue'), 'attack_move', 8);
  };

  return { think, state, men, mine, riders };
}
