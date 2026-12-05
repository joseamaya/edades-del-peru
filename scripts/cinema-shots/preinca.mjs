/** Cinema intro stills for Culturas Preincas. See scripts/capture_cinema.mjs for the shot format. */
export const PREINCA_SHOTS = [
  {
    mission: 'm1_caral',
    dir: 'caral',
    shots: [
      {
        id: 'cine-aspero',
        // Morning at Áspero: the beach and the anchoveta shoals, the Huaca de los Ídolos on its rise.
        center: [36, 166],
        eye: [16, 20, 30],
        look: [-10, 0, -18],
        fov: 48,
        time: 0.3,
        stage: [{ kind: 'worker', owner: 0, from: [24, 168], to: [28, 176], count: 6, rows: 2, face: [14, 170] }],
      },
      {
        id: 'cine-obra',
        // The platform half-built: the community at work, not the finished pyramid.
        phase: 'fill',
        // The crew at the foot of the Pyramid Mayor's first platform, the city's terrace behind.
        center: [163.84, 53.184],
        eye: [32, 14, -2],
        look: [-20, 2, 14],
        fov: 44,
        time: 0.62,
        stage: [{ kind: 'worker', owner: 0, from: [164, 52], to: [164, 68], count: 12, rows: 2, face: [178, 40] }],
      },
    ],
  },
  {
    mission: 'm2_chavin',
    dir: 'chavin',
    shots: [
      {
        id: 'cine-valle',
        // The Old Temple standing, not its opening foundation slabs.
        phase: 'old_temple',
        // The Old Temple's U open to the east over the Plaza Circular, seen from the Mosna side, with the slopes of
        // the Callejón de Conchucos behind.
        center: [134, 114],
        eye: [44, 36, 34],
        look: [-8, 0, -4],
        fov: 48,
        time: 0.4,
        stage: [],
      },
      {
        id: 'cine-plaza',
        // The pilgrims reach the Old Temple.
        phase: 'old_temple',
        // Pilgrims arriving at the Plaza Circular with their offerings, the stair to Edificio B behind them.
        center: [138, 112],
        eye: [36, 30, 26],
        look: [-6, 0, 0],
        fov: 40,
        time: 0.55,
        stage: [{ kind: 'worker', owner: 0, from: [148, 106], to: [150, 116], count: 8, rows: 2, face: [138, 112] }],
      },
    ],
  },
  {
    mission: 'm3_moche_recuay',
    dir: 'moche',
    shots: [
      {
        id: 'cine-huacas',
        // Dusk over the Huacas: the new temple's stepped façade of friezes over Plaza 1, the Huaca del Sol on
        // the left and Cerro Blanco behind.
        center: [164, 92],
        eye: [-46, 30, 34],
        look: [10, 4, -4],
        fov: 46,
        time: 0.6,
        phase: 'new_temple',
        stage: [],
      },
      {
        id: 'cine-plaza',
        // The Moche line holds Plaza 1 in front of the Huaca de la Luna as a Recuay column comes up the avenue.
        center: [164, 100],
        eye: [-30, 18, 32],
        look: [6, 2, -6],
        fov: 44,
        time: 0.58,
        phase: 'adobe_yard',
        stage: [
          { kind: 'soldier', owner: 0, from: [154, 100], to: [172, 100], count: 8, rows: 2, face: [162, 116] },
          { kind: 'musketeer', owner: 0, from: [157, 95], to: [169, 95], count: 4, rows: 1, face: [162, 116] },
          { kind: 'soldier', owner: 1, from: [158, 114], to: [166, 114], count: 6, rows: 2, face: [163, 98] },
        ],
      },
    ],
  },
  {
    mission: 'm4_wari',
    dir: 'wari',
    shots: [
      {
        id: 'cine-complejo',
        // The Wari capital at noon: the D-shaped temple over the plaza, the patio groups of Moraduchayuq, the
        // great enclosure and the chambers of Cheqo Wasi.
        center: [141, 115],
        eye: [-40, 34, 46],
        look: [6, 0, -6],
        fov: 48,
        time: 0.45,
        phase: 'patio_groups',
        stage: [],
      },
      {
        id: 'cine-camino',
        // A crew on the road from Ayacucho toward the complex and the provincial nodes.
        center: [112, 150],
        eye: [-26, 18, 24],
        look: [12, 0, -8],
        fov: 44,
        time: 0.5,
        stage: [
          { kind: 'worker', owner: 0, from: [104, 154], to: [120, 146], count: 10, rows: 2, face: [143, 134] },
          { kind: 'wari_guardian', owner: 0, from: [122, 150], to: [126, 148], count: 2, rows: 1, face: [143, 134] },
        ],
      },
    ],
  },
];
