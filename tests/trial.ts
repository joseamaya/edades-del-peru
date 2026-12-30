import { headlessMission } from './headless';

type Bot = { think: () => void };
export interface TrialOptions {
  /** Seconds the player takes to react each time the open goals change. */
  delay?: number;
  /** The goal at which the player lets go of the mouse for good. */
  stop?: string;
}

/** Plays a mission with its bot, slowed down or abandoned, until it ends or `seconds` go by. */
export function trial(
  missionId: string,
  makeBot: (game: any) => Bot,
  { delay = 0, stop }: TrialOptions,
  seconds = 1900,
) {
  const game: any = headlessMission(missionId);
  // The headless terrain has no ground wear to clear when the site changes phase.
  game.terrain.clearWear = () => {};
  const mission = game.mission;
  const bot = makeBot(game);
  const men = (): number =>
    [...game.units.values()].filter((u: any) => u.owner === 0 && !u.dead && !u.bystander).length;
  let clock = 0;
  let goals = '';
  let since = 0;
  let menAtStop: number | null = null;
  for (let s = 0; s < seconds && !mission.ended; s++) {
    const now = mission.def.objectives
      .filter((o: any) => o.kind !== 'wait' && mission.getObjectiveState(o.id) === 'activo')
      .map((o: any) => o.id)
      .join();
    if (now !== goals) {
      goals = now;
      since = s;
    }
    if (stop && menAtStop === null && mission.getObjectiveState(stop) === 'activo') menAtStop = men();
    if (menAtStop === null && s % 2 === 0 && s - since >= delay) bot.think();
    for (let i = 0; i < 20 && !mission.ended; i++) game.update(1 / 20, (clock += 1 / 20));
  }
  const result = { ended: mission.ended as boolean, won: mission.won as boolean, goals, menAtStop, men: men() };
  game.destroy();
  return result;
}
