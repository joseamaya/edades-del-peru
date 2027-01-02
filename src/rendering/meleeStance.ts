/** Metres between two men who trade blows, as they are drawn: less, and their bodies run through each other. */
const DUEL_DISTANCE = 1.85;
/** The most a figure is drawn away from where the match has it. */
const MAX_STEP = 0.6;

interface Stand {
  x: number;
  z: number;
}

/**
 * How far a man on foot is drawn back from the enemy he fights. The match lets them close to 0.9 m and a little less;
 * each gives half of what is missing, so the blows, the reach and the balance stay as they are.
 */
export function meleeStep(at: Stand, foe: Stand): Stand {
  const [dx, dz] = [at.x - foe.x, at.z - foe.z];
  const d = Math.hypot(dx, dz);
  if (d >= DUEL_DISTANCE || d < 0.05) return { x: 0, z: 0 };
  const step = Math.min(MAX_STEP, (DUEL_DISTANCE - d) / 2);
  return { x: (dx / d) * step, z: (dz / d) * step };
}

/**
 * What a figure drawn back by `step` gives up of the lunge in its strike, `hips` being how far its hips are from where
 * it stands. It keeps a quarter of it, so the blow still carries weight.
 */
export function lungeBack(hips: Stand, step: Stand): Stand {
  const d = Math.hypot(step.x, step.z);
  if (d < 0.01) return { x: 0, z: 0 };
  const [ux, uz] = [step.x / d, step.z / d];
  const ahead = Math.max(0, -(hips.x * ux + hips.z * uz)) * 0.75 * Math.min(1, d / 0.25);
  return { x: ux * ahead, z: uz * ahead };
}
