import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const SITE = 'https://joseamaya.github.io/edades-del-peru/';
const ABOUT = `${SITE}acerca/`;
const OG_IMAGE = `${SITE}og/edades-del-peru.jpg`;
const DESCRIPTION =
  'Explora las civilizaciones del antiguo Perú en Edades del Perú, un videojuego de estrategia en tiempo real inspirado en Caral, Chavín, Moche, Wari y el Imperio inca.';

function read(relative: string): string {
  return readFileSync(path.join(ROOT, relative), 'utf8');
}

function metaContent(html: string, key: string): string | undefined {
  const tag = new RegExp(`<meta\\s+(?:name|property)="${key}"\\s+content="([^"]*)"`).exec(html);
  return tag?.[1];
}

function metaKeys(html: string): string[] {
  return [...html.matchAll(/<meta\s+(?:name|property)="([^"]+)"/g)].map((match) => match[1]!);
}

function jsonLd(html: string): Record<string, unknown> {
  const block = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)?.[1];
  expect(block).toBeDefined();
  return JSON.parse(block!) as Record<string, unknown>;
}

describe('SEO de la página principal', () => {
  const html = read('index.html');

  it('declares the requested title, description and canonical URL once', () => {
    expect(html).toContain('<html lang="es">');
    expect(html.match(/<title>/g) ?? []).toHaveLength(1);
    expect(html).toContain('<title>Edades del Perú | Videojuego RTS de historia peruana</title>');
    expect(metaContent(html, 'description')).toBe(DESCRIPTION);
    expect(html.match(/rel="canonical"/g) ?? []).toHaveLength(1);
    expect(html).toContain(`<link rel="canonical" href="${SITE}" />`);
    expect(metaContent(html, 'robots')).toBe('index, follow, max-image-preview:large');
  });

  it('completes Open Graph and Twitter Cards with an absolute image', () => {
    expect(metaContent(html, 'og:type')).toBe('website');
    expect(metaContent(html, 'og:site_name')).toBe('Edades del Perú');
    expect(metaContent(html, 'og:locale')).toBe('es_PE');
    expect(metaContent(html, 'og:title')).toBe('Edades del Perú | Videojuego RTS de historia peruana');
    expect(metaContent(html, 'og:url')).toBe(SITE);
    expect(metaContent(html, 'og:image')).toBe(OG_IMAGE);
    expect(metaContent(html, 'og:image:width')).toBe('1200');
    expect(metaContent(html, 'og:image:height')).toBe('630');
    expect(metaContent(html, 'og:image:alt')).toBeTruthy();
    expect(metaContent(html, 'twitter:card')).toBe('summary_large_image');
    expect(metaContent(html, 'twitter:image')).toBe(OG_IMAGE);
    expect(metaContent(html, 'twitter:image:alt')).toBeTruthy();
  });

  it('does not duplicate meta tags', () => {
    const keys = metaKeys(html);
    expect(keys.length).toBeGreaterThan(10);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('publishes verifiable VideoGame structured data', () => {
    const data = jsonLd(html);
    expect(data['@context']).toBe('https://schema.org');
    expect(data['@type']).toBe('VideoGame');
    expect(data['name']).toBe('Edades del Perú');
    expect(data['url']).toBe(SITE);
    expect(data['image']).toBe(OG_IMAGE);
    expect(data['inLanguage']).toBe('es');
    expect(data['gamePlatform']).toBe('Navegador web');
    expect(data['applicationCategory']).toBe('Game');
    expect(JSON.stringify(data)).not.toMatch(/aggregateRating|offers|price/);
  });

  it('keeps the landing crawlable and only links real official channels', () => {
    expect(html).toContain('id="landing"');
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('href="./acerca/"');
    expect(html).toContain('https://github.com/joseamaya/edades-del-peru');
    expect(html).toContain('https://www.tiktok.com/@edadesdelperu.juego');
    expect(html).not.toContain('itch.io');
  });
});

describe('Descubrimiento', () => {
  it('publishes robots.txt and a sitemap that agree with the canonical URL', () => {
    const robots = read('public/robots.txt');
    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`);

    const sitemap = read('public/sitemap.xml');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(locs).toContain(SITE);
    expect(locs).toContain(ABOUT);
  });

  it('ships a real favicon and a 1200x630 Open Graph card', async () => {
    expect(read('public/favicon.svg')).toContain('<svg');
    const meta = await sharp(path.join(ROOT, 'public/og/edades-del-peru.jpg')).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.width).toBe(1200);
    expect(meta.height).toBe(630);
  });
});

describe('Página Acerca del juego', () => {
  const html = read('public/acerca/index.html');

  it('is canonical, crawlable and links back to the game', () => {
    expect(html).toContain('<html lang="es">');
    expect(html).toContain('<title>Acerca de Edades del Perú | RTS histórico peruano</title>');
    expect(html.match(/rel="canonical"/g) ?? []).toHaveLength(1);
    expect(html).toContain(`<link rel="canonical" href="${ABOUT}" />`);
    expect(metaContent(html, 'og:url')).toBe(ABOUT);
    expect(metaContent(html, 'og:image')).toBe(OG_IMAGE);
    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('href="../"');
    expect(html).toContain('https://github.com/joseamaya/edades-del-peru');
    expect(html).toContain('https://www.tiktok.com/@edadesdelperu.juego');
    expect(html).not.toMatch(/href="[^"]*itch\.io/);
  });

  it('resolves every relative internal link', () => {
    const targets = [...html.matchAll(/(?:href|src)="(\.\.[^"]*)"/g)].map((match) => match[1]!);
    expect(targets.length).toBeGreaterThan(0);
    for (const target of targets) {
      const resolved = path.resolve(ROOT, 'public/acerca', target.split('#')[0]!);
      expect(existsSync(resolved) || existsSync(path.join(resolved, 'index.html')), target).toBe(true);
    }
  });
});
