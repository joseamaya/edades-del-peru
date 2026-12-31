/**
 * A player for La Defensa de Arica, shared by the headless playthroughs and the browser one. It has no reference
 * outside its own body: the browser test sends its source to the page.
 */
export interface AricaPlan {
  /** Act II: the guns at the ships, or at the batteries over Azapa. */
  sea: boolean;
  /** The night of the 6th: half a division brought over to Cerro Gordo. */
  half: boolean;
  /** Does only what the story cannot do without: no boxes landed, no order to the monitor, no salvo, no retreat from the forts, no guns spiked. */
  bare?: boolean;
}

export function aricaBot(g: any, plan: AricaPlan, press: (id: string) => void) {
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
  const chiefs = ['bolognesi', 'inclan', 'ugarte', 'ugarte_dia', 'saenz', 'more'];
  const men = () => mine().filter((u) => !chiefs.includes(u.tag));
  const tagged = (...tags: string[]) => mine().filter((u) => tags.includes(u.tag));
  const far = (u: any, p: Spot) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const go = (units: any[], to: Spot, kind = 'attack_move', near = 5) => {
    for (const u of units) {
      const o = u.orderQueue[0]?.target;
      if (far(u, to) <= near || (o && Math.hypot(o.x - to.x, o.z - to.z) < 1)) continue;
      g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind, target: to }, clear: true }, false);
    }
  };

  const think = () => {
    // --- I
    if (on('a1_vigia')) go(tagged('more_marzo'), spot('a1_vigia'), 'move', 4);
    const gangs = tagged('descargadores', 'vecinos');
    const boxes = [1, 2, 3].map((n) => `a1_cajas_${n}`).find(on);
    if (on('a1_carbon') || boxes) {
      const landing = !boxes || plan.bare ? 0 : on('a1_carbon') ? Math.floor(gangs.length / 2) : gangs.length;
      if (landing) go(gangs.slice(0, landing), spot(boxes!), 'move', 4);
      go(gangs.slice(landing), spot('a1_carbon'), 'move', 4);
    }
    if (on('a1_monitor') && !plan.bare) press('a1_monitor');
    if (on('a1_salva') && done('a1_a_tiro') && !plan.bare) press('a1_salva');
    if (on('a1_ahora')) press('a1_ahora');
    // --- II, the answer
    if (on('a2_salvo')) go(tagged('bolognesi'), spot('a2_salvo'), 'move', 4);
    if (on('a2_respuesta')) press('a2_respuesta');
    const seventh = tagged('granaderos', 'artesanos', 'cazadores');
    if (!done('a2_noche') && (on('a2_ciudadela') || on('a2_este') || on('a2_cerro'))) {
      go(seventh.slice(0, 9), spot('a2_ciudadela'), 'move', 6);
      go(seventh.slice(9, 18), spot('a2_este'), 'move', 6);
      go([...seventh.slice(18), ...tagged('inclan')], spot('a2_cerro'), 'move', 6);
    }
    // The bombardment.
    for (const n of plan.bare ? [] : [1, 2, 3]) {
      if (plan.sea && on(`a2_mar_${n}`) && done(`a2_a_tiro_${n}`)) press(`a2_mar_${n}`);
      if (!plan.sea && on(`a2_tierra_${n}`)) press(`a2_tierra_${n}`);
    }
    if (on('a2_chinchorro')) go(tagged('octava_dia', 'ugarte_dia'), spot('a2_chinchorro'), 'move', 9);
    if (on('a2_norte')) press(plan.half ? 'a2_medio' : 'a2_norte');
    // --- III
    if (on('a3_alba') && !plan.bare && (done('a3_mecha') || on('a3_mecha') || done('a3_ciudadela')))
      go(
        mine().filter((u) => u.pos.x > 168),
        spot('a3_repliega'),
        'move',
        7,
      );
    // --- IV
    if (on('a4_subida')) {
      go(tagged('octava', 'ugarte', 'saenz'), spot('a4_subida'), 'move', 7);
      if (done('a4_cerro') || state('a4_cerro') === 'failed')
        go(
          mine().filter((u) => u.pos.x > 104 && u.pos.z > 200),
          { x: 82, z: 222 },
          'move',
          8,
        );
    }
    // --- V
    if (on('a5_reune') || on('a5_cumbre')) {
      go(
        mine().filter((u) => far(u, { x: 82, z: 222 }) > 24),
        { x: 84, z: 222 },
        'move',
        8,
      );
      if (on('a5_canones') && !plan.bare) go(men().slice(-4), spot('a5_canones'), 'move', 5);
      else go(men().slice(-4), { x: 80, z: 222 }, 'attack_move', 12);
      if (on('a5_mina')) press('a5_mina');
    }
  };

  return { think, state, men };
}
