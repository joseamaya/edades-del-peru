/**
 * Shared reads of `scripts/mission-trailers.json`: the plan, the output target for a format and the cut
 * timeline. Capture, cut and the batch runner all derive the same numbers from here, so a shot's frames and
 * its slot on the timeline cannot drift apart.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

export const PLAN_PATH = path.join(path.dirname(fileURLToPath(import.meta.url)), 'mission-trailers.json');

export function loadPlan(file = PLAN_PATH) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** `--format=16x9|9x16` → frame size and whether the tall composition rules apply. */
export function formatTarget(format) {
  const vertical = format === '9x16';
  return { format, vertical, width: vertical ? 1080 : 1920, height: vertical ? 1920 : 1080 };
}

/** The mission's shots in order with their start time, the total length and where the end card begins. */
export function missionTimeline(plan, mission) {
  let t = 0;
  const shots = mission.shots.map((shot) => {
    const segment = { ...shot, t };
    t += shot.seconds;
    return segment;
  });
  return { shots, total: t, end: t - plan.end.seconds };
}
