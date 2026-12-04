import type { WildlifeSpawn } from './wildlife';

/**
 * The camelids that graze the inhabited ayllu places, on top of the seeded regional scatter
 * (`planWildlife`). Llamas carry, alpacas give fleece; the highland herds of both are documented
 * (`docs/historia/comercio.md`, `docs/historia/fauna.md`).
 *
 * Kept in a def so the cap stays testable: `Wildlife` truncates the spawned list at `MAX_ANIMALS`, and the
 * ambient scatter already fills most of it on the highlands.
 */
export const AYLLU_HERD: readonly WildlifeSpawn[] = [
  { id: 'llama', x: 146, z: 196, rotY: 0.4, scale: 1 },
  { id: 'llama', x: 176, z: 206, rotY: 2.1, scale: 0.95 },
  { id: 'llama', x: 142, z: 168, rotY: 4.2, scale: 1.05 },
  { id: 'llama', x: 194, z: 160, rotY: 1.2, scale: 0.9 },
  { id: 'alpaca', x: 142.5, z: 200, rotY: 3.1, scale: 0.95 },
  { id: 'alpaca', x: 144.5, z: 202.2, rotY: 5.4, scale: 1.02 },
];
