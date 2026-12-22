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
        // The adobe enclosures of Chan Chan on the desert coast, the Chimú capital the campaign marches on.
        center: [190, 87],
        eye: [-22, 20, 24],
        look: [6, 0, -4],
        fov: 46,
        time: 0.55,
        stage: [],
      },
      {
        id: 'cine-vanguardia',
        // The Inca vanguard on the coastal road from the camp toward Paramonga.
        center: [102, 146],
        eye: [18, 15, 22],
        look: [2, 0, -12],
        fov: 44,
        time: 0.5,
        stage: [
          { kind: 'soldier', owner: 0, from: [100, 142], to: [108, 148], count: 10, rows: 2, face: [150, 80] },
          { kind: 'musketeer', owner: 0, from: [94, 148], to: [100, 153], count: 6, rows: 2, face: [150, 80] },
        ],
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
