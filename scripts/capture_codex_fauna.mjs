import { launchChromium, reviewDir, withViteServer } from './lib.mjs';

const { base, close } = await withViteServer();
const browser = await launchChromium();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });

await page.goto(base + '/?menu=1');
await page.getByRole('button', { name: 'Códice' }).click();
await page.getByRole('button', { name: /Dossiers/ }).click();
await page.getByRole('button', { name: 'Fauna', exact: true }).click();
await page.waitForTimeout(500);
const out = reviewDir() + '/codex-fauna.png';
await page.screenshot({ path: out });
console.log('captured', out);
await browser.close();
await close();
