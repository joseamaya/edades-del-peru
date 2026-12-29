/** Cinema intro stills for La República. See scripts/capture_cinema.mjs for the shot format. */
export const REPUBLICA_SHOTS = [
  {
    mission: 'm_tarapaca',
    dir: 'tarapaca',
    shots: [
      {
        id: 'cine-quebrada',
        // Dawn from the brow: the village and its green thread of water, sunk under the dry pampa.
        center: [178, 128],
        eye: [34, 30, -34],
        look: [-8, 0, 12],
        fov: 50,
        time: 0.27,
        stage: [],
      },
      {
        id: 'cine-linea',
        // Cáceres's division comes up over the brow with the quebrada behind it.
        center: [118, 158],
        eye: [-19, 7, -13],
        look: [10, 0, 6],
        fov: 46,
        time: 0.32,
        empty: true,
        stage: [{ kind: 'rifleman', owner: 0, from: [112, 162], to: [126, 152], count: 14, rows: 2, face: [104, 132] }],
      },
      {
        id: 'intro-pueblo',
        // Act II: the 2.º de Línea comes up the valley floor against the houses.
        center: [182, 142],
        eye: [22, 9, 20],
        look: [-6, 0, -10],
        fov: 48,
        time: 0.4,
        day: true,
        empty: true,
        stage: [
          {
            kind: 'republica_defensor',
            owner: 0,
            from: [170, 136],
            to: [190, 136],
            count: 11,
            rows: 1,
            face: [184, 166],
          },
          { kind: 'chile_infante', owner: 1, from: [176, 160], to: [194, 158], count: 14, rows: 2, face: [180, 130] },
        ],
      },
      {
        id: 'intro-granaderos',
        // Act III: the squadron on the flat, and a line with nothing to stand behind.
        center: [112, 96],
        eye: [-20, 6, 16],
        look: [8, 0, -8],
        fov: 46,
        time: 0.5,
        day: true,
        empty: true,
        stage: [
          { kind: 'rifleman', owner: 0, from: [100, 100], to: [116, 104], count: 12, rows: 2, face: [122, 78] },
          { kind: 'cavalry', owner: 1, from: [114, 78], to: [132, 84], count: 10, rows: 2, face: [108, 102] },
        ],
      },
      {
        id: 'intro-reserva',
        // Act IV: the men back by the water, seen from the slope the reserve comes down.
        center: [176, 172],
        eye: [-26, 15, -16],
        look: [4, 0, 6],
        fov: 46,
        time: 0.66,
        day: true,
        empty: true,
        stage: [
          { kind: 'chile_infante', owner: 1, from: [170, 176], to: [188, 168], count: 12, rows: 3, face: [182, 190] },
          { kind: 'rifleman', owner: 0, from: [150, 158], to: [156, 164], count: 6, rows: 2, face: [178, 174] },
        ],
      },
      {
        id: 'intro-noche',
        // Act V: the wounded who can walk come up the valley road under the full moon.
        center: [186, 140],
        eye: [16, 7, 18],
        look: [-8, 0, -10],
        fov: 48,
        time: 0.252,
        day: true,
        empty: true,
        stage: [
          { kind: 'rifleman', owner: 0, from: [176, 146], to: [190, 144], count: 11, rows: 2, face: [196, 118] },
          { kind: 'worker', owner: 0, from: [192, 138], to: [196, 134], count: 3, rows: 1, face: [206, 110] },
        ],
      },
      {
        id: 'intro-epilogo',
        // The column leaves up the quebrada, for the sierra and Arica; the village is behind it.
        center: [240, 48],
        eye: [10, 9, -24],
        look: [-6, 0, 12],
        fov: 48,
        time: 0.28,
        day: true,
        empty: true,
        stage: [{ kind: 'rifleman', owner: 0, from: [226, 80], to: [243, 44], count: 18, rows: 2, face: [252, 30] }],
      },
    ],
  },
  {
    mission: 'm9_guerra_pacifico',
    dir: 'arica',
    shots: [
      {
        id: 'cine-puerto',
        // The port terrace above the Pacific at morning: the cuartel and the fort, the sea to the west.
        center: [97, 153],
        eye: [44, 40, 34],
        look: [-30, 0, -22],
        fov: 48,
        time: 0.36,
        stage: [],
      },
      {
        id: 'cine-linea',
        // The garrison on the cuartel line as the first Chilean column crests the northern approach.
        center: [100, 116],
        eye: [36, 22, 8],
        look: [-10, 0, 0],
        fov: 44,
        time: 0.42,
        stage: [
          {
            kind: 'republica_defensor',
            owner: 0,
            from: [90, 127],
            to: [108, 127],
            count: 10,
            rows: 2,
            face: [100, 104],
          },
          { kind: 'chile_infante', owner: 1, from: [92, 104], to: [108, 102], count: 8, rows: 2, face: [100, 127] },
        ],
      },
    ],
  },
  {
    mission: 'm_miraflores',
    dir: 'miraflores',
    shots: [
      {
        id: 'cine-lima',
        // The evening of the 14th: Barranco burns, and the last men of San Juan come back along the railway.
        center: [172, 200],
        eye: [26, 11, -14],
        look: [-26, 0, 34],
        fov: 48,
        time: 0.74,
        fires: true,
        stage: [
          { kind: 'rifleman', owner: 0, from: [170, 214], to: [174, 236], count: 9, rows: 2, face: [172, 180] },
          { kind: 'rifleman', owner: 0, from: [150, 224], to: [156, 234], count: 4, rows: 1, face: [160, 190] },
        ],
      },
      {
        id: 'cine-linea',
        // Reservists behind the wall between redoubts 1 and 2, the squadron off the cliff.
        center: [104, 164],
        eye: [26, 9, -13],
        look: [-14, 0, 8],
        fov: 46,
        time: 0.4,
        stage: [
          {
            kind: 'republica_defensor',
            owner: 0,
            from: [92, 169],
            to: [118, 169],
            count: 13,
            rows: 1,
            face: [105, 200],
          },
          { kind: 'rifleman', owner: 0, from: [96, 163], to: [112, 163], count: 6, rows: 1, face: [105, 200] },
        ],
      },
      {
        id: 'intro-tregua',
        // Act II: Lagos's division forms in front of the line, and the reservists watch it.
        center: [126, 190],
        eye: [16, 9, -26],
        look: [-4, 0, 14],
        fov: 46,
        time: 0.32,
        phase: 'reducto',
        done: ['a1_olivar'],
        day: true,
        stage: [
          {
            kind: 'republica_defensor',
            owner: 0,
            from: [128, 171],
            to: [148, 171],
            count: 10,
            rows: 1,
            face: [130, 240],
          },
          { kind: 'chile_infante', owner: 1, from: [104, 222], to: [142, 222], count: 24, rows: 3, face: [124, 170] },
        ],
      },
      {
        id: 'intro-carga',
        // Act III: the Marina and the Jauja go out through the gate.
        center: [109, 184],
        eye: [-19, 8, -13],
        look: [4, 0, 6],
        fov: 48,
        time: 0.56,
        phase: 'reducto',
        done: ['a1_olivar'],
        day: true,
        stage: [
          { kind: 'rifleman', owner: 0, from: [100, 180], to: [118, 180], count: 16, rows: 2, face: [110, 210] },
          { kind: 'chile_infante', owner: 1, from: [102, 202], to: [122, 202], count: 14, rows: 2, face: [110, 170] },
        ],
      },
      {
        id: 'intro-cartuchos',
        // Act IV: redoubt 2 with its own empty boxes.
        center: [142, 170],
        eye: [-15, 8, -17],
        look: [2, 1, 3],
        fov: 46,
        time: 0.64,
        phase: 'reducto',
        done: ['a1_olivar', 'a3_lynch'],
        day: true,
        stage: [
          {
            kind: 'republica_defensor',
            owner: 0,
            from: [132, 175],
            to: [152, 175],
            count: 9,
            rows: 1,
            face: [142, 210],
          },
          { kind: 'chile_infante', owner: 1, from: [130, 196], to: [160, 196], count: 14, rows: 2, face: [142, 170] },
        ],
      },
      {
        id: 'intro-camino',
        // Act V: those who can walk, on the road to Lima.
        center: [126, 126],
        eye: [15, 8, -20],
        look: [-3, 0, 5],
        fov: 46,
        time: 0.69,
        phase: 'reducto',
        stage: [
          { kind: 'rifleman', owner: 0, from: [122, 122], to: [128, 142], count: 10, rows: 2, face: [134, 80] },
          {
            kind: 'republica_defensor',
            owner: 0,
            from: [118, 128],
            to: [122, 144],
            count: 5,
            rows: 1,
            face: [130, 90],
          },
        ],
      },
      {
        id: 'intro-epilogo',
        // Miraflores burns behind the last of them.
        center: [122, 78],
        eye: [20, 9, -15],
        look: [-14, 0, 9],
        fov: 48,
        time: 0.7,
        fires: true,
        stage: [{ kind: 'rifleman', owner: 0, from: [122, 74], to: [126, 88], count: 8, rows: 2, face: [134, 30] }],
      },
    ],
  },
  {
    mission: 'm_brena',
    dir: 'brena',
    shots: [
      {
        id: 'cine-mantaro',
        // The Mantaro valley at morning: the camp on the valley floor and the passes toward the north-east.
        center: [90, 161],
        eye: [-40, 44, 6],
        look: [36, 0, -6],
        fov: 46,
        time: 0.28,
        stage: [],
      },
      {
        id: 'cine-paso',
        // Guerrillas meeting a Chilean column in the open valley north-west of the camp (on the pass itself,
        // live fire left blast rings in the frame); Concepción and the camp sit in the background.
        center: [64, 126],
        eye: [-34, 24, 10],
        look: [8, 0, -2],
        fov: 44,
        time: 0.42,
        stage: [
          { kind: 'republica_defensor', owner: 0, from: [54, 134], to: [72, 134], count: 10, rows: 2, face: [63, 116] },
          { kind: 'chile_infante', owner: 1, from: [56, 117], to: [72, 117], count: 8, rows: 2, face: [63, 134] },
        ],
      },
    ],
  },
];
