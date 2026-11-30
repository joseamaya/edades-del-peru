import sharp from 'sharp';
import { cliArg, launchChromium, reviewDir, withViteServer } from './lib.mjs';

/**
 * Capture the Codex fauna dossier as evidence.
 * Usage: node scripts/capture_codex_fauna.mjs [--out=docs/media/fauna-codex.webp]
 */
const out = cliArg('out', 'docs/media/fauna-codex.webp');
const png = reviewDir() + '/codex-fauna.png';

const { base, close } = await withViteServer();
const browser = await launchChromium();
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.goto(base + '/?menu=1');
  await page.getByRole('button', { name: 'Códice' }).click();
  await page.getByRole('button', { name: /Dossiers/ }).click();
  await page.getByRole('button', { name: 'Fauna', exact: true }).click();
  await page.waitForFunction(() =>
    document.querySelector('.ed-codex-content')?.textContent?.includes('Fauna representada'),
  );
  await page.screenshot({ path: png });
  const info = await sharp(png).webp({ quality: 90 }).toFile(out);
  console.log(`captured ${out} (${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB)`);
} finally {
  await browser.close();
  await close();
}
