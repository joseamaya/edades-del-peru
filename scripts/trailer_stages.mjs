/**
 * Staging table for the offline trailers: what each shot spawns, how it is lit and where the camera stands.
 *
 * Shared by the 60 s trailer (`trailer60.mjs`) and the per-mission trailers (`mission_trailer.mjs`), which
 * may reuse a block by name (`preset`) and override individual fields.
 *
 * Shot fields (all optional unless noted):
 *   mission    mission id the shot is filmed in (required)
 *   time       hour of day 0..1 (0.25 dawn, 0.5 noon, 0.7 dusk)
 *   warmup     seconds of simulation before the first frame, so orders are already running
 *   rows       unit blocks: kind, owner, count, at, to, order (move|attack_move|hold), select, immortal
 *   hero       named unit by `tag`, placed at `at` and ordered to `to` (order defaults to move)
 *   follow     the hero leads nearby soldiers toward `to`; the camera orbits from the face to the profile
 *   build      sites placed with the game's own command and raised on the shot's clock
 *   phases     [k, sitePhase] switches during the shot (k = 0..1)
 *   fires      [x, z, height] burning points; `missionFires` lights the mission's own MissionDef.fires
 *   eye, look  camera [position, position] at k = 0 and k = 1; `v` overrides them for 9:16
 *   rts        the game's own camera (gameplay shots), from `at` to `to` at `height`
 *   hud        keep the HUD and capture from the page instead of the canvas
 *   clearLens  hide trees between the lens and the action
 */
export const SHOTS = {
  caral: {
    mission: 'm1_caral',
    time: 0.7,
    hud: true,
    warmup: 0.6,
    rows: [{ kind: 'worker', owner: 0, count: 16, at: [150, 72], to: [158, 44], order: 'move', select: true }],
    phases: [
      [0, 'foundation'],
      [0.3, 'fill'],
      [0.55, 'finished'],
      [0.8, 'in_use'],
    ],
    rts: { at: [164, 58], to: [164, 48], height: [60, 48] },
  },
  chavin: {
    mission: 'm2_chavin',
    time: 0.5,
    warmup: 1.0,
    rows: [{ kind: 'worker', owner: 0, count: 18, at: [150, 148], to: [133, 135], order: 'move' }],
    // A still lens: a camera that keeps pace with the procession hides its walk.
    eye: [
      [161, 3, 159],
      [161, 3, 159],
    ],
    look: [
      [128, 6, 126],
      [129, 5, 127],
    ],
    fov: 40,
  },
  moche: {
    mission: 'm3_moche_recuay',
    time: 0.5,
    warmup: 2.6,
    rows: [
      // Plaza 1, with the Huaca de la Luna's façade behind: the Moche line meets a Recuay column coming up the avenue.
      { kind: 'soldier', owner: 0, count: 14, at: [164, 88], to: [160, 108], order: 'attack_move' },
      { kind: 'musketeer', owner: 0, count: 4, at: [167, 84], to: [160, 108], order: 'attack_move' },
      { kind: 'soldier', owner: 1, count: 14, at: [160, 112], to: [164, 90], order: 'attack_move' },
    ],
    eye: [
      [143, 9, 116],
      [146, 7, 112],
    ],
    look: [
      [166, 2, 96],
      [168, 3, 92],
    ],
    fov: 42,
  },
  tambotoco: {
    mission: 'm_tambotoco',
    time: 0.42,
    warmup: 0.6,
    // The Ayar leave the cave (88, 248): Manco Cápac leads his people up the stony path toward the lens,
    // the rock ridge and its dark mouth behind them.
    hero: { tag: 'manco_capac', at: [96, 238], to: [108, 226], order: 'move' },
    rows: [
      { kind: 'soldier', owner: 0, count: 6, at: [94, 236], to: [106, 224], order: 'move' },
      { kind: 'worker', owner: 0, count: 8, at: [92, 234], to: [104, 222], order: 'move' },
    ],
    eye: [
      [112, 2.6, 226],
      [110, 3, 224],
    ],
    look: [
      [88, 3, 248],
      [89, 3, 246],
    ],
    fov: 40,
  },
  vilcabamba: {
    mission: 'm_vilcabamba',
    time: 0.27,
    warmup: 2.6,
    // Act II of the mission: the court has left and the refuge's longhouses burn as Arbieto's column comes
    // down the Cusco road.
    missionFires: true,
    rows: [{ kind: 'soldier', owner: 1, count: 12, at: [196, 74], to: [186, 88], order: 'move' }],
    eye: [
      [166, 5, 113],
      [170, 6, 109],
    ],
    look: [
      [184, 3, 94],
      [186, 3, 91],
    ],
    fov: 44,
  },
  // Mirrored east-west with the Yahuar Pampa field (x → 256 − x).
  yahuar: {
    mission: 'm5_yahuar_pampa',
    time: 0.36,
    warmup: 1.4,
    hero: { tag: 'cusi_yupanqui', at: [106, 100], to: [90, 98], order: 'attack_move' },
    rows: [
      { kind: 'inca_warrior', owner: 0, count: 16, at: [110, 100], to: [90, 98], order: 'attack_move' },
      { kind: 'chanca_warrior', owner: 1, count: 16, at: [90, 97], to: [110, 100], order: 'attack_move' },
    ],
    clearLens: true,
    eye: [
      [118, 3.5, 101],
      [112, 3.2, 100],
    ],
    look: [
      [94, 2, 98],
      [92, 3.5, 97],
    ],
    fov: 42,
  },
  chanchan: {
    mission: 'm6_chimu_inca',
    time: 0.36,
    warmup: 0.4,
    hero: { tag: 'tupac_yupanqui', at: [154, 90], to: [178, 89], order: 'move' },
    rows: [
      { kind: 'inca_warrior', owner: 0, count: 20, at: [150, 90], to: [176, 89], order: 'move' },
      { kind: 'inca_slinger', owner: 0, count: 8, at: [144, 91], to: [170, 90], order: 'move' },
      { kind: 'chimu_fixi', owner: 1, count: 8, at: [190, 87], to: [190, 87], order: 'hold' },
    ],
    // Behind the army, looking east at the citadel (the site sits at 190, 87): the walls rise ahead of it.
    clearLens: true,
    eye: [
      [140, 4, 98],
      [145, 7, 99],
    ],
    look: [
      [168, 1, 90],
      [184, 1, 88],
    ],
    fov: 44,
  },
  cusco_llamas: {
    mission: 'm_cusco_1536',
    // Afternoon light under the night grade: at 0.08 the plaza floor went black, and at 0.22 the street
    // fell into the roofs' shadow.
    time: 0.34,
    warmup: 0.8,
    hero: { tag: 'manco_inca', at: [158, 182], to: [180, 182], order: 'move' },
    rows: [{ kind: 'inca_warrior', owner: 0, count: 16, at: [154, 182], to: [176, 182], order: 'move' }],
    // Three flames along each ridge: one point per roof read as a campfire.
    fires: [
      [151, 168, 4.2],
      [151, 170, 4.2],
      [151, 172, 4.2],
      // This roof's ridge runs east-west.
      [179, 171, 4.2],
      [181, 171, 4.2],
      [183, 171, 4.2],
      [154, 186, 4.2],
      [156, 186, 4.2],
      [158, 186, 4.2],
      [172, 186, 4.2],
      [174, 186, 4.2],
      [176, 186, 4.2],
      [178, 186, 4.2],
      [180, 186, 4.2],
      [182, 186, 4.2],
      [184, 186, 4.2],
      // The near roof on the right of the street.
      [178, 175, 4.2],
      [180, 175, 4.2],
      [182, 175, 4.2],
      [184, 175, 4.2],
      [160, 162, 5.4],
      [163, 162, 5.4],
      [166, 162, 5.4],
      [169, 162, 5.4],
      [172, 162, 5.4],
    ],
    // Down the burning street: the warriors march toward the lens between the roofs.
    eye: [
      [192, 4, 180],
      [189, 4.5, 180],
    ],
    look: [
      [160, 2, 181],
      [162, 3, 180],
    ],
    fov: 46,
  },
  tupac: {
    mission: 'm7_tupac_amaru',
    time: 0.3,
    warmup: 0.6,
    hero: { tag: 'tupac_amaru', at: [69, 104], to: [69, 90], order: 'move' },
    rows: [
      { kind: 'soldier', owner: 0, count: 14, at: [69, 108], to: [69, 90], order: 'move' },
      { kind: 'worker', owner: 0, count: 14, at: [69, 113], to: [69, 95], order: 'move' },
    ],
    eye: [
      [69, 1.9, 99],
      [69, 2.3, 93],
    ],
    look: [
      [69, 1.6, 110],
      [69, 1.8, 104],
    ],
    fov: 42,
  },
  junin: {
    mission: 'm8_independencia',
    time: 0.64,
    warmup: 0.6,
    hero: { tag: 'miller', at: [121, 89.5], to: [152, 105], order: 'attack_move' },
    rows: [
      { kind: 'hussar', owner: 0, count: 12, at: [118, 88], to: [152, 105], order: 'attack_move' },
      { kind: 'realista_dragon', owner: 1, count: 12, at: [152, 105], to: [118, 88], order: 'attack_move' },
    ],
    eye: [
      [129, 1.8, 107.5],
      [132.5, 1.9, 108.5],
    ],
    look: [
      [122, 1.4, 91],
      [135, 1.4, 96.5],
    ],
    fov: 42,
  },
  real_felipe: {
    mission: 'm_real_felipe',
    time: 0.3,
    warmup: 3.5,
    rows: [
      { kind: 'artillery', owner: 1, count: 3, at: [176, 101], to: [150, 100], order: 'hold' },
      { kind: 'mortar', owner: 1, count: 2, at: [183, 92], to: [150, 100], order: 'hold' },
      { kind: 'soldier', owner: 0, count: 14, at: [155, 100], to: [165, 99], order: 'attack_move', immortal: true },
    ],
    eye: [
      [178, 6, 103],
      [196, 22, 122],
    ],
    look: [
      [150, 1, 99],
      [172, 1, 96],
    ],
    fov: 44,
  },
  arica: {
    mission: 'm9_guerra_pacifico',
    time: 0.3,
    warmup: 0.4,
    hero: { tag: 'bolognesi', at: [173, 88], to: [173, 88], order: 'hold', face: [160, 92] },
    // The defenders stand behind him, so the hero is the only figure in the foreground.
    rows: [{ kind: 'republica_defensor', owner: 0, count: 8, at: [178, 91], to: [178, 91], order: 'hold' }],
    eye: [
      [176, 1.9, 85],
      [187, 7, 80],
    ],
    look: [
      [166, 1.8, 92],
      [162, 1, 95],
    ],
    fov: 42,
  },
  brena: {
    mission: 'm_brena',
    time: 0.72,
    warmup: 0.8,
    follow: { tag: 'caceres', at: [54, 128], to: [80, 124] },
  },
  g_construye: {
    mission: 'm_lima',
    time: 0.6,
    hud: true,
    warmup: 0.4,
    phases: [[0, 'ciudad']],
    rows: [{ kind: 'worker', owner: 0, count: 8, at: [86, 190], to: [86, 190], order: 'hold', select: true }],
    // Placed through the game's own command and raised by the selected workers during the shot.
    build: [
      { kind: 'barracks', at: [80, 182], from: 0.15, to: 1 },
      { kind: 'house', at: [92, 182], from: 0.3, to: 1 },
    ],
    rts: { at: [86, 182], to: [87, 178], height: [40, 36] },
  },
  g_conquista: {
    mission: 'm8_independencia',
    time: 0.6,
    hud: true,
    warmup: 0.2,
    rows: [
      { kind: 'rifleman', owner: 0, count: 16, at: [120, 166], to: [148, 152], order: 'move', select: true },
      { kind: 'hussar', owner: 0, count: 6, at: [114, 170], to: [142, 156], order: 'move', select: true },
    ],
    rts: { at: [126, 163], to: [132, 160], height: [42, 40], follow: true },
  },
  g_resiste: {
    mission: 'm_real_felipe',
    time: 0.36,
    hud: true,
    warmup: 2.4,
    rows: [
      { kind: 'artillery', owner: 0, count: 3, at: [176, 101], to: [150, 100], order: 'hold', select: true },
      { kind: 'rifleman', owner: 0, count: 8, at: [182, 94], to: [182, 94], order: 'hold', select: true },
      { kind: 'soldier', owner: 1, count: 14, at: [146, 100], to: [164, 98], order: 'attack_move', immortal: true },
    ],
    rts: { at: [168, 100], to: [166, 100], height: [44, 40] },
  },
};

/** A preset block by name, with per-mission overrides applied on top. */
export function presetShot(name, overrides = {}) {
  const base = SHOTS[name];
  if (!base) throw new Error(`unknown trailer preset "${name}"`);
  return { ...base, ...overrides };
}
