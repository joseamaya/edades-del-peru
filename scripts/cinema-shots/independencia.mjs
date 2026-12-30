/** Cinema intro stills for La Independencia. See scripts/capture_cinema.mjs for the shot format. */
export const INDEPENDENCIA_SHOTS = [
  {
    // The 320 m valley of `src/model/defs/juntaValley.ts`. The act cards and the epilogue are `intro-*`.
    mission: 'm_junta_cusco',
    dir: 'junta',
    shots: [
      {
        id: 'cine-cusco',
        // The Cusco by night, from the hill behind the barracks.
        center: [92, 62],
        eye: [-44, 34, 58],
        look: [2, 0, 4],
        fov: 46,
        time: 0.24,
        triggers: ['t_noche'],
        seconds: 6,
        stage: [],
      },
      {
        id: 'cine-golpe',
        // Act I: the guard of the barracks, before the arcade.
        center: [92, 114],
        eye: [15, 7, 17],
        look: [-2, 1, -3],
        fov: 46,
        time: 0.25,
        triggers: ['t_noche'],
        seconds: 6,
        stage: [{ kind: 'soldier', owner: 0, from: [100, 118], to: [104, 122], count: 6, rows: 2, face: [92, 114] }],
      },
      {
        id: 'intro-columnas',
        // Act II: the foundry at work.
        center: [76, 154],
        eye: [15, 8, 17],
        look: [-1, 1, -2],
        fov: 46,
        time: 0.52,
        phase: 'fundicion',
        day: true,
        stage: [{ kind: 'artillery', owner: 0, from: [80, 162], to: [86, 160], count: 2, rows: 1, face: [96, 168] }],
      },
      {
        id: 'intro-apacheta',
        // Act III: the Junta's men over the militia that has come out to the plain.
        center: [72, 226],
        eye: [-15, 9, -17],
        look: [2, 0, 6],
        fov: 46,
        time: 0.52,
        day: true,
        stage: [
          { kind: 'soldier', owner: 0, from: [80, 220], to: [64, 220], count: 16, rows: 2, face: [72, 250] },
          { kind: 'musketeer', owner: 0, from: [76, 224], to: [68, 224], count: 5, rows: 1, face: [72, 250] },
          { kind: 'soldier', owner: 1, from: [62, 250], to: [82, 250], count: 14, rows: 2, face: [72, 222] },
        ],
      },
      {
        id: 'intro-rios',
        // Act IV: the two armies in sight, the river between them.
        center: [232, 212],
        eye: [-20, 10, -12],
        look: [10, 0, 7],
        fov: 48,
        time: 0.36,
        flood: true,
        day: true,
        stage: [
          { kind: 'soldier', owner: 0, from: [228, 200], to: [220, 214], count: 12, rows: 2, face: [240, 196] },
          { kind: 'artillery', owner: 0, from: [226, 214], to: [222, 218], count: 2, rows: 1, face: [262, 234] },
          { kind: 'soldier', owner: 1, from: [258, 228], to: [270, 222], count: 12, rows: 2, face: [272, 190] },
        ],
      },
      {
        id: 'intro-umachiri',
        // Act V: the line on the bank and the king's infantry in the Llalli.
        center: [190, 234],
        eye: [-19, 8, -13],
        look: [3, 0, 6],
        fov: 48,
        time: 0.3,
        flood: true,
        day: true,
        stage: [
          { kind: 'soldier', owner: 0, from: [202, 228], to: [180, 228], count: 18, rows: 2, face: [190, 260] },
          { kind: 'musketeer', owner: 0, from: [198, 232], to: [186, 232], count: 5, rows: 1, face: [190, 260] },
          { kind: 'soldier', owner: 1, from: [183, 250], to: [198, 250], count: 14, rows: 2, face: [190, 228] },
        ],
      },
      {
        id: 'intro-epilogo',
        // Those who got away, on the road to Sicuani as the light goes.
        center: [176, 190],
        eye: [13, 7, 19],
        look: [-2, 1, -8],
        fov: 46,
        time: 0.76,
        stage: [{ kind: 'soldier', owner: 0, from: [172, 198], to: [180, 186], count: 11, rows: 2, face: [182, 150] }],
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
    // The 320 m valley of `src/model/defs/independenceValley.ts`: Junín in the north, Quinua in the south-east.
    mission: 'm8_independencia',
    dir: 'independencia',
    shots: [
      {
        id: 'cine-junin',
        // The first line on the plain and the king's horse coming at the gallop. Nobody carries a firearm.
        center: [132, 120],
        eye: [-17, 6, 15],
        look: [6, 1, -3],
        fov: 46,
        time: 0.6,
        empty: true,
        march: 14,
        stage: [
          { kind: 'cavalry', owner: 0, from: [118, 110], to: [118, 130], count: 14, rows: 2, face: [160, 120] },
          { kind: 'realista_dragon', owner: 1, from: [152, 106], to: [152, 134], count: 20, rows: 2, face: [110, 120] },
        ],
      },
      {
        id: 'cine-ayacucho',
        // The pampa of Quinua from behind the patriot line, with the Condorcunca over it.
        center: [226, 238],
        eye: [-22, 7, 12],
        look: [20, 3, -4],
        fov: 50,
        time: 0.44,
        phase: 'vivac',
        empty: true,
        stage: [
          { kind: 'rifleman', owner: 0, from: [222, 222], to: [222, 254], count: 32, rows: 2, face: [260, 238] },
          { kind: 'cavalry', owner: 0, from: [212, 226], to: [212, 236], count: 6, rows: 1, face: [260, 238] },
          { kind: 'soldier', owner: 1, from: [272, 218], to: [272, 258], count: 36, rows: 3, face: [240, 238] },
        ],
      },
      {
        id: 'intro-junin',
        // Act II: the strait between the hills and the marsh, which lets out one file at a time.
        center: [82, 122],
        eye: [-12, 6, 14],
        look: [4, 1, -3],
        fov: 48,
        time: 0.58,
        empty: true,
        march: 20,
        stage: [{ kind: 'cavalry', owner: 0, from: [92, 121], to: [62, 123], count: 18, rows: 2, face: [120, 121] }],
      },
      {
        id: 'intro-corpahuaico',
        // Act III: the rearguard on the west lip and the army already down in the ravine.
        center: [100, 250],
        eye: [-16, 9, 17],
        look: [2, -1, -4],
        fov: 50,
        time: 0.6,
        phase: 'sierra',
        empty: true,
        stage: [
          { kind: 'rifleman', owner: 0, from: [82, 240], to: [82, 260], count: 13, rows: 1, face: [50, 250] },
          { kind: 'rifleman', owner: 0, from: [98, 250], to: [122, 250], count: 18, rows: 2, face: [140, 250] },
          { kind: 'artillery', owner: 0, from: [90, 249], to: [91, 249], count: 1, rows: 1, face: [140, 250] },
        ],
      },
      {
        id: 'intro-bandas',
        // Act IV: two battalions and the bands at the foot of the hill, by the light of the bivouac.
        center: [240, 238],
        eye: [-19, 7, 13],
        look: [8, 2, -3],
        fov: 50,
        time: 0.26,
        phase: 'vivac',
        done: ['a4_quinua', 'a4_tur'],
        empty: true,
        stage: [{ kind: 'rifleman', owner: 0, from: [238, 230], to: [238, 246], count: 18, rows: 2, face: [262, 238] }],
      },
      {
        id: 'intro-ayacucho',
        // Act V: Córdova's division at the foot of the Condorcunca as the king's battalions come down.
        center: [250, 238],
        eye: [-16, 5, 11],
        look: [10, 3, -3],
        fov: 50,
        time: 0.46,
        phase: 'vivac',
        empty: true,
        march: 8,
        stage: [
          { kind: 'rifleman', owner: 0, from: [246, 230], to: [246, 248], count: 24, rows: 2, face: [270, 238] },
          { kind: 'soldier', owner: 1, from: [272, 224], to: [272, 252], count: 26, rows: 2, face: [250, 238] },
        ],
      },
      {
        id: 'intro-epilogo',
        // The village at nightfall: the field is quiet and the army is back at its tents.
        center: [180, 238],
        eye: [32, 13, 18],
        look: [-6, 2, -4],
        fov: 48,
        time: 0.73,
        phase: 'vivac',
        empty: true,
        stage: [
          { kind: 'rifleman', owner: 0, from: [192, 244], to: [200, 238], count: 9, rows: 2, face: [178, 238] },
          { kind: 'soldier', owner: 1, from: [198, 248], to: [206, 242], count: 9, rows: 3, face: [178, 238] },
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
        // A siege battery on the Bellavista side, its guns turned on the fortress.
        phase: 'bateria_a',
        center: [212, 154],
        eye: [22, 14, 22],
        look: [-14, 0, -14],
        fov: 42,
        time: 0.4,
        stage: [
          { kind: 'artillery', owner: 0, from: [200, 145], to: [208, 140], count: 3, rows: 1, face: [180, 97] },
          { kind: 'rifleman', owner: 0, from: [206, 160], to: [216, 156], count: 8, rows: 2, face: [180, 97] },
        ],
      },
      {
        id: 'intro-baterias',
        // Act II: families under a white flag between the two lines, the Bolívar battery beyond them.
        width: 960,
        phase: 'bateria_a',
        empty: true,
        center: [178, 134],
        eye: [-14, 6, -4],
        look: [14, 1, 8],
        fov: 46,
        time: 0.42,
        stage: [
          { kind: 'worker', owner: 0, from: [176, 131], to: [184, 137], count: 9, rows: 3, face: [214, 158] },
          { kind: 'soldier', owner: 0, from: [190, 146], to: [197, 140], count: 6, rows: 1, face: [178, 134] },
        ],
      },
      {
        id: 'intro-salidas',
        // Act III: the covered way under the walls.
        width: 960,
        phase: 'zapa_2',
        done: ['a3_zapa1', 'a3_zapa2'],
        empty: true,
        center: [184, 146],
        eye: [18, 15, 16],
        look: [-6, 0, -10],
        fov: 46,
        time: 0.36,
        stage: [
          { kind: 'worker', owner: 0, from: [181, 154], to: [187, 148], count: 4, rows: 1, face: [180, 97] },
          { kind: 'soldier', owner: 0, from: [178, 140], to: [188, 134], count: 10, rows: 2, face: [184, 118] },
          { kind: 'soldier', owner: 1, from: [180, 120], to: [190, 119], count: 10, rows: 2, face: [184, 136] },
        ],
      },
      {
        id: 'intro-obras',
        // Act IV: the boats on the beach before the Santa Rosa, at nightfall.
        width: 960,
        phase: 'zapa_3',
        done: ['a4_collado'],
        // The boats need their crossing to be on the beach.
        triggers: [],
        seconds: 28,
        empty: true,
        center: [126, 122],
        eye: [-20, 9, -16],
        look: [9, 1, 11],
        fov: 48,
        time: 0.285,
        stage: [
          { kind: 'soldier', owner: 0, from: [118, 124], to: [128, 126], count: 12, rows: 2, face: [136, 135] },
          { kind: 'musketeer', owner: 1, from: [130, 143], to: [142, 143], count: 6, rows: 1, face: [122, 124] },
        ],
      },
      {
        id: 'intro-capitulacion',
        // Act V: the awning at the head of the sap, under the walls of the Real Felipe.
        width: 960,
        phase: 'parlamento',
        done: ['a3_zapa1', 'a3_zapa2', 'a3_zapa3'],
        empty: true,
        center: [175, 138],
        eye: [9, 6, 13],
        look: [-1, 1, -12],
        fov: 48,
        time: 0.36,
        stage: [
          {
            kind: 'rifleman',
            owner: 0,
            from: [170, 141],
            to: [173, 142],
            count: 3,
            rows: 1,
            face: [172, 135],
            hold: true,
          },
          {
            kind: 'rifleman',
            owner: 1,
            from: [170, 132],
            to: [173, 131],
            count: 3,
            rows: 1,
            face: [172, 139],
            hold: true,
          },
        ],
      },
      {
        id: 'intro-epilogo',
        // 23 January 1826: the garrison marches out between two ranks of patriots.
        width: 960,
        phase: 'parlamento',
        done: ['a3_zapa1', 'a3_zapa2', 'a3_zapa3'],
        empty: true,
        center: [199, 128],
        eye: [16, 9, 14],
        look: [-6, 1, -8],
        fov: 48,
        time: 0.6,
        stage: [
          { kind: 'soldier', owner: 1, from: [192, 122], to: [196, 120], count: 14, rows: 7, face: [206, 143] },
          { kind: 'soldier', owner: 0, from: [189, 125], to: [201, 144], count: 9, rows: 1, face: [206, 128] },
          { kind: 'soldier', owner: 0, from: [198, 117], to: [210, 138], count: 9, rows: 1, face: [190, 134] },
        ],
      },
    ],
  },
];
