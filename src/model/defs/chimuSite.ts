import {
  CHIMU_COAST_STEP,
  CHIMU_COAST_X,
  CHIMU_FORD_BANDS,
  CHIMU_HEIGHTMAP_WORLD_SIZE,
  CHIMU_RIVER_CHIMU,
  CHIMU_RIVER_HALF_WIDTH,
  CHIMU_RIVER_HUARMEY,
  CHIMU_RIVER_PARAMONGA,
  CHIMU_RIVER_SANTA,
} from './chimuHeightmap';
import { fieldCamp } from './fieldCamp';

/**
 * La Guerra del Norte (`m6_chimu_inca`) on its own 400 m map: Garcilaso's four valleys, south to north
 * (Comentarios reales, VI, 32-33), their distances compressed. World metres, x east, z south; the sea is west.
 */
export const CHIMU_MAP_SIZE = CHIMU_HEIGHTMAP_WORLD_SIZE;

/** The four rivers: the valley of Chimu's is the channel, and the other three flow beside it to the same sea. */
export const CHIMU_RIVER = {
  path: CHIMU_RIVER_CHIMU,
  halfWidth: CHIMU_RIVER_HALF_WIDTH,
  tributaries: [CHIMU_RIVER_SANTA, CHIMU_RIVER_HUARMEY, CHIMU_RIVER_PARAMONGA],
} as const;
export const CHIMU_FORDS = CHIMU_FORD_BANDS;
export const CHIMU_COAST = { step: CHIMU_COAST_STEP, x: CHIMU_COAST_X } as const;

/** The Inca camp on the south bank of the Paramonga river, where the war opens. */
export const CHIMU_CAMP = { x: 120, z: 359 } as const;
/** The entrance to the valley of Paramonga, north of its ford: the ground Garcilaso has them fight for. */
export const CHIMU_PARAMONGA = { x: 132, z: 316 } as const;
/** The hill of the fortress, raised as the trophy of the war. */
export const CHIMU_FORTRESS = { x: 172, z: 307 } as const;
/** Huarmey: the retreating men re-form north of its river. */
export const CHIMU_HUARMEY = { x: 134, z: 258 } as const;
/** The captives of Huarmey between the village and the river, and the camp of the allied lords. */
export const CHIMU_CAPTIVES = { x: 160, z: 264 } as const;
export const CHIMU_ALLIES_CAMP = { x: 104, z: 260 } as const;
/** The Santa: the ground held on its south bank, its road ford and the ford upstream that turns the flank. */
export const CHIMU_SANTA = { x: 134, z: 196 } as const;
export const CHIMU_SANTA_FORD = { x: 131, z: 176 } as const;
export const CHIMU_SANTA_UPSTREAM = { x: 214, z: 153 } as const;
/** The field camp behind the line at the Santa, where the workers feed the army. */
export const CHIMU_SANTA_CAMP = { x: 98, z: 204 } as const;

/**
 * The army's tents (`fieldCamp.ts`): round the prince's own at the opening, the allied lords' once Huarmey is won,
 * and at the Santa, pitched ahead of the army. No source places tents in these valleys. The ground of each goal
 * stays open.
 */
export const CHIMU_TENTS = {
  prince: fieldCamp(CHIMU_CAMP, [
    { dx: -15, dz: 4, tents: 4, side: -Math.PI / 2 },
    { dx: 20, dz: 14, tents: 4, side: Math.PI / 2 },
  ]),
  allies: fieldCamp(CHIMU_ALLIES_CAMP, [
    { dx: -13, dz: -9, tents: 4, side: Math.PI },
    { dx: 8, dz: -13, tents: 4, side: Math.PI },
  ]),
  santa: fieldCamp(CHIMU_SANTA_CAMP, [
    { dx: 0, dz: 14, tents: 4, side: 0 },
    { dx: 15, dz: 1, tents: 4, side: Math.PI / 2 },
  ]),
} as const;
/** The south bank of the river of Chimu, and the fields north of it where its army is met. */
export const CHIMU_VALLEY_SOUTH = { x: 136, z: 122 } as const;
export const CHIMU_VALLEY = { x: 138, z: 84 } as const;
/** Where the lord of Chimu leaves his litter, and where he meets the prince (Garcilaso, VI, 33). */
export const CHIMU_LITTER_HALT = { x: 140, z: 71 } as const;
/** North of the old acequia, so that the bearers cross it straight on instead of wading along it. */
export const CHIMU_LITTER_TURN = { x: 140, z: 59 } as const;
export const CHIMU_HOMAGE = { x: 140, z: 76 } as const;
/** The prince's place, his troops formed about him. */
export const CHIMU_PRINCE = { x: 140, z: 79 } as const;

/** The old acequia, from the river above the city to the fields already sown. */
export const CHIMU_ACEQUIA = [
  { x: 236, z: 100 },
  { x: 226, z: 91 },
  { x: 214, z: 71 },
  { x: 182, z: 66 },
  { x: 150, z: 66 },
  { x: 112, z: 65.5 },
  { x: 76, z: 66 },
] as const;
/** The new acequia the prince orders (Garcilaso, VI, 33): it leaves the old one for the dry land. */
export const CHIMU_NEW_ACEQUIA = [
  { x: 214, z: 71 },
  { x: 209, z: 82 },
  { x: 198, z: 84.5 },
  { x: 164, z: 84.5 },
] as const;
/** Where people walk over the acequias, on logs and earth: on the way out of the city and between the fields. */
export const CHIMU_CROSSINGS = [
  { x: 100, z: 65.6 },
  { x: 140, z: 65.8 },
  { x: 182, z: 66 },
] as const;
export const CHIMU_NEW_CROSSINGS = [{ x: 184, z: 84.5 }] as const;
/** Beside the new acequia's gate, where the crew opens it. */
export const CHIMU_GATE = { x: 208, z: 72 } as const;

interface FieldRect {
  x: number;
  z: number;
  rx: number;
  rz: number;
}
/** The fields of the four valleys (centre and half-sides); the crops stand on the ground painted as plots. */
export const CHIMU_SOWN: readonly FieldRect[] = [
  { x: 112, z: 81.5, rx: 38, rz: 13.5 },
  { x: 200, z: 116, rx: 44, rz: 6 },
  { x: 82, z: 189, rx: 34, rz: 7 },
  { x: 200, z: 183, rx: 44, rz: 8 },
  { x: 84, z: 267, rx: 36, rz: 8 },
  { x: 205, z: 264, rx: 37, rz: 11 },
  { x: 80, z: 331, rx: 30, rz: 8 },
  { x: 200, z: 328, rx: 44, rz: 7 },
  { x: 200, z: 352, rx: 50, rz: 7 },
];
export const CHIMU_DRY_LAND: FieldRect = { x: 186, z: 84, rx: 21.5, rz: 9.5 };

/** The shore between one river mouth and the next: sand and salt, where nothing of the valleys grows. */
export const CHIMU_SHORE: readonly FieldRect[] = [
  { x: 36, z: 40, rx: 24, rz: 56 },
  { x: 32, z: 141, rx: 24, rz: 26 },
  { x: 32, z: 227, rx: 24, rz: 42 },
  { x: 34, z: 313, rx: 24, rz: 26 },
  { x: 35, z: 378, rx: 24, rz: 22 },
];
