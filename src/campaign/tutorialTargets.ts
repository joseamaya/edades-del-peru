import type { BuildingKind } from '../core/types';

/** Stable tokens shared by the tutorial steps and the HUD markers they point at. */
export const tutorialTarget = {
  build: (kind: BuildingKind): string => `build:${kind}`,
  canal: (id: string): string => `canal:${id}`,
  heritage: (id: string): string => `heritage:${id}`,
} as const;
