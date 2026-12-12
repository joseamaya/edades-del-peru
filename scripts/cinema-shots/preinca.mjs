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
        // The U-shaped temple and the Circular Plaza standing, not the community's first mound.
        phase: 'plazas',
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
        // The centre in its late monumental stage, when visitors reach the plaza.
        phase: 'black_white',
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
        // Dusk over the Huacas at the mission's opening: the older Luna over Plaza 1, the Huaca del Sol on the
        // left and Cerro Blanco behind. The 320 m composition scales the former 256 m frame by 1.25.
        center: [205, 115],
        eye: [-57.5, 30, 42.5],
        look: [12.5, 4, -5],
        fov: 46,
        time: 0.6,
        phase: 'old_temple',
        stage: [],
      },
      {
        id: 'cine-plaza',
        // The Moche line holds Plaza 1 in front of the finished Huaca de la Luna as a Recuay column comes up
        // the avenue (the Act III card).
        center: [205, 125],
        eye: [-37.5, 18, 40],
        look: [7.5, 2, -7.5],
        fov: 44,
        time: 0.58,
        phase: 'new_temple',
        stage: [
          { kind: 'soldier', owner: 0, from: [192.5, 125], to: [215, 125], count: 8, rows: 2, face: [202.5, 145] },
          {
            kind: 'musketeer',
            owner: 0,
            from: [196.25, 118.75],
            to: [211.25, 118.75],
            count: 4,
            rows: 1,
            face: [202.5, 145],
          },
          {
            kind: 'soldier',
            owner: 1,
            from: [197.5, 142.5],
            to: [207.5, 142.5],
            count: 6,
            rows: 2,
            face: [203.75, 122.5],
          },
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
