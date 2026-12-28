/** Cinema intro stills for El Virreinato. See scripts/capture_cinema.mjs for the shot format. */
export const VIRREINATO_SHOTS = [
  {
    mission: 'm_lima',
    dir: 'lima',
    shots: [
      {
        id: 'cine-ciudad',
        // The traza beside the Rímac, looking up the valley to Quizu's hills.
        center: [90, 150],
        eye: [-40, 34, 44],
        look: [30, 0, -22],
        fov: 48,
        time: 0.3,
        stage: [],
      },
      {
        id: 'cine-llano',
        // The hueste on the llano below the bridge as Quizu's warriors come down to the Rímac.
        center: [112, 132],
        eye: [26, 16, 26],
        look: [0, 0, 0],
        fov: 42,
        time: 0.42,
        stage: [
          { kind: 'soldier', owner: 0, from: [100, 134], to: [110, 144], count: 10, rows: 2, face: [124, 122] },
          { kind: 'cavalry', owner: 0, from: [111, 146], to: [115, 150], count: 3, rows: 1, face: [124, 122] },
          { kind: 'inca_warrior', owner: 1, from: [114, 120], to: [124, 130], count: 10, rows: 2, face: [104, 140] },
        ],
      },
    ],
  },
  {
    mission: 'm_cusco_1536',
    dir: 'cusco-1536',
    shots: [
      {
        id: 'cine-ciudad',
        // The plaza of the besieged city at dusk, Sacsayhuamán on the hill behind it. Cusco's grass and
        // forest are noisy: a brighter hour or a wider frame pushes the still past the 160 KB budget.
        center: [166, 174],
        eye: [24, 42, 46],
        look: [-6, 0, -16],
        fov: 44,
        time: 0.26,
        stage: [],
      },
      {
        id: 'cine-fortaleza',
        // Manco's warriors on the shoulder above Sacsayhuamán, a Spanish sortie climbing the city stairs.
        center: [158, 134],
        eye: [0, 32, -30],
        look: [0, 0, 16],
        fov: 42,
        time: 0.26,
        stage: [
          { kind: 'inca_warrior', owner: 0, from: [146, 130], to: [172, 130], count: 10, rows: 1, face: [158, 145] },
          { kind: 'soldier', owner: 1, from: [190, 158], to: [194, 162], count: 6, rows: 1, face: [160, 140] },
          { kind: 'cavalry', owner: 1, from: [196, 164], to: [198, 168], count: 2, rows: 1, face: [160, 140] },
        ],
      },
    ],
  },
  {
    mission: 'm_vilcabamba',
    dir: 'vilcabamba',
    shots: [
      {
        id: 'cine-selva',
        // Huayna Pucará and the refuge in the cloud forest at dusk.
        center: [180, 97],
        eye: [-40, 32, 40],
        look: [10, 0, -4],
        fov: 48,
        time: 0.3,
        stage: [],
      },
      {
        id: 'cine-pucara',
        // The garrison on the pucará facing Arbieto's vanguard on the Cusco road.
        center: [186, 76],
        eye: [-34, 30, 24],
        look: [2, 0, -2],
        fov: 42,
        time: 0.3,
        stage: [
          { kind: 'inca_warrior', owner: 0, from: [174, 84], to: [190, 84], count: 10, rows: 2, face: [186, 66] },
          { kind: 'soldier', owner: 1, from: [182, 71], to: [194, 72], count: 6, rows: 1, face: [184, 90] },
        ],
      },
      {
        id: 'cine-llamas',
        // Act II: the court has left the refuge and its longhouses burn (the mission fires) as Arbieto's
        // column comes down the Cusco road.
        center: [180, 97],
        eye: [-30, 20, 28],
        look: [2, 0, -2],
        fov: 46,
        time: 0.27,
        fires: true,
        stage: [{ kind: 'soldier', owner: 1, from: [190, 76], to: [200, 80], count: 6, rows: 2, face: [180, 97] }],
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
