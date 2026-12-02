import { publicAsset } from './util/publicAsset';

function showBootLoader(message = 'Cargando Edades del Perú…'): void {
  const loader = document.createElement('div');
  loader.id = 'boot-loader';
  loader.innerHTML = `<div class="boot-mark"></div><p>${message}</p>`;
  document.body.appendChild(loader);
}

function hideBootLoader(): void {
  document.getElementById('boot-loader')?.remove();
}

async function loadGame(): Promise<void> {
  showBootLoader();
  try {
    const { boot } = await import('./boot');
    await boot();
  } catch (error) {
    console.error(error);
    const loader = document.getElementById('boot-loader');
    if (loader) loader.innerHTML = '<p>No se pudo cargar el juego. Recarga la página.</p>';
    return;
  }
  hideBootLoader();
}

function hasDirectEntry(): boolean {
  const params = new URLSearchParams(window.location.search);
  return [
    'play',
    'load',
    'replay',
    'seed',
    'mission',
    'city',
    'scenery',
    'rig',
    'probe',
    'era',
    'period',
    'menu',
    'low',
    'fog',
    'art',
    'aiart',
    'intro',
    'cine',
    'speed',
    'noloop',
    'civ',
    'map',
    'mod',
    'fps',
    'lod',
  ].some((key) => params.has(key));
}

/** The ages behind the landing, in order: the same trailer frames as the main menu's gallery. */
const LANDING_AGES = ['caral', 'moche', 'yahuar', 'tupac', 'junin', 'brena'];
/** Seconds each age stays on the landing before the next fades in. */
const LANDING_AGE_SECONDS = 9;

/**
 * The first screen, drawn before the game bundle loads: the ages crossfading under drifting embers, the
 * gold title and the gilt «Entrar» of the main menu. Plain CSS, so it stays light.
 */
function showLanding(): void {
  const cycle = LANDING_AGES.length * LANDING_AGE_SECONDS;
  const fade = (1.6 / cycle) * 100;
  const hold = (LANDING_AGE_SECONDS / cycle) * 100;
  const band = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='36' height='12' viewBox='0 0 36 12'%3E%3Cpath d='M0 11h6V7h6V3h6v4h-3v4h9V7h-3V3h6v4h6v4h3' fill='none' stroke='%23e8c36a' stroke-width='1.4'/%3E%3C/svg%3E")`;
  const style = document.createElement('style');
  style.textContent = `
    #landing { position: fixed; inset: 0; display: grid; place-items: center; overflow: hidden; background: #05070a;
      color: #f1e6c8; font-family: system-ui, sans-serif; z-index: 1000; }
    #landing .age { position: absolute; inset: -4%; background: center 45% / cover no-repeat; opacity: 0;
      animation: landing-age ${cycle}s linear infinite; filter: saturate(1.08) contrast(1.05); }
    #landing .age:first-child { opacity: 1; }
    @keyframes landing-age { 0% { opacity: 0; transform: scale(1.02); } ${fade}% { opacity: 1; }
      ${hold}% { opacity: 1; } ${hold + fade}% { opacity: 0; transform: scale(1.1); } 100% { opacity: 0; transform: scale(1.1); } }
    #landing .shade { position: absolute; inset: 0; background:
      radial-gradient(ellipse at 50% 48%, rgba(4,6,9,.72) 0%, rgba(4,6,9,.45) 38%, rgba(4,6,9,.88) 100%),
      linear-gradient(0deg, rgba(4,6,9,.8) 0%, rgba(4,6,9,0) 40%); }
    #landing .embers { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
    #landing .embers i { position: absolute; left: var(--x); bottom: -12px; width: var(--s); height: var(--s); border-radius: 50%; opacity: 0;
      background: radial-gradient(circle, #fff1c4 0%, #f3b54a 45%, rgba(230,120,40,0) 72%); box-shadow: 0 0 8px 2px rgba(243,170,70,.55);
      animation: landing-ember var(--t) linear var(--d) infinite; }
    @keyframes landing-ember { 0% { opacity: 0; transform: translate(0, 0) scale(1); } 12% { opacity: .9; } 70% { opacity: .55; }
      100% { opacity: 0; transform: translate(var(--w), -78vh) scale(.4); } }
    #landing .panel { position: relative; max-width: 820px; padding: 48px 32px; text-align: center; animation: landing-rise 1.1s ease-out both; }
    @keyframes landing-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
    #landing .crest { width: 16px; height: 16px; margin: 0 auto 18px; transform: rotate(45deg); background: linear-gradient(135deg, #fff0bf, #e8c36a 50%, #9c6f2a);
      border: 1px solid #2a1d0b; box-shadow: 0 0 0 3px rgba(8,7,5,.9), 0 0 16px rgba(232,195,106,.55); }
    #landing .kicker { color: #e8c36a; letter-spacing: .5em; font-size: 11px; font-weight: 700; text-shadow: 0 2px 8px rgba(0,0,0,.9); }
    #landing h1 { display: flex; flex-direction: column; align-items: center; margin: 14px 0 0; font: 700 clamp(54px, 9vw, 120px)/.86 Georgia, serif; letter-spacing: 4px;
      background: linear-gradient(180deg, #fff6d8 0%, #f3d88f 42%, #c18e3c 78%, #8f6424 100%); -webkit-background-clip: text; background-clip: text; color: transparent;
      filter: drop-shadow(0 2px 0 rgba(40,26,8,.9)) drop-shadow(0 6px 26px rgba(0,0,0,.85)); }
    #landing h1 span:last-child { font-size: .6em; letter-spacing: .32em; margin-top: .14em; padding-left: .32em; }
    #landing .band { height: 12px; width: min(440px, 80vw); margin: 20px auto 0; background: ${band} repeat-x center / 36px 12px; opacity: .8;
      -webkit-mask: linear-gradient(90deg, transparent, #000 25%, #000 75%, transparent); mask: linear-gradient(90deg, transparent, #000 25%, #000 75%, transparent); }
    #landing p { max-width: 520px; margin: 20px auto 30px; color: #e2d9c3; line-height: 1.6; font-size: 15px; text-shadow: 0 2px 10px rgba(0,0,0,.9); }
    #landing button { position: relative; overflow: hidden; cursor: pointer; padding: 15px 58px; border: 1px solid #fff0bf; border-radius: 3px;
      font: 700 16px/1 Georgia, serif; letter-spacing: .22em; text-transform: uppercase; color: #1c1408; text-shadow: 0 1px 0 rgba(255,244,210,.55);
      background: linear-gradient(180deg, #fbe5a3 0%, #ebc66c 42%, #cf9f48 78%, #a9782f 100%);
      box-shadow: inset 0 1px 0 rgba(255,255,255,.65), inset 0 -3px 0 rgba(96,64,16,.45), 0 0 0 1px rgba(0,0,0,.7), 0 0 0 4px rgba(232,195,106,.14), 0 12px 30px rgba(232,195,106,.22);
      transition: filter .15s, transform .15s; }
    #landing button::after { content: ''; position: absolute; top: 0; bottom: 0; left: -60%; width: 40%; transform: skewX(-20deg);
      background: linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent); animation: landing-shine 4.5s 1.6s ease-in-out infinite; }
    @keyframes landing-shine { 0%, 70% { left: -60%; } 100% { left: 130%; } }
    #landing button:hover { filter: brightness(1.08); transform: translateY(-1px); }
    #landing button:focus-visible { outline: 2px solid #fff3cf; outline-offset: 4px; }
    #landing small { display: block; margin-top: 26px; color: #cdbf9c; font: italic 12px Georgia, serif; letter-spacing: .14em; text-shadow: 0 2px 8px rgba(0,0,0,.95); }
    @media (max-width: 600px) { #landing .kicker { letter-spacing: .22em; font-size: 10px; } #landing button { padding: 15px 48px; } }
    @media (prefers-reduced-motion: reduce) {
      #landing .age, #landing .panel, #landing button::after { animation: none; }
      #landing .age:not(:first-child), #landing .embers { display: none; }
    }
  `;
  const panel = document.createElement('div');
  panel.id = 'landing';
  const ages = LANDING_AGES.map(
    (age, i) =>
      `<div class="age" style="background-image:url('${publicAsset(`media/menu/era-${age}.webp`)}');animation-delay:${i * LANDING_AGE_SECONDS - 1.6}s"></div>`,
  ).join('');
  const embers = Array.from({ length: 22 }, (_, i) => {
    const x = (i * 37) % 100;
    const size = 2 + ((i * 7) % 4);
    const time = 9 + ((i * 5) % 9);
    const delay = -((i * 13) % 17);
    const sway = ((i % 5) - 2) * 18;
    return `<i style="--x:${x}%;--s:${size}px;--t:${time}s;--d:${delay}s;--w:${sway}px"></i>`;
  }).join('');
  panel.innerHTML = `${ages}<div class="shade"></div><div class="embers" aria-hidden="true">${embers}</div>
  <div class="panel">
    <div class="crest" aria-hidden="true"></div>
    <div class="kicker">LA SENDA DEL SOL · 3000 A.C. — HOY</div>
    <h1><span>EDADES</span> <span>DEL PERÚ</span></h1>
    <div class="band" aria-hidden="true"></div>
    <p>Un juego de estrategia en tiempo real a través de cinco mil años de historia peruana.</p>
    <button type="button">Entrar</button>
    <small>Caral · Chavín · Moche · Wari · Incas · Virreinato · República</small>
  </div>`;
  document.body.appendChild(style);
  document.body.appendChild(panel);
  panel.querySelector('button')?.addEventListener('click', () => {
    panel.remove();
    style.remove();
    const url = new URL(location.href);
    url.searchParams.set('menu', '1');
    history.replaceState(null, '', url);
    void loadGame();
  });
}

function start(): void {
  if (navigator.webdriver || hasDirectEntry()) {
    void loadGame();
    return;
  }
  showLanding();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
