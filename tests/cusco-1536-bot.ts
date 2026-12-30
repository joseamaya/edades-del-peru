/**
 * A player for Cusco en llamas, shared by the headless playthroughs and the browser one. It has no reference
 * outside its own body: the browser test sends its source to the page.
 */
export interface CuscoPlan {
  /** Act I: the quarter burnt first. */
  quarter: 'colcampata' | 'coracora';
  /** Act II: after the riders, or on the walls. */
  ruse: 'perseguir' | 'quedarse';
  /** Act III: how many leave with Villac Umu. */
  party: 'pocos' | 'muchos';
  /** Act IV: how many go home to sow. */
  sowing: 'mitad' | 'casi';
  /** When the water is let go: with the horses in the plain, before, or once they are at the gate. */
  water?: 'soon' | 'late';
  /** Decides nothing that can be left undecided. */
  mute?: boolean;
  /** Does only what the mission cannot go on without: nothing optional is prepared or defended. */
  bare?: boolean;
  /** Gives no more orders once Hernando is on the plain. */
  asleep?: boolean;
}

export function cusco1536Bot(g: any, plan: CuscoPlan, press: (id: string) => void) {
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
  const hands = () => mine().filter((u) => u.kind === 'worker');
  const men = () => mine().filter((u) => u.kind !== 'worker');
  const slings = () => men().filter((u) => u.kind === 'inca_slinger');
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
  /** Go for the nearest of them. */
  const hunt = (units: any[], ...tags: string[]) => {
    const prey = foes(...tags);
    for (const u of units) {
      const p = prey.reduce((best, f) => (!best || far(u, f.pos) < far(u, best.pos) ? f : best), null as any);
      if (p) go([u], { x: Math.round(p.pos.x / 8) * 8, z: Math.round(p.pos.z / 8) * 8 }, 'attack_move', 2);
    }
  };
  const choose = (id: string) => {
    if (on(id) && !plan.mute) press(id);
  };
  const half = (units: any[], side: 0 | 1) => units.filter((_, i) => i % 2 === side);
  const optional = (id: string) => on(id) && !plan.bare;

  const think = () => {
    if (plan.asleep && done('a5_llegan')) return;
    // --- I
    if (on('a1_piedras')) go(hands(), spot('a1_piedras'), 'move', 5);
    if (on('a1_colcampata') || on('a1_coracora')) press(`a1_${plan.quarter}`);
    for (const id of ['a1_quema_colcampata', 'a1_quema_coracora']) {
      if (!on(id)) continue;
      go(slings(), spot(id), 'attack_move', 8);
      go(
        men().filter((u) => u.kind !== 'inca_slinger'),
        spot(id),
        'attack_move',
        6,
      );
    }
    if (on('a1_refugio')) go(men(), spot('a1_refugio'), 'attack_move', 10);
    const street = ['a1_oeste', 'a1_norte'].find(optional);
    if (street) go(hands(), spot(street), 'move', 4);
    // --- II
    choose(`a2_${plan.ruse}`);
    if (optional('a2_corta')) go(tagged('avanzada'), spot('a2_corta'), 'attack_move', 6);
    if (optional('a2_galgas')) go(hands(), spot('a2_galgas'), 'move', 7);
    if (done('a2_asalto') && !done('a2_reloj') && !plan.bare) {
      const gate = (x: number) => ({ x, z: 119 });
      go(half(men(), 0), gate(213), 'attack_move', 6);
      go(half(men(), 1), gate(249), 'attack_move', 6);
      if (on('a2_soltar') && foes('asalto').filter((u) => u.pos.z > 90 && u.pos.z < 116).length >= 5)
        press('a2_soltar');
    }
    // --- III
    choose(`a3_${plan.party}`);
    if (on('a3_villac') && !plan.bare) {
      const party = Array.from({ length: plan.party === 'pocos' || plan.mute ? 6 : 14 }, (_, i) => `escolta_${i + 1}`);
      const out = tagged(...party);
      const chief = tagged('villac_umu');
      const post = { x: 302, z: 74 };
      if (foes('canaris').length) {
        go(out, post, 'attack_move', 3);
        go(chief, { x: 262, z: 88 }, 'move', 5);
      } else go([...out, ...chief], spot('a3_villac'), 'move', 7);
      go(
        men().filter((u) => !out.includes(u) && !chief.includes(u)),
        spot('a3_torre'),
        'attack_move',
        8,
      );
    }
    // --- IV
    if (optional('a4_llamas')) hunt(men(), 'forraje_llamas');
    if (optional('a4_maiz')) hunt(men(), 'forraje_maiz');
    choose(`a4_${plan.sowing}`);
    if (on('a3_ultima') && !plan.bare) go(men(), spot('a3_ultima'), 'attack_move', 8);
    if (optional('a4_cerco') || on('a4_adios')) go(men(), spot('a4_cerco'), 'attack_move', 9);
    // --- V
    const works = ['a5_oeste', 'a5_este', 'a5_hoyos'].filter(optional);
    works.forEach((id, i) =>
      go(
        hands().filter((_, k) => k % 6 >= i * 3 && k % 6 < i * 3 + 3),
        spot(id),
        'move',
        4,
      ),
    );
    if (done('a5_llegan') && !done('a5_fin')) {
      go(hands(), { x: 64, z: 160 }, 'move', 8);
      if (on('a5_agua') && !plan.mute) {
        const ripe = plan.water === 'soon' || (plan.water === 'late' ? done('a5_tarde') : done('a5_dentro'));
        if (ripe) press('a5_agua');
      }
      if (on('a5_persigue')) go(men(), spot('a5_persigue'), 'attack_move', 9);
      else if (!on('a5_carga')) go(men(), { x: 64, z: 188 }, 'attack_move', 7);
      else {
        const riders = tagged('manco_a_caballo', 'jinetes_de_manco');
        // The gate first, then after them.
        const guard = men().filter((u) => !riders.includes(u));
        if (on('a5_puerta')) go(guard, spot('a5_puerta'), 'attack_move', 9);
        else hunt(guard, 'hueste');
        hunt(riders, 'hueste');
      }
    }
  };

  return { think, state, men, mine };
}
