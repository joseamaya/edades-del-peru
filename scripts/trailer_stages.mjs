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
 *   hero       named unit by `tag`, placed at `at` and ordered to `to` (order defaults to move);
 *              `kind` calls him when the mission only brings him in a later act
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
    // Act IV: the stores and the house of the Sun burn as Arbieto's column comes in by the road of the river.
    missionFires: true,
    rows: [{ kind: 'soldier', owner: 1, count: 12, at: [176, 200], to: [152, 199], order: 'move' }],
    eye: [
      [122, 6, 214],
      [127, 7, 211],
    ],
    look: [
      [140, 4, 186],
      [143, 4, 188],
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
    hero: { tag: 'tupac_yupanqui', at: [138, 104], to: [138, 80], order: 'move' },
    rows: [
      { kind: 'inca_warrior', owner: 0, count: 20, at: [136, 108], to: [136, 84], order: 'move' },
      { kind: 'inca_slinger', owner: 0, count: 8, at: [140, 114], to: [140, 90], order: 'move' },
      { kind: 'chimu_fixi', owner: 1, count: 8, at: [138, 62], to: [138, 62], order: 'hold' },
    ],
    // Behind the army, looking north at the ciudadelas: the walls rise ahead of it.
    clearLens: true,
    eye: [
      [128, 5, 122],
      [132, 8, 116],
    ],
    look: [
      [137, 1, 90],
      [138, 1, 70],
    ],
    fov: 44,
  },
  cusco_llamas: {
    mission: 'm_cusco_1536',
    // Afternoon light under the night grade: the streets go black at 0.08.
    time: 0.34,
    warmup: 0.8,
    hero: { tag: 'villac_umu', at: [199, 236], to: [199, 258], order: 'move' },
    rows: [{ kind: 'inca_warrior', owner: 0, count: 16, at: [199, 230], to: [199, 254], order: 'move' }],
    missionFires: true,
    // Down the burning street: the warriors march toward the lens between the roofs.
    eye: [
      [199, 4, 272],
      [199, 4.5, 269],
    ],
    look: [
      [199, 2, 240],
      [199, 3, 242],
    ],
    fov: 46,
  },
  tupac: {
    mission: 'm7_tupac_amaru',
    time: 0.3,
    warmup: 0.6,
    hero: { tag: 'tupac_amaru', at: [238, 232], to: [238, 218], order: 'move' },
    rows: [
      { kind: 'soldier', owner: 0, count: 14, at: [238, 236], to: [238, 218], order: 'move' },
      { kind: 'worker', owner: 0, count: 14, at: [238, 241], to: [238, 223], order: 'move' },
    ],
    eye: [
      [238, 1.9, 227],
      [238, 2.3, 221],
    ],
    look: [
      [238, 1.6, 238],
      [238, 1.8, 232],
    ],
    fov: 42,
  },
  junin: {
    mission: 'm8_independencia',
    time: 0.64,
    warmup: 0.6,
    hero: { tag: 'miller', at: [122, 118], to: [154, 122], order: 'attack_move' },
    rows: [
      { kind: 'cavalry', owner: 0, count: 12, at: [118, 122], to: [152, 124], order: 'attack_move' },
      { kind: 'realista_dragon', owner: 1, count: 12, at: [152, 124], to: [118, 122], order: 'attack_move' },
    ],
    eye: [
      [130, 1.8, 137],
      [134, 1.9, 138],
    ],
    look: [
      [122, 1.4, 121],
      [136, 1.4, 124],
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
    hero: { tag: 'bolognesi', kind: 'rifleman', at: [84, 222], to: [84, 222], order: 'hold', face: [100, 226] },
    // The defenders stand behind him, so the hero is the only figure in the foreground.
    rows: [{ kind: 'rifleman', owner: 0, count: 8, at: [79, 220], to: [79, 220], order: 'hold' }],
    eye: [
      [89, 1.9, 218],
      [98, 7, 212],
    ],
    look: [
      [80, 1.8, 224],
      [74, 1, 226],
    ],
    fov: 42,
  },
  brena: {
    mission: 'm_brena',
    time: 0.72,
    warmup: 0.8,
    follow: { tag: 'caceres', at: [196, 247], to: [184, 236] },
  },
  g_construye: {
    mission: 'm_lima',
    time: 0.6,
    hud: true,
    warmup: 0.4,
    // The founding of 1535: the cords of the plaza, the first houses and the city of the year after.
    phases: [
      [0, 'traza'],
      [0.35, 'casas'],
      [0.75, 'ciudad'],
    ],
    rows: [{ kind: 'worker', owner: 0, count: 8, at: [176, 172], to: [176, 172], order: 'hold', select: true }],
    rts: { at: [172, 172], to: [170, 168], height: [44, 38] },
  },
  g_conquista: {
    mission: 'm8_independencia',
    time: 0.6,
    hud: true,
    warmup: 0.2,
    rows: [
      { kind: 'rifleman', owner: 0, count: 16, at: [226, 234], to: [252, 238], order: 'move', select: true },
      { kind: 'cavalry', owner: 0, count: 6, at: [220, 242], to: [246, 246], order: 'move', select: true },
    ],
    rts: { at: [232, 237], to: [238, 238], height: [42, 40], follow: true },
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
