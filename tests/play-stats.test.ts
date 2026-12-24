import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { describePlay, PlayClock, statsConfigured, visitSource, type PlayReport } from '../src/game/playStats';

const HOST = 'joseamaya.github.io';

function fakeGame(won: boolean | null, states: Record<string, string>): Parameters<typeof describePlay>[0] {
  const objectives = [{ id: 'a' }, { id: 'extra', optional: true }, { id: 'b' }, { id: 'c' }];
  const row = { id: 0, army: 4, workers: 9, buildings: 6, kills: 2, lost: 1 };
  const gathered = { food: 120.6, wood: 30, silver: 0, stone: 5 };
  return {
    mission: { won, def: { id: 'm1_caral', objectives }, getObjectiveState: (id: string) => states[id] ?? 'pendiente' },
    matchStats: { samples: [{ t: 5, players: [{ ...row, gathered }] }] },
  } as unknown as Parameters<typeof describePlay>[0];
}

describe('play statistics', () => {
  it('is off in any build without an endpoint', () => {
    expect(statsConfigured()).toBe(false);
  });

  it('describes the match by its main goals', () => {
    const play = describePlay(fakeGame(null, { a: 'completed', extra: 'activo', b: 'activo' }));
    expect(play).toMatchObject({
      mission: 'm1_caral',
      status: 'playing',
      objective: 'b',
      objectives_done: 1,
      objectives_total: 3,
      workers: 9,
      food: 121,
    });
    expect(describePlay(fakeGame(true, {}))?.status).toBe('won');
    expect(describePlay(fakeGame(false, {}))?.status).toBe('lost');
    expect(describePlay({ mission: null, matchStats: { samples: [] } } as never)).toBeNull();
  });

  it('counts only the time on screen, without the hours a laptop slept', () => {
    const clock = new PlayClock(0);
    clock.advance(5000, true);
    clock.advance(65_000, false);
    expect(clock.seconds).toBe(5);
    clock.advance(3_600_000, true);
    expect(clock.seconds).toBe(15);
  });

  it('reports at the start, once a minute, on leaving and once at the end', () => {
    const clock = new PlayClock(0);
    expect(clock.due(0, false, false)).toBe(true);
    expect(clock.due(30_000, false, false)).toBe(false);
    expect(clock.due(31_000, false, true)).toBe(true);
    expect(clock.due(31_010, false, true)).toBe(false);
    expect(clock.due(60_000, false, false)).toBe(false);
    expect(clock.due(91_000, false, false)).toBe(true);
    expect(clock.due(92_000, true, false)).toBe(true);
    expect(clock.due(93_000, true, true)).toBe(false);
  });

  it('takes the source from the link tag, then from the linking site', () => {
    expect(visitSource('?ref=TikTok&menu=1', 'https://www.instagram.com/', HOST)).toBe('tiktok');
    expect(visitSource('', 'https://www.instagram.com/x', HOST)).toBe('instagram.com');
    expect(visitSource('?menu=1', `https://${HOST}/edades-del-peru/`, HOST)).toBeNull();
    expect(visitSource('?ref=<script>', '', HOST)).toBeNull();
  });

  it('sends only fields the SQL function stores', () => {
    const sql = readFileSync('supabase/play-stats.sql', 'utf8');
    const fields: Record<keyof PlayReport, true> = {
      id: true,
      player: true,
      mission: true,
      continued: true,
      status: true,
      seconds: true,
      objective: true,
      objectives_done: true,
      objectives_total: true,
      army: true,
      workers: true,
      buildings: true,
      kills: true,
      lost: true,
      food: true,
      wood: true,
      silver: true,
      stone: true,
      version: true,
      device: true,
      source: true,
    };
    for (const field of Object.keys(fields)) expect(sql, field).toMatch(new RegExp(`p(?: ->> |, )'${field}'`));
  });
});
