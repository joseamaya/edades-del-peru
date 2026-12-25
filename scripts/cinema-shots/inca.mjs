/** Cinema intro stills for El Tahuantinsuyo. See scripts/capture_cinema.mjs for the shot format. */
export const INCA_SHOTS = [
  {
    mission: 'm_tambotoco',
    dir: 'tambotoco',
    shots: [
      {
        id: 'cine-cueva',
        // The cave mouth in its rocky ridge, seen from the east: the Ayar party already on the stony path.
        center: [88, 248],
        eye: [46, 26, -40],
        look: [0, 4, 0],
        fov: 46,
        time: 0.42,
        stage: [],
      },
      {
        id: 'cine-partida',
        // The pilgrimage on the road past Tambo Quiro, with Huanacaure's huaca and huts on the rise ahead.
        center: [138, 196],
        eye: [-14, 14, 22],
        look: [16, 0, -16],
        fov: 46,
        time: 0.42,
        stage: [
          { kind: 'soldier', owner: 0, from: [132, 202], to: [144, 197], count: 7, rows: 1, face: [170, 170] },
          { kind: 'worker', owner: 0, from: [126, 205], to: [133, 200], count: 6, rows: 2, face: [170, 170] },
        ],
      },
    ],
  },
  {
    mission: 'm5_yahuar_pampa',
    dir: 'chanca',
    shots: [
      {
        id: 'cine-cusco',
        // Dusk over Cusco: the four pucarás around the centre, the pampa and the Chanca camp beyond, to the west
        // (the field is sampled mirrored east-west, so these shots mirror x around 128).
        center: [164, 159],
        eye: [34, 26, 30],
        look: [-26, 0, -18],
        fov: 48,
        time: 0.62,
        stage: [],
      },
      {
        id: 'cine-defensa',
        // The Cusco line west of the pucarás as the first Chanca column crosses the pampa toward it.
        center: [133, 154],
        eye: [4, 15, 28],
        look: [0, 0, -6],
        fov: 42,
        time: 0.6,
        stage: [
          { kind: 'soldier', owner: 0, from: [142, 146], to: [140, 162], count: 10, rows: 2, face: [106, 152] },
          { kind: 'chanca_warrior', owner: 1, from: [125, 144], to: [123, 160], count: 9, rows: 2, face: [156, 156] },
        ],
      },
    ],
  },
  {
    mission: 'm6_chimu_inca',
    dir: 'chimu',
    shots: [
      {
        id: 'cine-costa',
        // The three walled ciudadelas of Chan Chan on their plain, the capital the war marches on.
        center: [138, 40],
        eye: [-62, 26, 40],
        look: [2, 0, -6],
        fov: 48,
        time: 0.55,
        stage: [],
      },
      {
        id: 'cine-vanguardia',
        // The prince's army leaves its camp for the ford of Paramonga.
        center: [122, 268],
        eye: [-17, 6, -6],
        look: [4, 0.5, 2],
        fov: 46,
        time: 0.42,
        stage: [
          { kind: 'soldier', owner: 0, from: [114, 272], to: [130, 272], count: 16, rows: 2, face: [131, 240] },
          { kind: 'musketeer', owner: 0, from: [115, 278], to: [129, 278], count: 10, rows: 2, face: [131, 240] },
        ],
      },
      {
        id: 'acto-aliados',
        width: 960,
        // Act II: the men of Cuismancu and Chuquimancu beside the Incas, on the road to Huarmey.
        center: [124, 214],
        eye: [14, 4.5, -10],
        look: [-1, 1, -1],
        fov: 44,
        time: 0.45,
        stage: [
          {
            kind: 'soldier',
            owner: 0,
            tag: 'hombres_cuismancu',
            from: [116, 212],
            to: [126, 212],
            count: 12,
            rows: 2,
            face: [132, 188],
          },
          { kind: 'soldier', owner: 0, from: [130, 214], to: [138, 214], count: 10, rows: 2, face: [138, 188] },
        ],
      },
      {
        id: 'acto-santa',
        width: 960,
        // Act III: the line waits on the south bank of the Santa.
        center: [131, 160],
        eye: [-20, 9, 22],
        look: [2, 0, -10],
        fov: 46,
        time: 0.4,
        stage: [
          { kind: 'soldier', owner: 0, from: [122, 162], to: [140, 162], count: 18, rows: 2, face: [131, 140] },
          { kind: 'chimu_fixi', owner: 1, from: [124, 140], to: [138, 140], count: 14, rows: 2, face: [131, 162] },
        ],
      },
      {
        id: 'acto-valle',
        width: 960,
        phase: 'valles',
        // Act IV: the hosts of every valley come down on the Inca line before Chan Chan.
        center: [138, 86],
        eye: [-16, 9, 26],
        look: [2, 1, -14],
        fov: 48,
        time: 0.5,
        stage: [
          { kind: 'soldier', owner: 0, from: [126, 92], to: [150, 92], count: 20, rows: 2, face: [138, 60] },
          { kind: 'chimu_fixi', owner: 1, from: [118, 66], to: [158, 66], count: 34, rows: 3, face: [138, 92] },
        ],
      },
      {
        id: 'acto-rendicion',
        width: 960,
        phase: 'rendicion',
        // Act V: the lord of Chimu comes out on his litter.
        center: [142, 60],
        eye: [-9, 5, 15],
        look: [1, 1.6, -3],
        fov: 44,
        time: 0.42,
        stage: [
          {
            kind: 'chimu_fixi',
            owner: 1,
            tag: 'minchancaman',
            from: [142, 56],
            to: [142, 56],
            count: 1,
            rows: 1,
            face: [140, 66],
          },
          { kind: 'chimu_fixi', owner: 1, from: [146, 54], to: [148, 56], count: 2, rows: 1, face: [142, 68] },
          { kind: 'soldier', owner: 0, from: [128, 62], to: [131, 74], count: 7, rows: 1, face: [142, 64] },
        ],
      },
      {
        id: 'intro-epilogo',
        width: 960,
        phase: 'fortaleza',
        // The fortress of Paramonga, raised where the war began, at dusk.
        center: [172, 233],
        eye: [-34, 12, 26],
        look: [0, 4, 0],
        fov: 44,
        time: 0.26,
        stage: [],
      },
    ],
  },
  {
    mission: 'm6b_guerra_civil',
    dir: 'cusco-inca',
    shots: [
      {
        id: 'cine-cusco',
        // Morning over Cusco in the north-east of the 320 m map: the throne the war is fought for.
        center: [246, 74],
        eye: [-40, 30, 34],
        look: [0, 0, -4],
        fov: 48,
        time: 0.4,
        stage: [],
      },
      {
        id: 'cine-quipaipan',
        // Atahualpa's army on the Cotabamba road, marching south from the qollqas toward the river.
        center: [60, 178],
        eye: [-26, 16, -30],
        look: [4, 0, 12],
        fov: 46,
        time: 0.42,
        stage: [
          { kind: 'soldier', owner: 0, from: [54, 168], to: [54, 192], count: 12, rows: 2, face: [60, 240] },
          { kind: 'inca_slinger', owner: 0, from: [64, 166], to: [64, 186], count: 6, rows: 1, face: [60, 240] },
        ],
      },
    ],
  },
];
