/** The three lots the player chooses from: all stand by 1536. */
const LIMA_LOTS = ['a1_casas_1536', 'a1_almacen_1536', 'a1_caballeriza_1536'];

/** Cinema intro stills for El Virreinato. See scripts/capture_cinema.mjs for the shot format. */
export const VIRREINATO_SHOTS = [
  {
    // The 320 m valley of `src/model/defs/lima1535Valley.ts`. The act cards and the epilogue are `intro-*`.
    mission: 'm_lima',
    dir: 'lima',
    shots: [
      {
        id: 'cine-llano',
        // January 1535: the hueste before Taulichusco's compound, the river and its hills behind.
        center: [150, 176],
        eye: [-20, 8, 26],
        look: [4, 2, -14],
        fov: 48,
        time: 0.44,
        clear: 1,
        stage: [
          { kind: 'cavalry', owner: 0, from: [144, 182], to: [154, 182], count: 4, rows: 1, face: [150, 160] },
          { kind: 'soldier', owner: 0, from: [138, 190], to: [150, 192], count: 10, rows: 2, face: [150, 160] },
        ],
      },
      {
        id: 'cine-ciudad',
        // 1536: the low city on its grid and the hill later called San Cristóbal over the river.
        center: [150, 186],
        eye: [-34, 24, 44],
        look: [12, 2, -20],
        fov: 48,
        time: 0.44,
        clear: 1,
        phase: 'ciudad',
        done: LIMA_LOTS,
        stage: [
          { kind: 'cavalry', owner: 0, from: [142, 192], to: [156, 192], count: 6, rows: 1, face: [168, 150] },
          { kind: 'soldier', owner: 0, from: [142, 184], to: [156, 184], count: 12, rows: 2, face: [168, 150] },
        ],
      },
      {
        id: 'intro-ciudad',
        width: 960,
        // The briefing: the first lots, from the street of the ford.
        center: [168, 168],
        eye: [2, 7, 30],
        look: [-4, 1, -8],
        fov: 52,
        time: 0.44,
        clear: 1,
        phase: 'ciudad',
        done: LIMA_LOTS,
        stage: [{ kind: 'worker', owner: 0, from: [162, 178], to: [170, 182], count: 6, rows: 2, face: [168, 150] }],
      },
      {
        id: 'intro-socorros',
        width: 960,
        // Act II: what is left of a relief column at the bottom of the ravine.
        center: [262, 284],
        eye: [10, 6, 6],
        look: [-8, 2, -2],
        fov: 54,
        time: 0.44,
        clear: 1,
        phase: 'ciudad',
        stage: [{ kind: 'soldier', owner: 0, from: [256, 284], to: [264, 288], count: 8, rows: 2, face: [238, 278] }],
      },
      {
        id: 'intro-ate',
        width: 960,
        // Act III: Lerma's horsemen on the road of Ate, at nightfall.
        center: [246, 148],
        eye: [20, 6, 14],
        look: [2, 2, 0],
        fov: 48,
        time: 0.27,
        phase: 'ciudad',
        stage: [{ kind: 'cavalry', owner: 0, from: [238, 146], to: [250, 150], count: 12, rows: 3, face: [292, 146] }],
      },
      {
        id: 'intro-cerco',
        width: 960,
        // Act IV: the city from the hill, over the shoulders of Quizu's slingers.
        center: [184, 54],
        eye: [4, 6, -10],
        look: [-6, -3, 24],
        fov: 54,
        time: 0.44,
        clear: 1,
        phase: 'ciudad',
        done: LIMA_LOTS,
        stage: [
          { kind: 'inca_slinger', owner: 1, from: [176, 54], to: [190, 54], count: 9, rows: 1, face: [150, 186] },
          { kind: 'inca_warrior', owner: 1, from: [170, 58], to: [184, 60], count: 8, rows: 1, face: [150, 186] },
        ],
      },
      {
        id: 'intro-calles',
        width: 960,
        // Act V: Quizu's host up the street of the ford.
        center: [168, 156],
        eye: [1, 5, 26],
        look: [0, 2, -4],
        fov: 46,
        time: 0.44,
        clear: 1,
        phase: 'ciudad',
        done: LIMA_LOTS,
        stage: [
          { kind: 'inca_warrior', owner: 1, from: [165, 148], to: [171, 150], count: 20, rows: 5, face: [168, 186] },
        ],
      },
      {
        id: 'intro-epilogo',
        width: 960,
        // The siege is over: the city at dusk, and the empty hill.
        center: [150, 186],
        eye: [44, 20, 40],
        look: [0, 2, -14],
        fov: 50,
        time: 0.3,
        phase: 'ciudad',
        done: LIMA_LOTS,
        stage: [{ kind: 'cavalry', owner: 0, from: [146, 186], to: [156, 190], count: 5, rows: 1, face: [190, 44] }],
      },
    ],
  },
  {
    // The 320 m valley of `src/model/defs/cusco1536Valley.ts`. The act cards and the epilogue are `intro-*`.
    mission: 'm_cusco_1536',
    dir: 'cusco-1536',
    shots: [
      {
        id: 'cine-ciudad',
        // Down a street west of the plaza, the roofs alight and the towers of Sacsayhuamán behind.
        center: [199, 240],
        eye: [0, 4, 30],
        look: [0, 2, 0],
        fov: 46,
        time: 0.34,
        fires: true,
        stage: [
          { kind: 'inca_warrior', owner: 0, from: [197, 236], to: [201, 236], count: 16, rows: 4, face: [199, 262] },
        ],
      },
      {
        id: 'cierre-emboscada',
        out: 'cusco-inca',
        // Closing of El Tahuantinsuyo: the horsemen come out into a square of unarmed people.
        center: [232, 206],
        eye: [-9, 5.5, 18],
        look: [5, 1, 2],
        fov: 48,
        time: 0.74,
        raise: 0.1,
        empty: true,
        stage: [
          { kind: 'cavalry', owner: 1, hold: true, from: [238, 196], to: [247, 202], count: 8, face: [234, 216] },
          { kind: 'cavalry', owner: 1, hold: true, from: [242, 192], to: [250, 197], count: 6, face: [234, 216] },
          {
            kind: 'worker',
            owner: 0,
            hold: true,
            from: [230.0, 217.0],
            to: [236.0, 221.0],
            count: 7,
            face: [226, 232],
          },
          {
            kind: 'worker',
            owner: 0,
            hold: true,
            from: [231.6, 216.1],
            to: [237.6, 220.1],
            count: 7,
            face: [228, 232],
          },
          {
            kind: 'worker',
            owner: 0,
            hold: true,
            from: [233.2, 215.2],
            to: [239.2, 219.2],
            count: 7,
            face: [230, 232],
          },
          {
            kind: 'worker',
            owner: 0,
            hold: true,
            from: [234.8, 214.3],
            to: [240.8, 218.3],
            count: 7,
            face: [232, 232],
          },
          {
            kind: 'worker',
            owner: 0,
            hold: true,
            from: [236.4, 213.4],
            to: [242.4, 217.4],
            count: 7,
            face: [234, 232],
          },
        ],
      },
      {
        id: 'cine-fortaleza',
        // The zig-zag walls towards the esplanade and the three towers behind them.
        center: [231, 100],
        eye: [-34, 13, -40],
        look: [2, 2, 8],
        fov: 46,
        time: 0.34,
        phase: 'cenizas',
        stage: [
          { kind: 'inca_warrior', owner: 0, from: [206, 92], to: [226, 88], count: 14, rows: 2, face: [214, 60] },
        ],
      },
      {
        id: 'intro-ciudad',
        width: 960,
        // The briefing: the slingers at the fires of Carmenca, the thatched city below.
        center: [189, 160],
        eye: [-12, 9, -15],
        look: [8, 0, 12],
        fov: 52,
        time: 0.36,
        stage: [
          { kind: 'inca_slinger', owner: 0, from: [184, 164], to: [194, 160], count: 8, rows: 2, face: [206, 184] },
        ],
      },
      {
        id: 'intro-engano',
        width: 960,
        // Act II: Juan Pizarro's horsemen on the road of Chinchaysuyu, over the burnt city.
        center: [166, 180],
        eye: [-15, 6, -10],
        look: [2, 1, 4],
        fov: 48,
        time: 0.5,
        phase: 'cenizas',
        march: 30,
        stage: [{ kind: 'cavalry', owner: 1, from: [170, 190], to: [174, 186], count: 9, rows: 3, face: [150, 160] }],
      },
      {
        id: 'intro-torres',
        width: 960,
        // Act III: the ladders against Muyuq Marka.
        center: [231, 112],
        eye: [13, 15, -14],
        look: [-1, 3, 7],
        fov: 50,
        time: 0.5,
        phase: 'cenizas',
        done: ['a3_escalas'],
        stage: [{ kind: 'soldier', owner: 1, from: [226, 113], to: [237, 113], count: 10, rows: 2, face: [231, 118] }],
      },
      {
        id: 'intro-siembra',
        width: 960,
        // Act IV: the llama train that feeds the siege, south of the roofless city.
        center: [190, 264],
        eye: [-10, 5, 9],
        look: [3, 1, -3],
        fov: 50,
        time: 0.52,
        phase: 'cenizas',
        stage: [
          { kind: 'caravan', owner: 0, from: [184, 276], to: [204, 270], count: 7, rows: 1, face: [180, 250] },
          { kind: 'inca_warrior', owner: 0, from: [186, 268], to: [198, 264], count: 6, rows: 1, face: [176, 244] },
        ],
      },
      {
        id: 'intro-ollantaytambo',
        width: 960,
        // Act V: the terraces manned, from the plain.
        center: [64, 200],
        eye: [22, 7, 28],
        look: [-2, 6, -16],
        fov: 50,
        time: 0.52,
        phase: 'cenizas',
        stage: [
          { kind: 'inca_warrior', owner: 0, from: [44, 194], to: [84, 194], count: 24, rows: 2, face: [66, 230] },
          { kind: 'inca_slinger', owner: 0, from: [46, 185], to: [82, 185], count: 14, rows: 1, face: [66, 230] },
        ],
      },
      {
        id: 'intro-epilogo',
        width: 960,
        // The water over the plain at dusk, Hernando's horsemen on their way out.
        center: [74, 226],
        eye: [36, 14, 34],
        look: [-2, 0, -6],
        fov: 50,
        time: 0.3,
        phase: 'cenizas',
        flooded: true,
        march: 30,
        stage: [{ kind: 'cavalry', owner: 1, from: [88, 244], to: [94, 238], count: 9, rows: 3, face: [126, 252] }],
      },
    ],
  },
  {
    mission: 'm_vilcabamba',
    dir: 'vilcabamba',
    shots: [
      {
        id: 'cine-ciudad',
        // The city on the plan of the Cusco: the house of the Inca, the house of the Sun and the thatched quarters.
        center: [136, 196],
        eye: [-34, 20, 46],
        look: [4, 2, -10],
        fov: 46,
        time: 0.42,
        clear: 1,
        stage: [{ kind: 'worker', owner: 0, from: [128, 206], to: [142, 208], count: 7, rows: 2, face: [136, 186] }],
      },
      {
        id: 'cine-fuerte',
        // Huayna Pucará on its ridge, over the road and the river.
        center: [240, 152],
        eye: [-24, 16, 30],
        look: [12, -2, -10],
        fov: 50,
        time: 0.42,
        clear: 1,
        stage: [
          { kind: 'inca_warrior', owner: 0, from: [232, 164], to: [242, 164], count: 9, rows: 2, face: [270, 120] },
          { kind: 'inca_slinger', owner: 0, from: [243, 140], to: [244, 122], count: 8, rows: 1, face: [280, 118] },
        ],
      },
      {
        id: 'intro-pena',
        width: 960,
        // Act II: the column on the split rock over the river, one behind another.
        center: [212, 53],
        eye: [-10, 10, -14],
        look: [12, 0, 2],
        fov: 50,
        time: 0.42,
        clear: 1,
        stage: [
          { kind: 'soldier', owner: 1, from: [216, 53], to: [232, 56], count: 9, rows: 1, face: [258, 71] },
          { kind: 'inca_slinger', owner: 0, from: [212, 69], to: [226, 69], count: 7, rows: 1, face: [224, 54] },
        ],
      },
      {
        id: 'intro-pucara',
        width: 960,
        // Act III: the stones with their levers over the half moon, and the garrison beside them.
        center: [250, 124],
        eye: [-20, 9, 20],
        look: [10, 0, -4],
        fov: 52,
        time: 0.42,
        clear: 1,
        stage: [
          { kind: 'inca_warrior', owner: 0, from: [240, 118], to: [242, 134], count: 9, rows: 2, face: [281, 118] },
        ],
      },
      {
        id: 'intro-evacuacion',
        width: 960,
        // Act IV: the stores and the house of the Sun burn, and the families leave.
        center: [136, 186],
        eye: [-10, 12, 40],
        look: [0, 3, -10],
        fov: 54,
        time: 0.27,
        fires: true,
        stage: [{ kind: 'worker', owner: 0, from: [122, 204], to: [136, 208], count: 9, rows: 3, face: [92, 198] }],
      },
      {
        id: 'intro-rio',
        width: 960,
        // Act V: down the river of the manaríes.
        center: [152, 266],
        eye: [30, 9, 14],
        look: [-10, 1, 2],
        fov: 50,
        time: 0.42,
        clear: 1,
        phase: 'cenizas',
        stage: [
          { kind: 'inca_warrior', owner: 0, from: [146, 264], to: [158, 268], count: 8, rows: 2, face: [92, 270] },
          { kind: 'worker', owner: 0, from: [138, 265], to: [143, 267], count: 4, rows: 2, face: [92, 270] },
        ],
      },
      {
        id: 'intro-epilogo',
        width: 960,
        // The fire in the clearing where the two soldiers found them.
        center: [24, 214],
        eye: [12, 6, 16],
        look: [-2, 1, -2],
        fov: 46,
        time: 0.262,
        fires: true,
        phase: 'cenizas',
        stage: [{ kind: 'worker', owner: 0, from: [22, 214], to: [26, 215], count: 2, rows: 1, face: [24, 216] }],
      },
    ],
  },
  {
    mission: 'm7_tupac_amaru',
    dir: 'cusco',
    shots: [
      {
        id: 'cine-valle',
        // The pack trains with the arms come down the Vilcanota road toward Tungasuca.
        center: [238, 190],
        eye: [14, 9, 26],
        look: [-2, 1, -8],
        fov: 46,
        time: 0.34,
        march: 60,
        stage: [
          {
            kind: 'caravan',
            owner: 0,
            from: [235, 172],
            to: [241, 184],
            count: 5,
            rows: 1,
            face: [240, 214],
            tag: 'recua_norte',
          },
          { kind: 'soldier', owner: 0, from: [232, 180], to: [234, 188], count: 3, rows: 1, face: [238, 214] },
        ],
      },
      {
        id: 'cine-rebelion',
        // The communities mustered at Tungasuca.
        center: [240, 252],
        eye: [-20, 8, -10],
        look: [1, 0, 1],
        fov: 44,
        time: 0.5,
        march: 40,
        stage: [
          { kind: 'soldier', owner: 0, from: [246, 246], to: [230, 258], count: 24, rows: 3, face: [216, 236] },
          { kind: 'inca_slinger', owner: 0, from: [252, 250], to: [244, 262], count: 8, rows: 1, face: [220, 240] },
          { kind: 'rifleman', owner: 0, from: [240, 240], to: [230, 248], count: 6, rows: 1, face: [212, 232] },
        ],
      },
      {
        id: 'intro-sangarara',
        // Act II: Landa's guard in the square, before the church, under the snow.
        center: [196, 134],
        eye: [17, 9, 24],
        look: [-1, 2, -9],
        fov: 46,
        time: 0.27,
        triggers: ['t_acto2'],
        seconds: 30,
        stage: [],
      },
      {
        id: 'intro-pilpinto',
        // Act III: the women of Acos on their bank of the Apurímac.
        center: [88, 246],
        eye: [-11, 6, -8],
        look: [1, 0, 5],
        fov: 44,
        time: 0.45,
        stage: [
          {
            kind: 'inca_slinger',
            owner: 0,
            tag: 'honderas',
            from: [84, 246],
            to: [93, 246],
            count: 9,
            rows: 2,
            face: [88, 270],
          },
        ],
      },
      {
        id: 'intro-cusco',
        // Act IV: the Cusco from the hill of Picchu.
        center: [98, 44],
        eye: [2, 9, -16],
        look: [-6, 0, 16],
        fov: 50,
        time: 0.4,
        stage: [
          { kind: 'soldier', owner: 0, from: [104, 44], to: [92, 44], count: 14, rows: 2, face: [90, 80] },
          { kind: 'rifleman', owner: 0, from: [110, 46], to: [106, 46], count: 3, rows: 1, face: [96, 80] },
        ],
      },
      {
        id: 'intro-muro',
        // Act V: the rebels behind the adobe wall of Combapata.
        center: [238, 214],
        eye: [13, 7, 14],
        look: [-3, 0, -5],
        fov: 46,
        time: 0.42,
        phase: 'muro',
        done: ['a5_muro'],
        stage: [
          { kind: 'soldier', owner: 0, from: [246, 213], to: [231, 213], count: 14, rows: 2, face: [238, 180] },
          { kind: 'inca_slinger', owner: 0, from: [244, 218], to: [234, 218], count: 5, rows: 1, face: [238, 180] },
        ],
      },
      {
        id: 'intro-epilogo',
        // The wall of Combapata after the battle, with nobody left behind it.
        center: [238, 212],
        eye: [-13, 7, 17],
        look: [4, 1, -8],
        fov: 46,
        time: 0.3,
        empty: true,
        phase: 'muro',
        done: ['a5_muro'],
        stage: [],
      },
    ],
  },
];
