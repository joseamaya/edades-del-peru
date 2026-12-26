import {
  ASPERO_HUACA_ALTA,
  CARAL_BEAD_WORKSHOP,
  CHUPACIGARRO_MOUND,
  MIRAYA_MOUND,
  PUEBLO_NUEVO_HILLTOP,
  PUEBLO_NUEVO_MOUND,
} from './caralCity';
import {
  WARI_BAUL_ENCLAVE,
  WARI_CONCHOPATA_PLAZA,
  WARI_CONCHOPATA_WORKSHOP,
  WARI_ENCLOSURE,
  WARI_STONE_YARD,
} from './wariChancaCity';
import { CARAL_CIRCULAR_ALTAR } from './sites';

/** What the tooltip says of a building that belongs to the place: never selected, entered or ordered. */
export interface SceneryLabel {
  title: string;
  /** One short sentence; what the game invents about the piece is said here. */
  detalle: string;
}

/** Names the kit pieces of a city. The first rule that fits a piece wins, so places go before generic ones. */
export interface SceneryRule extends SceneryLabel {
  /** Kit pieces it names; omitted, every piece of the place. */
  assets?: readonly string[];
  /** Only within `r` metres of this point. */
  at?: { x: number; z: number; r: number };
}

export function sceneryLabelFor(
  rules: readonly SceneryRule[],
  piece: { asset: string; x: number; z: number },
): SceneryLabel | null {
  const rule = rules.find(
    ({ assets, at }) =>
      (!assets || assets.includes(piece.asset)) && (!at || Math.hypot(piece.x - at.x, piece.z - at.z) <= at.r),
  );
  return rule ? { title: rule.title, detalle: rule.detalle } : null;
}

const near = ({ x, z }: { x: number; z: number }, r: number): { x: number; z: number; r: number } => ({ x, z, r });

/** Caral, Áspero and the valley's towns (docs/historia/campanas/caral.md). */
export const CARAL_SCENERY: readonly SceneryRule[] = [
  // Áspero.
  {
    assets: ['pyramid_small'],
    at: near(ASPERO_HUACA_ALTA, 3),
    title: 'Huaca Alta',
    detalle: 'El edificio escalonado más antiguo de Áspero',
  },
  {
    assets: ['pyramid_small'],
    at: { x: 62, z: 244, r: 3 },
    title: 'Huaca de los Sacrificios',
    detalle: 'Edificio público de cantos rodados, junto al totoral',
  },
  {
    assets: ['circular_plaza'],
    at: near(ASPERO_HUACA_ALTA, 16),
    title: 'Plaza circular hundida',
    detalle: 'Al pie de la Huaca Alta',
  },
  {
    assets: ['circular_plaza'],
    at: { x: 66, z: 185, r: 8 },
    title: 'Plaza circular hundida',
    detalle: 'Al pie de la Huaca de los Ídolos',
  },
  {
    assets: ['huanca'],
    at: { x: 72, z: 185, r: 8 },
    title: 'Monolito de andesita',
    detalle: 'Uno de los dos que flanquean la escalera de la plaza',
  },
  { assets: ['house_aspero'], title: 'Casa de Áspero', detalle: 'Aquí vive otra familia del poblado pesquero' },
  {
    assets: ['midden'],
    at: { x: 58, z: 198, r: 55 },
    title: 'Cenizal',
    detalle: 'Ceniza y desechos de moluscos junto a las casas',
  },
  // Pueblo Nuevo, Chupacigarro and Miraya.
  {
    assets: ['pyramid_small'],
    at: near(PUEBLO_NUEVO_MOUND, 3),
    title: 'Gran pirámide de Pueblo Nuevo',
    detalle: 'Poblado de la otra orilla, frente a Lurihuasi',
  },
  {
    assets: ['pyramid_small'],
    at: near(PUEBLO_NUEVO_HILLTOP, 3),
    title: 'Montículo de Pueblo Nuevo',
    detalle: 'Sobre la cima de un cerro',
  },
  {
    assets: ['circular_plaza'],
    at: near(PUEBLO_NUEVO_MOUND, 16),
    title: 'Plaza de Pueblo Nuevo',
    detalle: 'Ante la gran pirámide; la real era semicircular',
  },
  {
    assets: ['pyramid_small'],
    at: near(CHUPACIGARRO_MOUND, 3),
    title: 'Edificio de Chupacigarro',
    detalle: 'Poblado vecino, a cerca de 1 km de Caral',
  },
  {
    assets: ['house_common'],
    at: near(CHUPACIGARRO_MOUND, 14),
    title: 'Casa de Chupacigarro',
    detalle: 'Vecinos de Caral; su lugar en el mapa es del juego',
  },
  {
    assets: ['pyramid_small'],
    at: near(MIRAYA_MOUND, 3),
    title: 'Edificio de Miraya',
    detalle: 'Poblado vecino, a unos 2,5 km de Caral',
  },
  {
    assets: ['house_common'],
    at: near(MIRAYA_MOUND, 14),
    title: 'Casa de Miraya',
    detalle: 'Vecinos de Caral; su lugar en el mapa es del juego',
  },
  {
    assets: ['house_common'],
    at: { x: 48, z: 48, r: 46 },
    title: 'Casa de Pueblo Nuevo',
    detalle: 'Vecinos del valle; su lugar en el mapa es del juego',
  },
  {
    assets: ['midden'],
    at: { x: 48, z: 48, r: 46 },
    title: 'Basural de Pueblo Nuevo',
    detalle: 'Desechos acumulados fuera de las casas',
  },
  // Lurihuasi.
  {
    assets: ['pyramid_small'],
    at: { x: 121, z: 22, r: 32 },
    title: 'Edificio público de Lurihuasi',
    detalle: 'Centro vecino, todo de piedra con mortero de barro',
  },
  {
    assets: ['house_late', 'house_late_elite'],
    at: { x: 121, z: 22, r: 32 },
    title: 'Vivienda de Lurihuasi',
    detalle: 'Unidad residencial de piedra; su lugar es del juego',
  },
  // The Sacred City.
  {
    assets: ['pyramid_small'],
    at: near(CARAL_CIRCULAR_ALTAR, 3),
    title: 'Pirámide del Altar Redondo',
    detalle: 'Edificio público de la mitad baja de Caral',
  },
  {
    assets: ['pyramid_small'],
    at: { x: 156, z: 176, r: 3 },
    title: 'Templo de la Banqueta',
    detalle: 'Edificio público de la mitad baja de Caral',
  },
  {
    assets: ['house_common', 'house_late'],
    at: near(CARAL_BEAD_WORKSHOP, 3),
    title: 'Taller de cuentas',
    detalle: 'Aquí se perforan cuentas de concha y piedra',
  },
  {
    assets: ['house_elite', 'house_late_elite'],
    title: 'Residencia de Caral',
    detalle: 'Casa amplia de la mitad alta de la ciudad',
  },
  {
    assets: ['fair_tent'],
    title: 'Tienda de la feria',
    detalle: 'De las reales solo quedan las huellas de los postes',
  },
  { assets: ['circular_plaza'], title: 'Plaza circular hundida', detalle: 'Al pie de la Pirámide Mayor' },
  {
    assets: ['huanca'],
    title: 'La huanca',
    detalle: 'Monolito entre las pirámides de la Galería y la Huanca',
  },
  { assets: ['midden'], title: 'Basural', detalle: 'Desechos acumulados fuera de las viviendas' },
  // The works of the Pyramid Mayor.
  { assets: ['camp_shelter'], title: 'Ramada de obra', detalle: 'Sombra para los constructores; es del juego' },
  { assets: ['shicra_stack'], title: 'Shicras', detalle: 'Bolsas de fibra con piedras para rellenar la pirámide' },
  { assets: ['stone_yard'], title: 'Patio de piedra', detalle: 'Piedra para la obra; su lugar es del juego' },
  { assets: ['survey_stake'], title: 'Estaca de trazado', detalle: 'Marca una obra por levantar; es del juego' },
];

/** Chavín (docs/historia/campanas/chavin.md). */
export const CHAVIN_SCENERY: readonly SceneryRule[] = [
  {
    assets: ['house', 'house_long'],
    at: { x: 264, z: 150, r: 28 },
    title: 'Casa de La Banda',
    detalle: 'Vecinos de la otra orilla del Mosna',
  },
  {
    assets: ['house', 'house_long'],
    title: 'Casa del valle',
    detalle: 'Aquí vive otra familia; su lugar es del juego',
  },
  { assets: ['stone_yard'], title: 'Patio de labrado', detalle: 'Piedra para el templo; su lugar es del juego' },
  { assets: ['camp_ramada'], title: 'Ramada de los canteros', detalle: 'Sombra para la obra; es del juego' },
  {
    assets: ['fair_ramada'],
    title: 'Ramada de los visitantes',
    detalle: 'Para quienes llegan al templo; su forma es del juego',
  },
  { assets: ['wing', 'wing_foundation'], title: 'Ala del templo', detalle: 'Una de las plataformas del conjunto en U' },
  { assets: ['plaza_mayor'], title: 'Plaza Mayor', detalle: 'Plaza hundida ante el Edificio A' },
];

/** The Moche city between the huacas (docs/historia/campanas/moche_recuay.md). */
export const MOCHE_SCENERY: readonly SceneryRule[] = [
  { assets: ['compound'], title: 'Conjunto de la ciudad', detalle: 'Varias familias viven en torno a sus patios' },
  {
    assets: ['compound_elite'],
    title: 'Conjunto principal',
    detalle: 'Vivienda más amplia y cuidada; su planta es del juego',
  },
  { assets: ['workshop'], title: 'Taller de la ciudad', detalle: 'Artesanos del núcleo urbano, entre las huacas' },
];

/** Wari, Conchopata and Cerro Baúl (docs/historia/campanas/wari_tiahuanaco.md). */
export const WARI_SCENERY: readonly SceneryRule[] = [
  {
    assets: ['terrace'],
    at: near(WARI_BAUL_ENCLAVE, 24),
    title: 'Andenes de la frontera',
    detalle: 'Campos junto al enclave del sur; su lugar es del juego',
  },
  {
    at: near(WARI_BAUL_ENCLAVE, 24),
    title: 'Enclave wari de Cerro Baúl',
    detalle: 'Recinto wari en la frontera del sur',
  },
  {
    assets: ['gallery'],
    at: near(WARI_CONCHOPATA_WORKSHOP, 3),
    title: 'Taller de alfareros',
    detalle: 'Conchopata producía cerámica',
  },
  {
    assets: ['room'],
    at: { x: 62, z: 190, r: 3 },
    title: 'Cuarto de los alfareros',
    detalle: 'Parte del taller; su lugar es del juego',
  },
  {
    assets: ['stone_yard'],
    at: near(WARI_CONCHOPATA_WORKSHOP, 20),
    title: 'Patio de quema',
    detalle: 'Para cocer las vasijas; su forma es del juego',
  },
  {
    assets: ['plaza'],
    at: near(WARI_CONCHOPATA_PLAZA, 3),
    title: 'Plaza de Conchopata',
    detalle: 'Espacio abierto junto al Templo en D',
  },
  { assets: ['terrace'], title: 'Andenes de Conchopata', detalle: 'Campos en terrazas junto al poblado' },
  {
    assets: ['room_row'],
    at: { x: 96, z: 206, r: 3 },
    title: 'Cuartos de Conchopata',
    detalle: 'Aquí viven otras familias del poblado',
  },
  { assets: ['room_row'], title: 'Cuartos de la capital', detalle: 'Aquí viven otras familias; su lugar es del juego' },
  { assets: ['mural'], title: 'Muro pintado', detalle: 'Sus pinturas y su lugar son del juego' },
  {
    assets: ['stone_yard'],
    at: near(WARI_STONE_YARD, 3),
    title: 'Patio de obra',
    detalle: 'Piedra para Moraduchayuq; su lugar es del juego',
  },
  {
    assets: ['great_wall', 'gallery', 'room'],
    at: near(WARI_ENCLOSURE, 18),
    title: 'Gran recinto',
    detalle: 'Muros altos en torno a una galería y sus cuartos',
  },
];
