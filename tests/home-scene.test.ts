import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CAMPAIGNS } from '../src/campaign/defs/campaigns';
import { HOME_AGES, isHomeAge } from '../src/ui/homeScene';

describe('Home scenes', () => {
  it('has one scene per campaign, in series order, with its phone crop', () => {
    expect([...HOME_AGES]).toEqual(CAMPAIGNS.map((c) => c.id));
    for (const age of HOME_AGES) {
      expect(existsSync(`public/media/home/${age}.webp`), age).toBe(true);
      expect(existsSync(`public/media/home/${age}-phone.webp`), age).toBe(true);
    }
  });

  it('rejects an unknown age', () => {
    expect(isHomeAge('inca')).toBe(true);
    expect(isHomeAge('moche')).toBe(false);
    expect(isHomeAge(undefined)).toBe(false);
  });

  // The landing is static HTML for crawlers, so its timeline repeats the campaign data by hand.
  it('keeps the static timeline of the landing equal to the campaign data', () => {
    const html = readFileSync('index.html', 'utf8');
    const items = [...html.matchAll(/<li data-age="([^"]+)"[^>]*>\s*<div class="home-age">([\s\S]*?)<\/div>/g)];
    const text = (markup: string): string =>
      markup
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    expect(items.map((m) => [m[1], text(m[2]!)])).toEqual(CAMPAIGNS.map((c) => [c.id, `${c.title} ${c.era}`]));
  });
});
