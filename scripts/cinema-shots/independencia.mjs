/** Cinema intro stills for La Independencia. See scripts/capture_cinema.mjs for the shot format. */
export const INDEPENDENCIA_SHOTS = [
  {
    mission: 'm_junta_cusco',
    dir: 'junta',
    shots: [
      {
        id: 'cine-cusco',
        // Morning over the colonial Cusco: the plaza and the cabildo, the valley opening south-east behind.
        center: [72, 58],
        eye: [-48, 46, -40],
        look: [10, 0, 8],
        fov: 46,
        time: 0.3,
        stage: [],
      },
      {
        id: 'cine-apacheta',
        // The Junta's column on the Apacheta pass as the royalist vanguard climbs from the south-east.
        center: [140, 168],
        eye: [-20, 16, -22],
        look: [14, 0, 14],
        fov: 40,
        time: 0.42,
        stage: [
          {
            kind: 'patriota_montonera',
            owner: 0,
            from: [134, 168],
            to: [146, 160],
            count: 8,
            rows: 2,
            face: [168, 192],
          },
          { kind: 'soldier', owner: 0, from: [132, 174], to: [142, 166], count: 8, rows: 2, face: [168, 192] },
          { kind: 'soldier', owner: 1, from: [150, 184], to: [160, 176], count: 7, rows: 2, face: [138, 168] },
          { kind: 'realista_dragon', owner: 1, from: [160, 186], to: [164, 182], count: 2, rows: 1, face: [138, 168] },
        ],
      },
    ],
  },
  {
    // The 320 m valley of `src/model/defs/lima1821Valley.ts`. The act cards and the epilogue (`intro-*`) ship at 960 px.
    mission: 'm_lima_1821',
    dir: 'lima-1821',
    shots: [
      {
        id: 'cine-lima',
        // The capital on the Rímac plain, seen from the south-west with the river and the hills behind it.
        center: [176, 150],
        eye: [-34, 36, 40],
        look: [4, 0, -4],
        fov: 48,
        time: 0.3,
        stage: [],
      },
      {
        id: 'cine-lurin',
        // The montoneras fall on a pack train on the Lurín road, south of Surco.
        center: [214, 280],
        eye: [-20, 13, 14],
        look: [4, 0, -2],
        fov: 44,
        time: 0.4,
        march: 24,
        stage: [
          { kind: 'caravan', owner: 1, from: [216, 282], to: [222, 288], count: 3, rows: 1, face: [204, 268] },
          { kind: 'soldier', owner: 1, from: [211, 276], to: [214, 272], count: 3, rows: 1, face: [204, 268] },
          {
            kind: 'patriota_montonera',
            owner: 0,
            from: [198, 278],
            to: [204, 288],
            count: 9,
            rows: 2,
            face: [216, 280],
          },
        ],
      },
      {
        id: 'intro-plaza',
        // Act II: the Expedition's infantry formed in the Plaza Mayor.
        width: 960,
        center: [176, 150],
        eye: [-11, 7, 12],
        look: [2, 3, -8],
        fov: 58,
        time: 0.5,
        // The viceroy's garrison, still in the city at the opening, is out of the picture.
        triggers: ['t_guarnicion_lima'],
        seconds: 2,
        empty: true,
        stage: [151, 153.5, 156].map((z) => ({
          kind: 'soldier',
          owner: 0,
          from: [174, z],
          to: [185, z],
          count: 7,
          rows: 1,
          face: [180, 20],
          hold: true,
        })),
      },
      {
        id: 'intro-callao',
        // Act III: the rush at the Real Felipe's gate, the drawbridge already up.
        width: 960,
        center: [80, 184],
        eye: [22, 9, 12],
        look: [-14, 3, -4],
        fov: 50,
        time: 0.5,
        march: 30,
        stage: [
          { kind: 'soldier', owner: 1, from: [74, 180], to: [76, 186], count: 5, rows: 1, face: [68, 180] },
          { kind: 'soldier', owner: 0, from: [88, 184], to: [90, 194], count: 12, rows: 2, face: [74, 183] },
          { kind: 'cavalry', owner: 0, from: [84, 180], to: [84, 176], count: 3, rows: 1, face: [74, 180] },
        ],
      },
      {
        id: 'intro-sitio',
        // Act IV: the two armies in sight of each other at the Mendoza farm. They never fought.
        width: 960,
        center: [246, 184],
        eye: [-16, 9, -14],
        look: [8, 1, 6],
        fov: 50,
        time: 0.3,
        stage: [
          { kind: 'soldier', owner: 0, from: [238, 190], to: [250, 178], count: 18, rows: 2, face: [268, 206] },
          { kind: 'soldier', owner: 1, from: [262, 210], to: [276, 196], count: 24, rows: 3, face: [246, 184] },
          { kind: 'realista_dragon', owner: 1, from: [280, 194], to: [286, 188], count: 6, rows: 2, face: [246, 184] },
        ],
      },
      {
        id: 'intro-epilogo',
        // 21 September: La Mar's garrison marches out between the lines of those who besieged it.
        width: 960,
        phase: 'sitio',
        center: [84, 186],
        eye: [20, 10, 14],
        look: [-14, 3, -4],
        fov: 50,
        time: 0.7,
        stage: [
          { kind: 'soldier', owner: 1, from: [74, 184], to: [77, 182], count: 14, rows: 7, face: [98, 191] },
          { kind: 'soldier', owner: 0, from: [78, 190], to: [92, 196], count: 8, rows: 1, face: [87, 186] },
          { kind: 'soldier', owner: 0, from: [82, 176], to: [96, 182], count: 8, rows: 1, face: [88, 186] },
        ],
      },
    ],
  },
  {
    mission: 'm8_independencia',
    dir: 'independencia',
    shots: [
      {
        id: 'cine-ayacucho',
        // The pampa of Ayacucho and the royalist camp under the Condorcunca (the field is mirrored north-south
        // so Ayacucho lies south-east of Junín; these stills were captured before the mirror).
        center: [180, 161],
        eye: [-40, 40, -34],
        look: [4, 0, 4],
        fov: 48,
        time: 0.3,
        stage: [],
      },
      {
        id: 'cine-junin',
        // The patriot cavalry formed on the Junín pampa, facing the royalist charge from the south-east.
        center: [132, 95],
        eye: [30, 18, -26],
        look: [-6, 0, 4],
        fov: 42,
        time: 0.42,
        stage: [
          { kind: 'cavalry', owner: 0, from: [128, 104], to: [128, 88], count: 8, rows: 2, face: [160, 86] },
          { kind: 'realista_dragon', owner: 1, from: [146, 100], to: [150, 86], count: 6, rows: 2, face: [124, 96] },
        ],
      },
    ],
  },
  {
    mission: 'm_real_felipe',
    dir: 'real-felipe',
    shots: [
      {
        id: 'cine-bastion',
        // The Real Felipe at dusk, its bastions over the bay of the Callao.
        center: [180, 97],
        eye: [34, 30, -32],
        look: [-6, 0, 6],
        fov: 46,
        time: 0.33,
        stage: [],
      },
      {
        id: 'cine-baterias',
        // A siege battery on the eastern approaches (Bellavista side), its guns turned on the fortress. The
        // published still was captured with the former south-west camp.
        center: [205, 128],
        eye: [26, 16, 24],
        look: [-14, 0, -10],
        fov: 42,
        time: 0.4,
        stage: [
          { kind: 'artillery', owner: 0, from: [200, 124], to: [208, 130], count: 3, rows: 1, face: [180, 97] },
          { kind: 'rifleman', owner: 0, from: [208, 132], to: [216, 138], count: 8, rows: 2, face: [180, 97] },
        ],
      },
    ],
  },
];
