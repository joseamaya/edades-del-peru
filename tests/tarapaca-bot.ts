/**
 * A player for La quebrada, shared by the headless playthroughs and the browser one. It has no reference outside its
 * own body: the browser test sends its source to the page.
 */
export interface TarapacaPlan {
  /** Act I: straight up the cuesta of Visagra, or round by the north. */
  front: boolean;
  /** Act IV: shut the Visagra first, or go for the guns. */
  shut: boolean;
  /** Act V: march at once and leave the wounded. */
  hurry?: boolean;
  /** Act V: what each pair of mules takes; one of each by default. */
  loads?: readonly ('agua' | 'heridos' | 'cartuchos')[];
  /** Act V: the men shoulder the load of the pair that falls. */
  shoulder?: boolean;
  /** Act V: walk on past whoever sits down. */
  cold?: boolean;
}

export function tarapacaBot(g: any, plan: TarapacaPlan, press: (id: string) => void) {
  type Spot = { x: number; z: number };
  const m = g.mission;
  const state = (id: string): string => m.getObjectiveState(id);
  const on = (id: string) => state(id) === 'activo';
  const done = (id: string) => state(id) === 'completed';
  const spot = (id: string) => g.resolveMissionPoint(m.def.objectives.find((o: any) => o.id === id).pos) as Spot;
  const mine = () => ([...g.units.values()] as any[]).filter((u) => !u.dead && u.owner === 0 && !u.bystander);
  const tagged = (tag: string) => mine().filter((u) => u.tag === tag);
  const named = ['caceres', 'bolognesi', 'ugarte'];
  const men = () =>
    mine()
      .filter((u) => ['rifleman', 'republica_defensor'].includes(u.kind) && !named.includes(u.tag))
      .sort((a, b) => a.id - b.id);
  const hands = () => mine().filter((u) => u.kind === 'worker');
  const far = (u: any, p: Spot) => Math.hypot(u.pos.x - p.x, u.pos.z - p.z);
  const go = (units: any[], to: Spot, kind = 'attack_move', near = 5) => {
    for (const u of units) {
      const o = u.orderQueue[0]?.target;
      if (far(u, to) <= near || (o && Math.hypot(o.x - to.x, o.z - to.z) < 1)) continue;
      g.executeCommand({ kind: 'order', unitIds: [u.id], order: { kind, target: to }, clear: true }, false);
    }
  };

  const think = () => {
    const all = men();
    const chief = tagged('caceres');
    const village = [...all.filter((u) => u.kind === 'republica_defensor'), ...tagged('bolognesi')];
    const line = all.filter((u) => u.kind === 'rifleman');
    if (on('a1_frente')) press(plan.front ? 'a1_frente' : 'a1_rodeo');
    if (!done('a3_carga')) {
      go(village, { x: 184, z: 134 }, 'attack_move', 12);
      go(tagged('ugarte'), { x: 116, z: 112 }, 'move', 6);
    }
    if (on('a1_norte')) go([...line, ...chief], spot('a1_norte'), 'move', 8);
    if (on('a1_alturas')) {
      go(line, spot('a1_alturas'), 'attack_move', 6);
      const last = ([...g.units.values()] as any[]).find(
        (u) => u.owner === 1 && !u.dead && far(u, spot('a1_alturas')) < 29,
      );
      if (last && line.every((u) => far(u, spot('a1_alturas')) < 16))
        go(line, { x: Math.round(last.pos.x), z: Math.round(last.pos.z) }, 'attack_move', 2);
      go(chief, plan.front ? { x: 126, z: 165 } : { x: 150, z: 80 }, 'move', 5);
    }
    if (done('a1_alturas') && !done('a3_carga')) {
      go(
        line.filter((u) => u.tag !== 'iquique' || on('a2_pampa') || on('a3_carga')),
        spot('a2_pampa'),
        'attack_move',
        14,
      );
      go(chief, { x: 118, z: 106 }, 'move', 6);
      if (on('a3_cananas')) {
        const pouches = m.ammunition.pouches as Spot[];
        line.slice(0, 5).forEach((u) => {
          const next = [...pouches].sort((a, b) => far(u, a) - far(u, b))[0];
          if (next && far(u, next) < 40) go([u], { x: next.x, z: next.z }, 'move', 1);
        });
      }
    }
    if (done('a3_carga') && !(done('a3_salir') && done('a3_ugarte')))
      go([...all, ...chief, ...tagged('bolognesi'), ...tagged('ugarte')], spot('a3_salir'), 'move', 12);
    if (on('a4_visagra')) press(plan.shut ? 'a4_visagra' : 'a4_pampa');
    if (on('a4_tapon')) go(all, spot('a4_tapon'), 'attack_move', 11);
    if (on('a4_piezas')) {
      go(all, spot('a4_piezas'), 'attack_move', 6);
    }
    if (on('a4_fondo')) {
      const foe = ([...g.units.values()] as any[]).find(
        (u) => u.owner === 1 && !u.dead && far(u, spot('a4_fondo')) < 26 && all.some((a) => far(a, u.pos) < 60),
      );
      const near = all.filter((u) => far(u, spot('a4_fondo')) < 18).length > all.length / 2;
      go(
        all,
        foe && near ? { x: Math.round(foe.pos.x), z: Math.round(foe.pos.z) } : spot('a4_fondo'),
        'attack_move',
        3,
      );
    }
    if (done('a3_salir') && !done('a4_fondo')) go([...chief, ...tagged('bolognesi')], { x: 196, z: 58 }, 'move', 6);
    if (on('a5_medianoche')) {
      if (plan.hurry) press('a5_partir');
      ['a5_pampa', 'a5_cuesta', 'a5_borde', 'a5_agua'].forEach((id, i) => {
        if (on(id)) go(all.slice(i * 3, i * 3 + 3), spot(id), 'move', 3);
      });
      if (on('a5_canones')) go(hands(), spot('a5_canones'), 'move', 6);
      const loads = plan.loads ?? ['agua', 'heridos', 'cartuchos'];
      const next = loads[3 - tagged('mula').length / 2];
      const berth = [1, 2, 3].map((turn) => `carga_${next}_${turn}`).find(on);
      if (berth) go(tagged('mula').slice(0, 2), spot(berth), 'move', 3);
      go([...all.slice(12), ...chief, ...tagged('bolognesi')], { x: 236, z: 60 }, 'move', 10);
    }
    const column = [...all, ...chief, ...tagged('bolognesi')];
    if (on('a5_salir') || on('a5_caceres')) go(column, spot('a5_salir'), 'move', 12);
    if (on('a5_media')) go(column, spot('a5_media'), 'move', 5);
    for (const load of ['agua', 'heridos', 'cartuchos'])
      if (on(`a5_dejar_${load}`)) press(`a5_${plan.shoulder ? 'subir' : 'dejar'}_${load}`);
    const sat = plan.cold ? undefined : [1, 2, 3].map((n) => `a5_rendidos_${n}`).find(on);
    if (sat && done('a5_salir')) go(tagged('mula_agua').slice(0, 1), spot(sat), 'move', 4);
    if (on('a5_arriba') || on('a5_cumbre')) {
      const guard = on('a5_retaguardia') && !plan.cold ? all.slice(0, 7) : [];
      go(guard, spot('a5_retaguardia'), 'move', 6);
      // The chief goes up last: with him at the top the march is over.
      const rest = [...all.filter((u) => !guard.includes(u)), ...tagged('bolognesi')];
      go(rest, spot('a5_arriba'), 'move', 9);
      if (!sat && !guard.length && rest.every((u) => far(u, spot('a5_arriba')) < 13))
        go(chief, spot('a5_arriba'), 'move', 6);
      else go(chief, spot('a5_retaguardia'), 'move', 7);
    }
  };

  return { think, state, men };
}
